type MessageListener = (
  request: unknown,
  sender: unknown,
  sendResponse: (r?: unknown) => void,
) => boolean | void;
type InstalledListener = (details: { reason: string }) => void;

let onMessageListener: MessageListener;
let onInstalledListener: InstalledListener;

const flushAsync = async (): Promise<void> => {
  await Promise.resolve();
  await Promise.resolve();
  await new Promise((resolve) => setTimeout(resolve, 0));
};

const setupBackgroundMocks = async (options: {
  hasSessionStorage?: boolean;
  lastError?: { message: string };
} = {}): Promise<Record<string, unknown>> => {
  jest.resetModules();
  const sessionStore: Record<string, unknown> = {};
  const sessionArea =
    options.hasSessionStorage === false
      ? undefined
      : {
        get: jest.fn((key: string, cb: (result: Record<string, unknown>) => void) => {
          cb({[key]: sessionStore[key]});
        }),
        set: jest.fn((items: Record<string, unknown>, cb?: () => void) => {
          Object.assign(sessionStore, items);
          cb?.();
        }),
      };

  globalThis.chrome = {
    runtime: {
      getURL: jest.fn((p: string) => `chrome-extension://id/${p}`),
      lastError: options.lastError,
      onInstalled: {
        addListener: jest.fn((listener: InstalledListener) => {
          onInstalledListener = listener;
        }),
      },
      onMessage: {
        addListener: jest.fn((listener: MessageListener) => {
          onMessageListener = listener;
        }),
      },
      openOptionsPage: jest.fn().mockResolvedValue(undefined),
    },
    storage: sessionArea ? {session: sessionArea} : {},
    tabs: {
      create: jest.fn().mockResolvedValue({id: 1}),
      query: jest.fn((_q, cb: (tabs: chrome.tabs.Tab[]) => void) =>
        cb([{active: true, id: 1, index: 0} as chrome.tabs.Tab]),
      ),
      remove: jest.fn(),
    },
  } as unknown as typeof chrome;

  await import('./background');
  return sessionStore;
};

describe('background script - message handlers', () => {
  beforeEach(() => setupBackgroundMocks());
  afterEach(() => jest.restoreAllMocks());

  it('should register listeners and handle executeAction synchronously', () => {
    expect(onMessageListener).toBeDefined();
    expect(onInstalledListener).toBeDefined();

    const sendResponse = jest.fn();
    const keepOpen = onMessageListener(
      {event: 'close_tab', href: null, msg: 'executeAction'},
      {},
      sendResponse,
    );
    expect(keepOpen).toBeUndefined();
    expect(sendResponse).toHaveBeenCalledWith({wasExecuted: true});
  });

  it('should persist nextMenuSkip in chrome.storage.session and cache reads/writes', async () => {
    const sendResponse = jest.fn();
    const sessionGet = chrome.storage.session.get as jest.Mock;
    const sessionSet = chrome.storage.session.set as jest.Mock;

    expect(onMessageListener({msg: 'nextMenuSkipGet'}, {}, sendResponse)).toBe(true);
    await flushAsync();
    expect(sendResponse).toHaveBeenCalledWith({nextMenuSkip: false});
    expect(sessionGet).toHaveBeenCalledTimes(1);

    expect(onMessageListener({msg: 'nextMenuSkipOn'}, {}, sendResponse)).toBe(true);
    await flushAsync();
    expect(sessionSet).toHaveBeenCalledTimes(1);
    onMessageListener({msg: 'nextMenuSkipOn'}, {}, sendResponse);
    await flushAsync();
    expect(sessionSet).toHaveBeenCalledTimes(1);

    sendResponse.mockClear();
    onMessageListener({msg: 'nextMenuSkipGet'}, {}, sendResponse);
    await flushAsync();
    expect(sendResponse).toHaveBeenCalledWith({nextMenuSkip: true});
    expect(sessionGet).toHaveBeenCalledTimes(1);

    expect(onMessageListener({msg: 'nextMenuSkipOff'}, {}, sendResponse)).toBe(true);
    await flushAsync();
    expect(sessionSet).toHaveBeenCalledTimes(2);
    sendResponse.mockClear();
    onMessageListener({msg: 'nextMenuSkipGet'}, {}, sendResponse);
    await flushAsync();
    expect(sendResponse).toHaveBeenCalledWith({nextMenuSkip: false});
    expect(sessionGet).toHaveBeenCalledTimes(1);
  });
});

describe('background script - invalid requests', () => {
  beforeEach(() => setupBackgroundMocks());
  afterEach(() => jest.restoreAllMocks());

  it('should safely handle unknown, prototype, and invalid requests', () => {
    const sendResponse = jest.fn();
    ['unknown', 'toString', 'constructor', 'hasOwnProperty', '__proto__'].forEach((msg) => {
      sendResponse.mockClear();
      onMessageListener({msg}, {}, sendResponse);
      expect(sendResponse).toHaveBeenCalledWith({message: 'unknown command'});
    });

    [null, undefined, {}, {msg: 123}].forEach((req) => {
      sendResponse.mockClear();
      expect(() => onMessageListener(req, {}, sendResponse)).not.toThrow();
      expect(sendResponse).toHaveBeenCalledWith({message: 'unknown command'});
    });
  });
});

describe('background script - fallback and install handler', () => {
  afterEach(() => jest.restoreAllMocks());

  it('should fallback to memory when chrome.storage.session is unavailable', async () => {
    await setupBackgroundMocks({hasSessionStorage: false});
    const sendResponse = jest.fn();
    onMessageListener({msg: 'nextMenuSkipGet'}, {}, sendResponse);
    await flushAsync();
    expect(sendResponse).toHaveBeenCalledWith({nextMenuSkip: false});

    sendResponse.mockClear();
    onMessageListener({msg: 'nextMenuSkipOn'}, {}, sendResponse);
    await flushAsync();
    sendResponse.mockClear();
    onMessageListener({msg: 'nextMenuSkipGet'}, {}, sendResponse);
    await flushAsync();
    expect(sendResponse).toHaveBeenCalledWith({nextMenuSkip: true});
  });

  it('should handle chrome.runtime.lastError on session storage', async () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation();
    await setupBackgroundMocks({lastError: {message: 'session error'}});
    const sendResponse = jest.fn();
    onMessageListener({msg: 'nextMenuSkipOn'}, {}, sendResponse);
    await flushAsync();
    expect(errorSpy).toHaveBeenCalledWith('session error');

    sendResponse.mockClear();
    onMessageListener({msg: 'nextMenuSkipGet'}, {}, sendResponse);
    await flushAsync();
    expect(sendResponse).toHaveBeenCalledWith({nextMenuSkip: true});
  });

  it('should open options page on install and log errors', async () => {
    await setupBackgroundMocks();
    onInstalledListener({reason: 'install'});
    await flushAsync();
    expect(chrome.runtime.openOptionsPage).toHaveBeenCalled();

    (chrome.runtime.openOptionsPage as jest.Mock).mockClear();
    onInstalledListener({reason: 'update'});
    await flushAsync();
    expect(chrome.runtime.openOptionsPage).not.toHaveBeenCalled();

    const errorSpy = jest.spyOn(console, 'error').mockImplementation();
    (chrome.runtime.openOptionsPage as jest.Mock).mockRejectedValueOnce(new Error('open failed'));
    onInstalledListener({reason: 'install'});
    await flushAsync();
    expect(errorSpy).toHaveBeenCalled();
  });
});
