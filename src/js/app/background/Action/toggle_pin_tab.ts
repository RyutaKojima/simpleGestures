import {chromeTabs} from '../chrome-wrapper/chromeTabs';

export default async (): Promise<void> => {
  const activeTab = await chromeTabs.getActiveTab();
  if (activeTab?.id === undefined) {
    return;
  }
  await chrome.tabs.update(activeTab.id, {pinned: !activeTab.pinned});
};
