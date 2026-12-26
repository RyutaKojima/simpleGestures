import {chromeTabs} from '../chrome-wrapper/chromeTabs';
import Tab = chrome.tabs.Tab;

export const closeDirectionalTabs = async (
  direction: 'left' | 'right',
  excludePinned: boolean,
): Promise<void> => {
  const tabsInCurrentWindow: Tab[] = await chromeTabs.getCurrentWindowTabs();
  const activeTab = tabsInCurrentWindow.find((tab: Tab) => tab.active);
  if (!activeTab) {
    return;
  }

  const removeTabs = tabsInCurrentWindow.filter((tab: Tab) => {
    const isTargetSide =
      direction === 'left' ? tab.index < activeTab.index : tab.index > activeTab.index;
    return isTargetSide && (!excludePinned || !tab.pinned);
  });

  chromeTabs.close(removeTabs);
};
