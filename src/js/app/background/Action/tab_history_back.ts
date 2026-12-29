import Tab = chrome.tabs.Tab;
import {chromeTabs} from '../chrome-wrapper/chromeTabs';

const TAB_HISTORY_STATE_KEY = 'tabHistoryBackState';
export const TAB_HISTORY_WINDOW_MS = 2000;

interface TabHistoryBackState {
  index: number;
  tabIds: number[];
  updatedAt: number;
  windowId: number;
}

let fallbackState: TabHistoryBackState | null = null;

export const resetTabHistoryBackFallbackState = (): void => {
  fallbackState = null;
};

const isValidState = (raw: unknown): raw is TabHistoryBackState => {
  if (!raw || typeof raw !== 'object') {
    return false;
  }
  const candidate = raw as Record<string, unknown>;
  return (
    typeof candidate.index === 'number' &&
    Array.isArray(candidate.tabIds) &&
    typeof candidate.updatedAt === 'number' &&
    typeof candidate.windowId === 'number'
  );
};

const loadTabHistoryState = (): Promise<TabHistoryBackState | null> => {
  const sessionStorage = chrome.storage?.session;
  if (!sessionStorage) {
    return Promise.resolve(fallbackState);
  }
  return new Promise((resolve) => {
    sessionStorage.get(TAB_HISTORY_STATE_KEY, (result) => {
      if (chrome.runtime?.lastError) {
        resolve(fallbackState);
        return;
      }
      const value = result?.[TAB_HISTORY_STATE_KEY];
      fallbackState = isValidState(value) ? value : null;
      resolve(fallbackState);
    });
  });
};

const saveTabHistoryState = (state: TabHistoryBackState | null): Promise<void> => {
  fallbackState = state;
  const sessionStorage = chrome.storage?.session;
  if (!sessionStorage) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    if (state === null) {
      sessionStorage.remove(TAB_HISTORY_STATE_KEY, () => {
        if (chrome.runtime?.lastError) {
          console.error(chrome.runtime.lastError.message);
        }
        resolve();
      });
      return;
    }
    sessionStorage.set({[TAB_HISTORY_STATE_KEY]: state}, () => {
      if (chrome.runtime?.lastError) {
        console.error(chrome.runtime.lastError.message);
      }
      resolve();
    });
  });
};

const findNextHistoryTab = (
  tabs: Tab[],
  prevState: TabHistoryBackState,
): { index: number; tab: Tab } | null => {
  const tabsById = new Map<number, Tab>();
  for (const tab of tabs) {
    if (tab.id !== undefined) {
      tabsById.set(tab.id, tab);
    }
  }
  for (let i = prevState.index + 1; i < prevState.tabIds.length; i += 1) {
    const candidate = tabsById.get(prevState.tabIds[i]);
    if (candidate && !candidate.active) {
      return {index: i, tab: candidate};
    }
  }
  return null;
};

const startNewHistoryTraversal = async (
  tabs: Tab[],
  activeTab: Tab,
  windowId: number,
  now: number,
): Promise<void> => {
  const candidates = tabs
    .filter((tab): tab is Tab & { id: number; lastAccessed: number } => (
      !tab.active && tab.id !== undefined && typeof tab.lastAccessed === 'number'
    ))
    .sort((a, b) => b.lastAccessed - a.lastAccessed);

  if (candidates.length === 0) {
    await saveTabHistoryState(null);
    return;
  }

  const tabIds = [
    ...(activeTab.id !== undefined ? [activeTab.id] : []),
    ...candidates.map((tab) => tab.id),
  ];
  const nextIndex = activeTab.id !== undefined ? 1 : 0;
  chromeTabs.activate(candidates[0]);
  await saveTabHistoryState({index: nextIndex, tabIds, updatedAt: now, windowId});
};

/**
 * 連続実行タイムウィンドウ方式でアクティブタブ履歴（lastAccessed 降順）をさかのぼる。
 */
export default async (): Promise<void> => {
  const tabs = await chromeTabs.getCurrentWindowTabs();
  const activeTab = tabs.find((tab) => tab.active);
  if (!activeTab) {
    return;
  }

  const windowId = activeTab.windowId ?? -1;
  const now = Date.now();
  const prevState = await loadTabHistoryState();
  const isContinuation =
    prevState !== null &&
    prevState.windowId === windowId &&
    now - prevState.updatedAt <= TAB_HISTORY_WINDOW_MS &&
    prevState.tabIds.length > 0;

  if (isContinuation) {
    const next = findNextHistoryTab(tabs, prevState);
    if (!next) {
      await saveTabHistoryState(null);
      return;
    }
    chromeTabs.activate(next.tab);
    await saveTabHistoryState({
      index: next.index,
      tabIds: prevState.tabIds,
      updatedAt: now,
      windowId,
    });
    return;
  }

  await startNewHistoryTraversal(tabs, activeTab, windowId, now);
};
