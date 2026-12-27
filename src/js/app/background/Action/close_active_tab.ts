import {chromeTabs} from '../chrome-wrapper/chromeTabs';

export const closeActiveTab = async (excludePinned: boolean): Promise<void> => {
  const activeTab = await chromeTabs.getActiveTab();
  if (!activeTab || (excludePinned && activeTab.pinned)) {
    return;
  }

  chromeTabs.close(activeTab);
};

export default async (): Promise<void> => {
  await closeActiveTab(false);
};
