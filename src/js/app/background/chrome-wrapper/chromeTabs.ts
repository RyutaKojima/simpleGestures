import {isSafeTabUrl} from '../../url';
import Tab = chrome.tabs.Tab;

export const chromeTabs = {
  activate(tab: Tab): void {
    chrome.tabs.update(tab.id, {active: true});
  },
  close(tab: Tab | Tab[]): void {
    if (Array.isArray(tab)) {
      const removeTabIds: number[] = tab.map((tab) => tab.id);
      chrome.tabs.remove(removeTabIds);
    } else {
      chrome.tabs.remove(tab.id);
    }
  },
  async createActiveRight(url: null | string = null, active = true) {
    const activeTab: Tab = await chromeTabs.getActiveTab();
    const indexOfAppendingTab: number = activeTab.index + 1;
    const targetUrl: string | null = isSafeTabUrl(url) ? url : null;

    await chrome.tabs.create({
      active: active,
      index: indexOfAppendingTab,
      openerTabId: activeTab.id,
      url: targetUrl,
    });
  },
  async createLast(url: null | string = null, active = true) {
    const activeTab: Tab = await chromeTabs.getActiveTab();
    const targetUrl: string | null = isSafeTabUrl(url) ? url : null;

    await chrome.tabs.create({
      active: active,
      openerTabId: activeTab.id,
      url: targetUrl,
    });
  },
  async duplicate() {
    const activeTab: Tab = await chromeTabs.getActiveTab();

    await chrome.tabs.duplicate(activeTab.id);
  },
  getActiveTab(): Promise<Tab> {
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
    chrome.tabs.reload(tab.id, {bypassCache: discardCache});
  },
};
