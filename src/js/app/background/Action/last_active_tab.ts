import Tab = chrome.tabs.Tab;
import {chromeTabs} from '../chrome-wrapper/chromeTabs';

export default async (): Promise<void> => {
  const tabsInCurrentWindow: Tab[] = await chromeTabs.getCurrentWindowTabs();
  let targetTab: Tab | undefined;
  let latestAccessed = -Infinity;

  for (const tab of tabsInCurrentWindow) {
    if (tab.active || typeof tab.lastAccessed !== 'number') {
      continue;
    }
    if (tab.lastAccessed > latestAccessed) {
      latestAccessed = tab.lastAccessed;
      targetTab = tab;
    }
  }

  if (targetTab) {
    chromeTabs.activate(targetTab);
  }
};
