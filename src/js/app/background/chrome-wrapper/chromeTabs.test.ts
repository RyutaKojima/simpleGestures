import { chromeTabs } from './chromeTabs';

const setupChromeTabsMock = (): void => {
  globalThis.chrome = {
    tabs: {
      create: jest.fn().mockResolvedValue({ id: 100 }),
      duplicate: jest.fn().mockResolvedValue({ id: 101 }),
      query: jest.fn(),
      reload: jest.fn(),
      remove: jest.fn(),
      update: jest.fn(),
    },
  } as unknown as typeof chrome;
};

describe('chromeTabs - basic tab operations', () => {
  beforeEach(setupChromeTabsMock);

  it('should activate a tab', () => {
    const tab = { id: 123 } as chrome.tabs.Tab;
    chromeTabs.activate(tab);
    expect(chrome.tabs.update).toHaveBeenCalledWith(123, { active: true });
  });

  it('should close single tab or multiple tabs', () => {
    const tab1 = { id: 1 } as chrome.tabs.Tab;
    const tab2 = { id: 2 } as chrome.tabs.Tab;

    chromeTabs.close(tab1);
    expect(chrome.tabs.remove).toHaveBeenCalledWith(1);

    chromeTabs.close([tab1, tab2]);
    expect(chrome.tabs.remove).toHaveBeenCalledWith([1, 2]);
  });

  it('should get active tab and current window tabs', async () => {
    const mockTab = { active: true, id: 10 } as chrome.tabs.Tab;
    (chrome.tabs.query as jest.Mock).mockImplementation(
      (queryInfo, callback) => callback([mockTab]),
    );

    const activeTab = await chromeTabs.getActiveTab();
    expect(activeTab).toBe(mockTab);

    const tabs = await chromeTabs.getCurrentWindowTabs();
    expect(tabs).toEqual([mockTab]);
  });
});

describe('chromeTabs - create and reload operations', () => {
  beforeEach(setupChromeTabsMock);

  it('should create active right tab, duplicate, and reload', async () => {
    const activeTab = { id: 5, index: 2 } as chrome.tabs.Tab;
    (chrome.tabs.query as jest.Mock).mockImplementation(
      (queryInfo, callback) => callback([activeTab]),
    );

    await chromeTabs.createActiveRight('https://example.com', true);
    expect(chrome.tabs.create).toHaveBeenCalledWith({
      active: true,
      index: 3,
      openerTabId: 5,
      url: 'https://example.com',
    });

    await chromeTabs.duplicate();
    expect(chrome.tabs.duplicate).toHaveBeenCalledWith(5);

    chromeTabs.reload(activeTab, true);
    expect(chrome.tabs.reload).toHaveBeenCalledWith(5, { bypassCache: true });
  });
});

describe('chromeTabs - safe URL validation', () => {
  beforeEach(setupChromeTabsMock);

  it('should set url to null when creating tab with unsafe URI or non-string inputs', async () => {
    const activeTab = { id: 5, index: 2 } as chrome.tabs.Tab;
    (chrome.tabs.query as jest.Mock).mockImplementation(
      (queryInfo, callback) => callback([activeTab]),
    );

    await chromeTabs.createActiveRight('javascript:alert(1)', true);
    expect(chrome.tabs.create).toHaveBeenCalledWith({
      active: true,
      index: 3,
      openerTabId: 5,
    });

    await chromeTabs.createLast('javascript:alert(1)', true);
    expect(chrome.tabs.create).toHaveBeenCalledWith({
      active: true,
      openerTabId: 5,
    });

    await chromeTabs.createLast(123 as unknown as string, true);
    expect(chrome.tabs.create).toHaveBeenCalledWith({
      active: true,
      openerTabId: 5,
    });
  });

  it('should guard against empty array, missing tab id, and missing active tab', async () => {
    chromeTabs.close([]);
    expect(chrome.tabs.remove).not.toHaveBeenCalled();

    const tabWithoutId = { index: 0 } as chrome.tabs.Tab;
    chromeTabs.activate(tabWithoutId);
    chromeTabs.close(tabWithoutId);
    chromeTabs.close([tabWithoutId]);
    chromeTabs.reload(tabWithoutId);
    expect(chrome.tabs.update).not.toHaveBeenCalled();
    expect(chrome.tabs.remove).not.toHaveBeenCalled();
    expect(chrome.tabs.reload).not.toHaveBeenCalled();

    (chrome.tabs.query as jest.Mock).mockImplementation((_q, callback) => callback([]));
    await chromeTabs.duplicate();
    expect(chrome.tabs.duplicate).not.toHaveBeenCalled();

    await chromeTabs.createActiveRight('https://example.com', true);
    expect(chrome.tabs.create).toHaveBeenCalledWith({
      active: true,
      url: 'https://example.com',
    });

    await chromeTabs.createLast('https://example.com', false);
    expect(chrome.tabs.create).toHaveBeenCalledWith({
      active: false,
      url: 'https://example.com',
    });
  });
});

