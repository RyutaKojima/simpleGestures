import actionTabHistoryBack, {
  resetTabHistoryBackFallbackState,
  TAB_HISTORY_WINDOW_MS,
} from './tab_history_back';

interface SessionStorageMock {
  data: Record<string, unknown>;
  get: jest.Mock;
  remove: jest.Mock;
  set: jest.Mock;
}

const createSessionStorageMock = (): SessionStorageMock => {
  const data: Record<string, unknown> = {};
  return {
    data,
    get: jest.fn((key: string, cb: (result: Record<string, unknown>) => void) => {
      cb({[key]: data[key]});
    }),
    remove: jest.fn((key: string, cb?: () => void) => {
      delete data[key];
      cb?.();
    }),
    set: jest.fn((items: Record<string, unknown>, cb?: () => void) => {
      Object.assign(data, items);
      cb?.();
    }),
  };
};

const setupChrome = (
  tabsRef: { current: chrome.tabs.Tab[] },
  session?: SessionStorageMock,
): void => {
  globalThis.chrome = {
    runtime: {},
    storage: session ? {session} : undefined,
    tabs: {
      query: jest.fn((_q, cb: (tabs: chrome.tabs.Tab[]) => void) => cb(tabsRef.current)),
      update: jest.fn((tabId: number, props: chrome.tabs.UpdateProperties) => {
        if (props.active) {
          tabsRef.current = tabsRef.current.map((tab) => ({
            ...tab,
            active: tab.id === tabId,
          }));
        }
      }),
    },
  } as unknown as typeof chrome;
};

