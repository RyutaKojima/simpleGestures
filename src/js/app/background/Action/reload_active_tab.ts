import {chromeTabs} from '../chrome-wrapper/chromeTabs';

export const reloadActiveTab = async (discardCache = false): Promise<void> => {
  const activeTab = await chromeTabs.getActiveTab();
  if (!activeTab) {
    return;
  }
  chromeTabs.reload(activeTab, discardCache);
};
