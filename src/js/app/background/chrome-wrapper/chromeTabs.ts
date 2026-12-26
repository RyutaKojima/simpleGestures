import {isSafeTabUrl} from '../../url';
import Tab = chrome.tabs.Tab;

export const chromeTabs = {
  activate(tab: Tab): void {
    if (typeof tab.id === 'number') {
      chrome.tabs.update(tab.id, {active: true});
    }
  },
  close(tab: Tab | Tab[]): void {
    if (Array.isArray(tab)) {
      const removeTabIds: number[] = tab
        .map((item) => item.id)
        .filter((id): id is number => typeof id === 'number');
      if (removeTabIds.length > 0) {
        chrome.tabs.remove(removeTabIds);
      }
    } else if (typeof tab.id === 'number') {
      chrome.tabs.remove(tab.id);
    }
  },
  async createActiveRight(url: null | string = null, active = true): Promise<void> {
    const activeTab: Tab | undefined = await chromeTabs.getActiveTab();
    const createProperties: chrome.tabs.CreateProperties = {active};
    if (activeTab) {
      createProperties.index = activeTab.index + 1;
      if (typeof activeTab.id === 'number') {
        createProperties.openerTabId = activeTab.id;
      }
    }
    if (url && isSafeTabUrl(url)) {
      createProperties.url = url;
    }

    await chrome.tabs.create(createProperties);
  },
  async createLast(url: null | string = null, active = true): Promise<void> {
    const activeTab: Tab | undefined = await chromeTabs.getActiveTab();
    const createProperties: chrome.tabs.CreateProperties = {active};
    if (activeTab && typeof activeTab.id === 'number') {
      createProperties.openerTabId = activeTab.id;
    }
    if (url && isSafeTabUrl(url)) {
      createProperties.url = url;
    }

    await chrome.tabs.create(createProperties);
  },
  async duplicate(): Promise<void> {
    const activeTab: Tab | undefined = await chromeTabs.getActiveTab();
    if (activeTab && typeof activeTab.id === 'number') {
      await chrome.tabs.duplicate(activeTab.id);
    }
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
    if (typeof tab.id === 'number') {
      chrome.tabs.reload(tab.id, {bypassCache: discardCache});
    }
  },
};

