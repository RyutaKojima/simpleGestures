import Tab = chrome.tabs.Tab;
import {chromeTabs} from '../chrome-wrapper/chromeTabs';

export default async (): Promise<void> => {
  const activeTab: Tab | undefined = await chromeTabs.getActiveTab();
  if (!activeTab || typeof activeTab.id !== 'number') {
    return;
  }
  chrome.tabs.update(activeTab.id, {pinned: !activeTab.pinned});
};
