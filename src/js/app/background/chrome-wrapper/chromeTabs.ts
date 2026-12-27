import {isSafeTabUrl} from '../../url';
import Tab = chrome.tabs.Tab;

const createTabFromActive = async (
  url: null | string,
  active: boolean,
  withNextIndex: boolean,
): Promise<void> => {
  const activeTab = await chromeTabs.getActiveTab();
  if (!activeTab) {
    return;
  }
  const targetUrl: string | undefined = url && isSafeTabUrl(url) ? url : undefined;
  const createProperties: chrome.tabs.CreateProperties = {
    active,
    openerTabId: activeTab.id,
    url: targetUrl,
  };
  if (withNextIndex) {
    createProperties.index = activeTab.index + 1;
  }

  await chrome.tabs.create(createProperties);
};

export const chromeTabs = {
  activate(tab: Tab): void {
    if (tab.id !== undefined) {
      void chrome.tabs.update(tab.id, {active: true});
    }
  },
  close(tab: Tab | Tab[]): void {
    if (Array.isArray(tab)) {
      const removeTabIds = tab
        .map((item) => item.id)
        .filter((id): id is number => id !== undefined);
      if (removeTabIds.length > 0) {
        void chrome.tabs.remove(removeTabIds);
      }
    } else if (tab.id !== undefined) {
      void chrome.tabs.remove(tab.id);
    }
  },
  async createActiveRight(url: null | string = null, active = true): Promise<void> {
    await createTabFromActive(url, active, true);
  },
  async createLast(url: null | string = null, active = true): Promise<void> {
    await createTabFromActive(url, active, false);
  },
  async duplicate(): Promise<void> {
    const activeTab = await chromeTabs.getActiveTab();
    if (activeTab?.id === undefined) {
      return;
    }

    await chrome.tabs.duplicate(activeTab.id);
  },
  getActiveTab(): Promise<Tab | undefined> {
    return new Promise((resolve) => {
      chrome.tabs.query({active: true, currentWindow: true}, function(tabs: Tab[]) {
        resolve(tabs[0]);
      });
    });
  },
  getCurrentWindowTabs(): Promise<Tab[]> {
    return new Promise((resolve) => {
      chrome.tabs.query({currentWindow: true}, (tabsInCurrentWindow: Tab[]) => {
        resolve(tabsInCurrentWindow);
      });
    });
  },
  reload(tab: Tab, discardCache = false): void {
    if (tab.id !== undefined) {
      void chrome.tabs.reload(tab.id, {bypassCache: discardCache});
    }
  },
};
