import {chromeTabs} from './chromeTabs';

const setupChromeTabsMock = (): void => {
  globalThis.chrome = {
    tabs: {
      create: jest.fn().mockResolvedValue({id: 100}),
      duplicate: jest.fn().mockResolvedValue({id: 101}),
      query: jest.fn(),
      reload: jest.fn(),
      remove: jest.fn(),
      update: jest.fn(),
    },
  } as unknown as typeof chrome;
};

describe('chromeTabs - basic tab operations', () => {
  beforeEach(setupChromeTabsMock);

  it('should activate a tab and skip undefined id', () => {
    chromeTabs.activate({id: 123} as chrome.tabs.Tab);
    expect(chrome.tabs.update).toHaveBeenCalledWith(123, {active: true});

    (chrome.tabs.update as jest.Mock).mockClear();
    chromeTabs.activate({} as chrome.tabs.Tab);
    expect(chrome.tabs.update).not.toHaveBeenCalled();
  });

  it('should close valid tabs and skip empty arrays or undefined ids', () => {
    const tab1 = {id: 1} as chrome.tabs.Tab;
    const tab2 = {id: 2} as chrome.tabs.Tab;
    const tabNoId = {} as chrome.tabs.Tab;

    chromeTabs.close(tab1);
    expect(chrome.tabs.remove).toHaveBeenCalledWith(1);

    chromeTabs.close([tab1, tabNoId, tab2]);
    expect(chrome.tabs.remove).toHaveBeenCalledWith([1, 2]);

    (chrome.tabs.remove as jest.Mock).mockClear();
    chromeTabs.close([]);
    chromeTabs.close([tabNoId]);
    chromeTabs.close(tabNoId);
    expect(chrome.tabs.remove).not.toHaveBeenCalled();
  });

  it('should get active tab and current window tabs', async () => {
    const mockTab = {active: true, id: 10} as chrome.tabs.Tab;
    (chrome.tabs.query as jest.Mock).mockImplementation(
      (_queryInfo, callback: (tabs: chrome.tabs.Tab[]) => void) => callback([mockTab]),
    );

    expect(await chromeTabs.getActiveTab()).toBe(mockTab);
    expect(await chromeTabs.getCurrentWindowTabs()).toEqual([mockTab]);
  });
});

describe('chromeTabs - create, duplicate, reload, and guards', () => {
  beforeEach(setupChromeTabsMock);

  it('should create tabs, duplicate, and reload with defaults', async () => {
    const activeTab = {id: 5, index: 2} as chrome.tabs.Tab;
    (chrome.tabs.query as jest.Mock).mockImplementation(
      (_queryInfo, callback: (tabs: chrome.tabs.Tab[]) => void) => callback([activeTab]),
    );

    await chromeTabs.createActiveRight('https://example.com', true);
    expect(chrome.tabs.create).toHaveBeenCalledWith({
      active: true,
      index: 3,
      openerTabId: 5,
      url: 'https://example.com',
    });

    await chromeTabs.createActiveRight();
    expect(chrome.tabs.create).toHaveBeenCalledWith({
      active: true,
      index: 3,
      openerTabId: 5,
      url: undefined,
    });

    await chromeTabs.createLast();
    expect(chrome.tabs.create).toHaveBeenCalledWith({
      active: true,
      openerTabId: 5,
      url: undefined,
    });

    await chromeTabs.createLast('https://example.com', false);
    expect(chrome.tabs.create).toHaveBeenCalledWith({
      active: false,
      openerTabId: 5,
      url: 'https://example.com',
    });

    await chromeTabs.duplicate();
    expect(chrome.tabs.duplicate).toHaveBeenCalledWith(5);

    chromeTabs.reload(activeTab, true);
    expect(chrome.tabs.reload).toHaveBeenCalledWith(5, {bypassCache: true});
    chromeTabs.reload(activeTab);
    expect(chrome.tabs.reload).toHaveBeenCalledWith(5, {bypassCache: false});
  });
});

describe('chromeTabs - missing active tab guards', () => {
  beforeEach(setupChromeTabsMock);

  it('should skip create, duplicate, and reload when active tab or id is missing', async () => {
    (chrome.tabs.query as jest.Mock).mockImplementation(
      (_queryInfo, callback: (tabs: chrome.tabs.Tab[]) => void) => callback([]),
    );
    await chromeTabs.createActiveRight('https://example.com');
    await chromeTabs.createLast('https://example.com');
    await chromeTabs.duplicate();
    chromeTabs.reload({} as chrome.tabs.Tab);

    expect(chrome.tabs.create).not.toHaveBeenCalled();
    expect(chrome.tabs.duplicate).not.toHaveBeenCalled();
    expect(chrome.tabs.reload).not.toHaveBeenCalled();
  });
});

describe('chromeTabs - safe URL validation', () => {
  beforeEach(setupChromeTabsMock);

  it('should pass undefined url for unsafe URI or non-string inputs', async () => {
    const activeTab = {id: 5, index: 2} as chrome.tabs.Tab;
    (chrome.tabs.query as jest.Mock).mockImplementation(
      (_queryInfo, callback: (tabs: chrome.tabs.Tab[]) => void) => callback([activeTab]),
    );

    await chromeTabs.createActiveRight('javascript:alert(1)', true);
    expect(chrome.tabs.create).toHaveBeenCalledWith({
      active: true,
      index: 3,
      openerTabId: 5,
      url: undefined,
    });

    await chromeTabs.createLast('javascript:alert(1)', true);
    await chromeTabs.createLast(123 as unknown as string, true);
    expect(chrome.tabs.create).toHaveBeenLastCalledWith({
      active: true,
      openerTabId: 5,
      url: undefined,
    });
  });
});
