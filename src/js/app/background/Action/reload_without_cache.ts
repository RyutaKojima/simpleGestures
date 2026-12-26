import {chromeTabs} from '../chrome-wrapper/chromeTabs';

export default async (): Promise<void> => {
  const activeTab = await chromeTabs.getActiveTab();
  if (!activeTab) {
    return;
  }
  chromeTabs.reload(activeTab, true);
};