describe('tab_history_back - traversal and skipping', () => {
  beforeEach(() => {
    resetTabHistoryBackFallbackState();
    jest.spyOn(Date, 'now').mockReturnValue(10000);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('traverses C -> B -> A within time window and resets after reaching the end', async () => {
    const tabsRef = {
      current: [
        {active: false, id: 1, index: 0, lastAccessed: 1000, windowId: 10},
        {active: false, id: 2, index: 1, lastAccessed: 2000, windowId: 10},
        {active: true, id: 3, index: 2, lastAccessed: 3000, windowId: 10},
      ] as chrome.tabs.Tab[],
    };
    const session = createSessionStorageMock();
    setupChrome(tabsRef, session);

    await actionTabHistoryBack();
    expect(chrome.tabs.update).toHaveBeenLastCalledWith(2, {active: true});

    (Date.now as jest.Mock).mockReturnValue(10500);
    await actionTabHistoryBack();
    expect(chrome.tabs.update).toHaveBeenLastCalledWith(1, {active: true});

    (chrome.tabs.update as jest.Mock).mockClear();
    (Date.now as jest.Mock).mockReturnValue(11000);
    await actionTabHistoryBack();
    expect(chrome.tabs.update).not.toHaveBeenCalled();
    expect(session.remove).toHaveBeenCalledWith('tabHistoryBackState', expect.any(Function));
  });
});

describe('tab_history_back - skipping and resets', () => {
  beforeEach(() => {
    resetTabHistoryBackFallbackState();
    jest.spyOn(Date, 'now').mockReturnValue(10000);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('skips closed tabs and resets on timeout or window change', async () => {
    const tabsRef = {
      current: [
        {active: false, id: 1, index: 0, lastAccessed: 1000, windowId: 10},
        {active: false, id: 2, index: 1, lastAccessed: 2000, windowId: 10},
        {active: false, id: 3, index: 2, lastAccessed: 3000, windowId: 10},
        {active: true, id: 4, index: 3, lastAccessed: 4000, windowId: 10},
      ] as chrome.tabs.Tab[],
    };
    const session = createSessionStorageMock();
    setupChrome(tabsRef, session);

    await actionTabHistoryBack();
    expect(chrome.tabs.update).toHaveBeenLastCalledWith(3, {active: true});

    tabsRef.current = tabsRef.current.filter((tab) => tab.id !== 2);
    (Date.now as jest.Mock).mockReturnValue(10000 + TAB_HISTORY_WINDOW_MS);
    await actionTabHistoryBack();
    expect(chrome.tabs.update).toHaveBeenLastCalledWith(1, {active: true});

    tabsRef.current = [
      {active: true, id: 1, index: 0, lastAccessed: 5000, windowId: 10},
      {active: false, id: 3, index: 1, lastAccessed: 3000, windowId: 10},
      {active: false, id: 4, index: 2, lastAccessed: 4000, windowId: 10},
    ] as chrome.tabs.Tab[];
    (Date.now as jest.Mock).mockReturnValue(10000 + TAB_HISTORY_WINDOW_MS * 3);
    await actionTabHistoryBack();
    expect(chrome.tabs.update).toHaveBeenLastCalledWith(4, {active: true});

    tabsRef.current = [
      {active: true, id: 9, index: 0, lastAccessed: 9000, windowId: 20},
      {active: false, id: 8, index: 1, lastAccessed: 8000, windowId: 20},
    ] as chrome.tabs.Tab[];
    await actionTabHistoryBack();
    expect(chrome.tabs.update).toHaveBeenLastCalledWith(8, {active: true});
  });
});

describe('tab_history_back - edge cases and session storage fallbacks', () => {
  beforeEach(() => {
    resetTabHistoryBackFallbackState();
    jest.spyOn(Date, 'now').mockReturnValue(10000);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('safely handles no active tab, missing lastAccessed, and missing tab IDs', async () => {
    const tabsRef = {current: [] as chrome.tabs.Tab[]};
    const session = createSessionStorageMock();
    setupChrome(tabsRef, session);

    await actionTabHistoryBack();
    expect(chrome.tabs.update).not.toHaveBeenCalled();

    tabsRef.current = [
      {active: true, id: 1, index: 0, lastAccessed: 1000},
      {active: false, id: 2, index: 1},
    ] as chrome.tabs.Tab[];
    await actionTabHistoryBack();
    expect(chrome.tabs.update).not.toHaveBeenCalled();

    tabsRef.current = [
      {active: true, index: 0, lastAccessed: 3000},
      {active: false, id: 2, index: 1, lastAccessed: 2000},
    ] as chrome.tabs.Tab[];
    await actionTabHistoryBack();
    expect(chrome.tabs.update).toHaveBeenLastCalledWith(2, {active: true});
  });
});

describe('tab_history_back - session storage fallbacks', () => {
  beforeEach(() => {
    resetTabHistoryBackFallbackState();
    jest.spyOn(Date, 'now').mockReturnValue(10000);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('falls back to memory when chrome.storage.session is unavailable or fails', async () => {
    const tabsRef = {
      current: [
        {active: false, id: 1, index: 0, lastAccessed: 1000, windowId: 1},
        {active: false, id: 2, index: 1, lastAccessed: 2000, windowId: 1},
        {active: true, id: 3, index: 2, lastAccessed: 3000, windowId: 1},
      ] as chrome.tabs.Tab[],
    };
    setupChrome(tabsRef);

    await actionTabHistoryBack();
    expect(chrome.tabs.update).toHaveBeenLastCalledWith(2, {active: true});
    await actionTabHistoryBack();
    expect(chrome.tabs.update).toHaveBeenLastCalledWith(1, {active: true});
    await actionTabHistoryBack();

    const errorSpy = jest.spyOn(console, 'error').mockImplementation();
    const errorSession = createSessionStorageMock();
    const withLastError = (message: string, run: () => void): void => {
      const runtime = chrome.runtime as { lastError?: { message: string } };
      runtime.lastError = {message};
      run();
      delete runtime.lastError;
    };
    errorSession.get.mockImplementation((_k, cb: (r: Record<string, unknown>) => void) => {
      withLastError('session read error', () => cb({}));
    });
    errorSession.set.mockImplementation((_items, cb?: () => void) => {
      withLastError('session write error', () => cb?.());
    });
    errorSession.remove.mockImplementation((_key, cb?: () => void) => {
      withLastError('session remove error', () => cb?.());
    });
    setupChrome(tabsRef, errorSession);

    tabsRef.current = [
      {active: false, id: 1, index: 0, lastAccessed: 1000, windowId: 1},
      {active: true, id: 2, index: 1, lastAccessed: 2000, windowId: 1},
    ] as chrome.tabs.Tab[];
    await actionTabHistoryBack();
    await actionTabHistoryBack();
    expect(errorSpy).toHaveBeenCalledWith('session write error');
    expect(errorSpy).toHaveBeenCalledWith('session remove error');
  });
});

describe('tab_history_back - invalid stored state', () => {
  beforeEach(() => {
    resetTabHistoryBackFallbackState();
    jest.spyOn(Date, 'now').mockReturnValue(10000);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('ignores invalid stored state payloads', async () => {
    const tabsRef = {
      current: [
        {active: false, id: 1, index: 0, lastAccessed: 1000, windowId: 1},
        {active: true, id: 2, index: 1, lastAccessed: 2000, windowId: 1},
      ] as chrome.tabs.Tab[],
    };
    const session = createSessionStorageMock();
    session.data.tabHistoryBackState = {invalid: true};
    setupChrome(tabsRef, session);

    await actionTabHistoryBack();
    expect(chrome.tabs.update).toHaveBeenLastCalledWith(1, {active: true});
  });
});
