import Tab = chrome.tabs.Tab;
import {chromeTabs} from '../chrome-wrapper/chromeTabs';

export const switchAdjacentTab = async (direction: 'next' | 'prev'): Promise<void> => {
  const tabsInCurrentWindow: Tab[] = await chromeTabs.getCurrentWindowTabs();
  const activeTab: Tab | undefined = tabsInCurrentWindow.find((tab: Tab) => tab.active);
  if (!activeTab) {
    return;
  }

  const lastTabIndex = tabsInCurrentWindow.length - 1;
  const targetIndex =
    direction === 'next'
      ? activeTab.index === lastTabIndex
        ? 0
        : activeTab.index + 1
      : activeTab.index === 0
        ? lastTabIndex
        : activeTab.index - 1;

  chromeTabs.activate(tabsInCurrentWindow[targetIndex]);
};
