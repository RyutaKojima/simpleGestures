import * as contentHandlerModule from './content_handler';
import {ContentHandlerInstance, initContentHandler} from './content_handler';

const LINUX_UA = [
  'Mozilla/5.0 (X11; Linux x86_64)',
  'AppleWebKit/537.36 (KHTML, like Gecko)',
  'Chrome/120.0.0.0 Safari/537.36',
].join(' ');

const WINDOWS_UA = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
  'AppleWebKit/537.36 (KHTML, like Gecko)',
  'Chrome/120.0.0.0 Safari/537.36',
].join(' ');

const MAC_UA = [
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
  'AppleWebKit/537.36 (KHTML, like Gecko)',
  'Chrome/120.0.0.0 Safari/537.36',
].join(' ');

const markTrusted = <T extends Event>(event: T): T => {
  const symbols = Object.getOwnPropertySymbols(event);
  if (symbols.length > 0) {
    const impl = (event as unknown as Record<symbol, unknown>)[symbols[0]];
    if (impl) {
      Object.defineProperty(impl, 'isTrusted', {
        get: () => true,
        set: () => undefined,
      });
    }
  }
  return event;
};

const flushAsync = async (): Promise<void> => {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
};

const originalUserAgentDescriptor = Object.getOwnPropertyDescriptor(
  window.navigator,
  'userAgent',
);
const originalUserAgentDataDescriptor = Object.getOwnPropertyDescriptor(
  window.navigator,
  'userAgentData',
);

const setUserAgent = (userAgent: string): void => {
  Object.defineProperty(window.navigator, 'userAgent', {
    configurable: true,
    get: () => userAgent,
  });
};

const setUserAgentDataPlatform = (platform?: string): void => {
  if (platform === undefined) {
    if (originalUserAgentDataDescriptor) {
      Object.defineProperty(window.navigator, 'userAgentData', originalUserAgentDataDescriptor);
    } else {
      delete (window.navigator as {userAgentData?: unknown}).userAgentData;
    }
    return;
  }

  Object.defineProperty(window.navigator, 'userAgentData', {
    configurable: true,
    get: () => ({platform}),
  });
};

const restoreNavigator = (): void => {
  if (originalUserAgentDescriptor) {
    Object.defineProperty(window.navigator, 'userAgent', originalUserAgentDescriptor);
  }
  if (originalUserAgentDataDescriptor) {
    Object.defineProperty(window.navigator, 'userAgentData', originalUserAgentDataDescriptor);
  } else {
    delete (window.navigator as {userAgentData?: unknown}).userAgentData;
  }
};

interface HandlerSetupOptions {
  confirmResult?: boolean;
  deferOptionLoad?: boolean;
  initialNextMenuSkip?: { nextMenuSkip: boolean } | undefined;
  options?: Record<string, unknown>;
  reloadPage?: jest.Mock;
  sendMessageImpl?: jest.Mock;
  userAgent?: string;
  userAgentDataPlatform?: string;
}

type StorageChangedListener = (
  changes: { [key: string]: chrome.storage.StorageChange },
  areaName: string,
) => void;

interface HandlerSetupResult {
  confirmMock: jest.Mock;
  emitStorageChange: (
    changes: { [key: string]: chrome.storage.StorageChange },
    areaName?: string,
  ) => void;
  removeStorageListener: jest.Mock;
  sendMessage: jest.Mock;
}

const getOverlayElement = (id: string): HTMLElement | null =>
  document.getElementById('simpleGesturesOverlayHost')?.shadowRoot?.getElementById(id) ?? null;

let activeHandler: ContentHandlerInstance | null = null;
let mockTime = 10000;

const mockCanvasAndChrome = (config: HandlerSetupOptions): HandlerSetupResult => {
  jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    beginPath: jest.fn(),
    clearRect: jest.fn(),
    fillStyle: '',
    fillText: jest.fn(),
    lineTo: jest.fn(),
    lineWidth: 0,
    moveTo: jest.fn(),
    setTransform: jest.fn(),
    stroke: jest.fn(),
    strokeStyle: '',
  } as unknown as CanvasRenderingContext2D);

  const sendMessage =
    config.sendMessageImpl ??
    jest.fn((_param, callback) => {
      callback?.(
        'initialNextMenuSkip' in config ? config.initialNextMenuSkip : {nextMenuSkip: false},
      );
    });

  const storageListeners = new Set<StorageChangedListener>();
  const removeStorageListener = jest.fn((listener: StorageChangedListener) => {
    storageListeners.delete(listener);
  });

  globalThis.chrome = {
    runtime: {sendMessage},
    storage: {
      local: {
        get: jest.fn((_key, cb) => {
          if (config.deferOptionLoad) {
            return;
          }
          cb({options: JSON.stringify(config.options ?? {enabled: true, trail_on: true})});
        }),
      },
      onChanged: {
        addListener: jest.fn((listener: StorageChangedListener) => {
          storageListeners.add(listener);
        }),
        removeListener: removeStorageListener,
      },
    },
  } as unknown as typeof chrome;

  const emitStorageChange = (
    changes: { [key: string]: chrome.storage.StorageChange },
    areaName = 'local',
  ): void => {
    storageListeners.forEach((listener) => listener(changes, areaName));
  };

  const confirmMock = jest.fn().mockReturnValue(config.confirmResult ?? true);
  window.confirm = confirmMock;
  return {confirmMock, emitStorageChange, removeStorageListener, sendMessage};
};

const setupHandler = async (config: HandlerSetupOptions = {}): Promise<HandlerSetupResult> => {
  activeHandler?.dispose();
  activeHandler = null;
  mockTime += 2000;
  jest.spyOn(Date, 'now').mockReturnValue(mockTime);
  setUserAgent(config.userAgent ?? WINDOWS_UA);
  setUserAgentDataPlatform(config.userAgentDataPlatform);
  document.body.innerHTML =
    '<div><a id="testLink" href="https://example.com/test"><span>Click</span></a></div>';

  const result = mockCanvasAndChrome(config);
  activeHandler = initContentHandler(
    config.reloadPage ? {reloadPage: config.reloadPage} : undefined,
  );
  await flushAsync();
  return result;
};

const cleanupHandler = (): void => {
  activeHandler?.dispose();
  activeHandler = null;
  restoreNavigator();
  jest.useRealTimers();
  jest.restoreAllMocks();
};

const dispatchMouse = (
  type: 'mousedown' | 'mousemove' | 'mouseup',
  pageX: number,
  pageY: number,
  init: MouseEventInit = {},
  target?: Element,
): MouseEvent => {
  const event = markTrusted(
    new MouseEvent(type, {bubbles: true, button: 2, buttons: type === 'mouseup' ? 0 : 2, ...init}),
  );
  Object.defineProperty(event, 'pageX', {value: pageX});
  Object.defineProperty(event, 'pageY', {value: pageY});
  if (target) {
    Object.defineProperty(event, 'target', {value: target});
  }
  document.dispatchEvent(event);
  return event;
};

const dispatchContextmenu = (trusted = true): MouseEvent => {
  const base = new MouseEvent('contextmenu', {bubbles: true, cancelable: true});
  const event = trusted ? markTrusted(base) : base;
  document.dispatchEvent(event);
  return event;
};

const dispatchKey = (type: 'keydown' | 'keyup', key: string, trusted = true, repeat = false) => {
  const base = new KeyboardEvent(type, {bubbles: true, key, repeat});
  document.dispatchEvent(trusted ? markTrusted(base) : base);
};

describe('handler.ts entrypoint', () => {
  afterEach(cleanupHandler);

  it('should call initContentHandler on module import', async () => {
    jest.resetModules();
    const freshModule = await import('./content_handler');
    const spy = jest.spyOn(freshModule, 'initContentHandler').mockReturnValue({dispose: jest.fn()});
    await import('./handler');
    expect(spy).toHaveBeenCalledTimes(1);
    expect(contentHandlerModule.initContentHandler).toBeDefined();
  });
});

describe('content_handler - keyboard, focus, and Ctrl suppression', () => {
  afterEach(cleanupHandler);

  it('should ignore untrusted focus, keydown, and keyup events', async () => {
    await setupHandler();
    const storageGet = chrome.storage.local.get as jest.Mock;
    storageGet.mockClear();

    window.dispatchEvent(new FocusEvent('focus', {bubbles: true}));
    dispatchKey('keydown', 'Control', false);
    dispatchKey('keyup', 'Control', false);
    await flushAsync();

    expect(storageGet).not.toHaveBeenCalled();

    const link = document.getElementById('testLink')!;
    dispatchMouse('mousedown', 100, 100, {}, link);
    dispatchMouse('mousemove', 200, 100);
    expect(getOverlayElement('gestureTrailCanvas')).not.toBeNull();
  });

  it('should suppress gesture while Ctrl is pressed and resume after keyup', async () => {
    await setupHandler();
    const link = document.getElementById('testLink')!;

    dispatchKey('keydown', 'Control', true, false);
    dispatchKey('keydown', 'Control', true, true);
    dispatchMouse('mousedown', 100, 100, {}, link);
    dispatchMouse('mousemove', 200, 100);
    expect(getOverlayElement('gestureTrailCanvas')).toBeNull();

    dispatchKey('keyup', 'Control', true);
    dispatchMouse('mousedown', 100, 100, {}, link);
    dispatchMouse('mousemove', 200, 100);
    expect(getOverlayElement('gestureTrailCanvas')).not.toBeNull();
  });

  it('should reset keyboard/gesture and reload options on trusted focus', async () => {
    await setupHandler();
    const storageGet = chrome.storage.local.get as jest.Mock;
    storageGet.mockClear();
    mockTime += 2000;
    jest.spyOn(Date, 'now').mockReturnValue(mockTime);

    dispatchKey('keydown', 'Control', true);
    window.dispatchEvent(markTrusted(new FocusEvent('focus', {bubbles: true})));
    await flushAsync();

    expect(storageGet).toHaveBeenCalledTimes(1);
    const link = document.getElementById('testLink')!;
    dispatchMouse('mousedown', 100, 100, {}, link);
    dispatchMouse('mousemove', 200, 100);
    expect(getOverlayElement('gestureTrailCanvas')).not.toBeNull();
  });
});

describe('content_handler - versionUp and sendMessage errors', () => {
  afterEach(cleanupHandler);

  it('should confirm reload once on context invalidated and disable extension', async () => {
    const reloadPage = jest.fn();
    let shouldThrow = false;
    const sendMessage = jest.fn((_param, cb) => {
      if (shouldThrow) {
        throw new Error('Extension context invalidated.');
      }
      cb?.({nextMenuSkip: false});
    });
    const {confirmMock} = await setupHandler({reloadPage, sendMessageImpl: sendMessage});

    shouldThrow = true;
    const link = document.getElementById('testLink')!;
    dispatchMouse('mousedown', 100, 100, {}, link);
    dispatchMouse('mousemove', 100, 200);
    dispatchMouse('mouseup', 100, 200);

    expect(confirmMock).toHaveBeenCalledTimes(1);
    expect(reloadPage).toHaveBeenCalledTimes(1);
    expect(dispatchContextmenu().defaultPrevented).toBe(false);
  });

  it('should not reload when confirm is declined and still disable events', async () => {
    const reloadPage = jest.fn();
    const sendMessage = jest.fn(() => {
      throw new Error('Extension context invalidated.');
    });
    const {confirmMock} = await setupHandler({
      confirmResult: false,
      reloadPage,
      sendMessageImpl: sendMessage,
    });

    expect(confirmMock).toHaveBeenCalledTimes(1);
    expect(reloadPage).not.toHaveBeenCalled();
    expect(dispatchContextmenu().defaultPrevented).toBe(false);
  });

  it('should log unexpected sendMessage errors without prompting confirm', async () => {
    const error = new Error('unexpected error');
    const errorSpy = jest.spyOn(console, 'error').mockImplementation();
    const {confirmMock} = await setupHandler({
      sendMessageImpl: jest.fn(() => {
        throw error;
      }),
    });

    expect(confirmMock).not.toHaveBeenCalled();
    expect(errorSpy).toHaveBeenCalledWith(error);
  });
});

describe('content_handler - chrome.runtime.lastError', () => {
  afterEach(cleanupHandler);

  it('should handle chrome.runtime.lastError for invalidated and unexpected errors', async () => {
    const reloadPage = jest.fn();
    const errorSpy = jest.spyOn(console, 'error').mockImplementation();
    const sendInvalidated = jest.fn((_p, cb: (r?: unknown) => void) => {
      (chrome.runtime as unknown as {lastError?: {message?: string}}).lastError = {
        message: 'Extension context invalidated.',
      };
      cb(undefined);
    });
    const {confirmMock} = await setupHandler({reloadPage, sendMessageImpl: sendInvalidated});
    expect(confirmMock).toHaveBeenCalledTimes(1);
    expect(reloadPage).toHaveBeenCalledTimes(1);

    const sendOther = jest.fn((_p, cb: (r?: unknown) => void) => {
      (chrome.runtime as unknown as {lastError?: {message?: string}}).lastError = {};
      cb(undefined);
    });
    await setupHandler({sendMessageImpl: sendOther});
    expect(errorSpy).toHaveBeenCalled();
  });
});

describe('content_handler - disabled state and event guards', () => {
  afterEach(cleanupHandler);

  it('should ignore all mouse and contextmenu events when extension is disabled', async () => {
    const {sendMessage} = await setupHandler({options: {enabled: false}});
    sendMessage.mockClear();
    const link = document.getElementById('testLink')!;

    dispatchMouse('mousedown', 100, 100, {}, link);
    dispatchMouse('mousemove', 200, 100);
    dispatchMouse('mouseup', 200, 100);
    const ctx = dispatchContextmenu();

    expect(getOverlayElement('gestureTrailCanvas')).toBeNull();
    expect(sendMessage).not.toHaveBeenCalled();
    expect(ctx.defaultPrevented).toBe(false);
  });

  it('should ignore untrusted events, non-right clicks, and unpressed moves', async () => {
    const {sendMessage} = await setupHandler();
    sendMessage.mockClear();
    const link = document.getElementById('testLink')!;

    document.dispatchEvent(new MouseEvent('mousedown', {bubbles: true, button: 2}));
    document.dispatchEvent(new MouseEvent('mousemove', {bubbles: true, buttons: 2}));
    document.dispatchEvent(new MouseEvent('mouseup', {bubbles: true, button: 2}));
    expect(dispatchContextmenu(false).defaultPrevented).toBe(false);

    dispatchMouse('mousedown', 100, 100, {button: 0, buttons: 1}, link);
    dispatchMouse('mousedown', 100, 100, {button: 99, buttons: 0}, link);
    dispatchMouse('mousemove', 200, 100, {buttons: 0});
    dispatchMouse('mouseup', 200, 100, {button: 99});

    expect(getOverlayElement('gestureTrailCanvas')).toBeNull();
    expect(sendMessage).not.toHaveBeenCalled();
  });
});

describe('content_handler - drawing options', () => {
  afterEach(cleanupHandler);

  it('should respect trail_on and text options and avoid duplicate infoDiv append', async () => {
    await setupHandler({options: {action_text_on: false, command_text_on: false, trail_on: false}});
    const link = document.getElementById('testLink')!;
    dispatchMouse('mousedown', 100, 100, {}, link);
    dispatchMouse('mousemove', 200, 100);
    expect(getOverlayElement('gestureTrailCanvas')).toBeNull();
    expect(getOverlayElement('infoDiv')).toBeNull();
    dispatchMouse('mouseup', 200, 100);

    await setupHandler({options: {action_text_on: true, command_text_on: true, trail_on: true}});
    const appendSpy = jest.spyOn(document.body, 'appendChild');
    const link2 = document.getElementById('testLink')!;
    dispatchMouse('mousedown', 100, 100, {}, link2);
    dispatchMouse('mousedown', 150, 100, {}, link2);
    dispatchMouse('mousemove', 152, 100);
    dispatchMouse('mousemove', 200, 100);
    dispatchMouse('mousemove', 200, 200);

    const hostAppends = appendSpy.mock.calls.filter(
      ([n]) => (n as HTMLElement).id === 'simpleGesturesOverlayHost',
    );
    expect(hostAppends).toHaveLength(1);
    const shadow = document.getElementById('simpleGesturesOverlayHost')?.shadowRoot;
    expect(shadow?.querySelectorAll('#infoDiv')).toHaveLength(1);
    dispatchMouse('mouseup', 200, 200);
    expect(getOverlayElement('gestureTrailCanvas')).toBeNull();
    expect(getOverlayElement('infoDiv')).toBeNull();
  });
});

describe('content_handler - action dispatch', () => {
  afterEach(cleanupHandler);

  it('should execute content action locally without sending executeAction', async () => {
    const forwardSpy = jest.spyOn(window.history, 'forward').mockImplementation();
    const {sendMessage} = await setupHandler();
    sendMessage.mockClear();
    const link = document.getElementById('testLink')!;

    dispatchMouse('mousedown', 100, 100, {}, link);
    dispatchMouse('mousemove', 200, 100);
    dispatchMouse('mouseup', 200, 100);

    expect(forwardSpy).toHaveBeenCalledTimes(1);
    expect(sendMessage).toHaveBeenCalledWith({msg: 'nextMenuSkipOn'}, expect.any(Function));
    expect(sendMessage).not.toHaveBeenCalledWith(
      expect.objectContaining({msg: 'executeAction'}),
      expect.any(Function),
    );
  });

  it('should send executeAction on non-link and skip unregistered commands', async () => {
    const dispatchSpy = jest
      .spyOn(HTMLAnchorElement.prototype, 'dispatchEvent')
      .mockReturnValue(true);
    const {sendMessage} = await setupHandler({options: {gesture_new_tab: 'D', trail_on: true}});
    sendMessage.mockClear();
    const link = document.getElementById('testLink')!;

    dispatchMouse('mousedown', 100, 100, {}, document.body);
    dispatchMouse('mousemove', 100, 200);
    dispatchMouse('mouseup', 100, 200);
    expect(dispatchSpy).not.toHaveBeenCalled();
    expect(sendMessage).toHaveBeenCalledWith(
      {event: 'new_tab', href: null, msg: 'executeAction'},
      expect.any(Function),
    );

    sendMessage.mockClear();
    dispatchMouse('mousedown', 100, 100, {}, link);
    dispatchMouse('mousemove', 200, 100);
    dispatchMouse('mousemove', 200, 200);
    dispatchMouse('mousemove', 100, 200);
    dispatchMouse('mousemove', 100, 100);
    dispatchMouse('mousemove', 200, 100);
    dispatchMouse('mouseup', 200, 100);
    expect(sendMessage).toHaveBeenCalledWith({msg: 'nextMenuSkipOn'}, expect.any(Function));
    expect(sendMessage).not.toHaveBeenCalledWith(
      expect.objectContaining({msg: 'executeAction'}),
      expect.any(Function),
    );
  });
});

describe('content_handler - local new_tab dispatch on links', () => {
  afterEach(cleanupHandler);

  it('should handle new_tab and new_tab_background on links without executeAction', async () => {
    const dispatchSpy = jest
      .spyOn(HTMLAnchorElement.prototype, 'dispatchEvent')
      .mockReturnValue(true);
    const {sendMessage} = await setupHandler({
      options: {gesture_new_tab: 'D', gesture_new_tab_background: 'U', trail_on: true},
    });
    sendMessage.mockClear();
    const link = document.getElementById('testLink')!;

    dispatchMouse('mousedown', 100, 100, {}, link);
    dispatchMouse('mousemove', 100, 200);
    dispatchMouse('mouseup', 100, 200);
    expect(dispatchSpy).toHaveBeenCalledTimes(1);
    expect(sendMessage).not.toHaveBeenCalledWith(
      expect.objectContaining({msg: 'executeAction'}),
      expect.any(Function),
    );

    dispatchSpy.mockClear();
    sendMessage.mockClear();
    dispatchMouse('mousedown', 100, 200, {}, link);
    dispatchMouse('mousemove', 100, 100);
    dispatchMouse('mouseup', 100, 100);
    expect(dispatchSpy).toHaveBeenCalledTimes(1);
    expect(sendMessage).not.toHaveBeenCalledWith(
      expect.objectContaining({msg: 'executeAction'}),
      expect.any(Function),
    );
  });
});

describe('content_handler - OS contextmenu and initial nextMenuSkip', () => {
  afterEach(cleanupHandler);

  it('should honor initial nextMenuSkip=true and tolerate undefined response', async () => {
    await setupHandler({initialNextMenuSkip: {nextMenuSkip: true}, userAgent: WINDOWS_UA});
    expect(dispatchContextmenu().defaultPrevented).toBe(true);
    expect(dispatchContextmenu().defaultPrevented).toBe(false);

    await setupHandler({initialNextMenuSkip: undefined, userAgent: WINDOWS_UA});
    expect(dispatchContextmenu().defaultPrevented).toBe(false);
  });

  it('should suppress contextmenu after gesture on Windows', async () => {
    const {sendMessage} = await setupHandler({userAgent: WINDOWS_UA});
    const link = document.getElementById('testLink')!;

    dispatchMouse('mousedown', 100, 100, {}, link);
    dispatchMouse('mousemove', 200, 100);
    dispatchMouse('mouseup', 200, 100);

    expect(dispatchContextmenu().defaultPrevented).toBe(true);
    expect(sendMessage).toHaveBeenCalledWith({msg: 'nextMenuSkipOn'}, expect.any(Function));
  });

  it('should suppress first contextmenu and allow double click on Linux and macOS', async () => {
    await setupHandler({userAgent: LINUX_UA});
    const link = document.getElementById('testLink')!;
    dispatchMouse('mousedown', 100, 100, {}, link);
    expect(dispatchContextmenu().defaultPrevented).toBe(true);
    expect(dispatchContextmenu().defaultPrevented).toBe(false);

    await setupHandler({userAgent: MAC_UA});
    expect(dispatchContextmenu().defaultPrevented).toBe(true);
    expect(dispatchContextmenu().defaultPrevented).toBe(false);
  });

  it('should expire Linux contextmenu timer after 500ms', async () => {
    jest.useFakeTimers();
    await setupHandler({userAgent: LINUX_UA});

    expect(dispatchContextmenu().defaultPrevented).toBe(true);
    jest.advanceTimersByTime(500);
    expect(dispatchContextmenu().defaultPrevented).toBe(true);
  });
});

describe('content_handler - OS-specific event sequences', () => {
  afterEach(cleanupHandler);

  it('should follow Windows right-click sequence for single click and gesture', async () => {
    await setupHandler({userAgent: WINDOWS_UA, userAgentDataPlatform: 'Windows'});
    const link = document.getElementById('testLink')!;

    dispatchMouse('mousedown', 100, 100, {}, link);
    dispatchMouse('mouseup', 100, 100);
    expect(dispatchContextmenu().defaultPrevented).toBe(false);

    dispatchMouse('mousedown', 100, 100, {}, link);
    dispatchMouse('mousemove', 200, 100);
    dispatchMouse('mouseup', 200, 100);
    expect(dispatchContextmenu().defaultPrevented).toBe(true);

    dispatchMouse('mousedown', 100, 100, {}, link);
    dispatchMouse('mouseup', 100, 100);
    expect(dispatchContextmenu().defaultPrevented).toBe(false);
  });

  it.each([
    {platform: 'Linux', userAgent: LINUX_UA},
    {platform: 'macOS', userAgent: MAC_UA},
  ])('should execute gesture after early contextmenu on $platform', async ({
    platform,
    userAgent,
  }) => {
    const forwardSpy = jest.spyOn(window.history, 'forward').mockImplementation();
    await setupHandler({userAgent, userAgentDataPlatform: platform});
    const link = document.getElementById('testLink')!;

    dispatchMouse('mousedown', 100, 100, {}, link);
    expect(dispatchContextmenu().defaultPrevented).toBe(true);
    dispatchMouse('mousemove', 200, 100);
    dispatchMouse('mouseup', 200, 100);
    expect(forwardSpy).toHaveBeenCalledTimes(1);
  });

  it.each([
    {platform: 'Linux', userAgent: LINUX_UA},
    {platform: 'macOS', userAgent: MAC_UA},
  ])('should allow double right-click contextmenu on $platform', async ({
    platform,
    userAgent,
  }) => {
    await setupHandler({userAgent, userAgentDataPlatform: platform});
    const link = document.getElementById('testLink')!;

    dispatchMouse('mousedown', 100, 100, {}, link);
    expect(dispatchContextmenu().defaultPrevented).toBe(true);
    dispatchMouse('mouseup', 100, 100);

    dispatchMouse('mousedown', 100, 100, {}, link);
    expect(dispatchContextmenu().defaultPrevented).toBe(false);
    dispatchMouse('mouseup', 100, 100);
  });
});

describe('content_handler - disabled domains and gesture distance', () => {
  afterEach(cleanupHandler);

  it('should skip gesture handling and contextmenu suppression on disabled domains', async () => {
    const forwardSpy = jest.spyOn(window.history, 'forward').mockImplementation();
    const {sendMessage} = await setupHandler({
      options: {disabled_domains: ['localhost'], enabled: true},
    });
    sendMessage.mockClear();
    const link = document.getElementById('testLink')!;

    dispatchMouse('mousedown', 100, 100, {}, link);
    dispatchMouse('mousemove', 200, 100);
    dispatchMouse('mouseup', 200, 100);
    const ctx = dispatchContextmenu();

    expect(getOverlayElement('gestureTrailCanvas')).toBeNull();
    expect(forwardSpy).not.toHaveBeenCalled();
    expect(sendMessage).not.toHaveBeenCalled();
    expect(ctx.defaultPrevented).toBe(false);
  });

  it('should apply configured gesture_distance threshold during mousemove', async () => {
    const forwardSpy = jest.spyOn(window.history, 'forward').mockImplementation();
    await setupHandler({options: {gesture_distance: 50}});
    const link = document.getElementById('testLink')!;

    dispatchMouse('mousedown', 100, 100, {}, link);
    dispatchMouse('mousemove', 120, 100);
    dispatchMouse('mouseup', 120, 100);
    expect(forwardSpy).not.toHaveBeenCalled();

    dispatchMouse('mousedown', 100, 100, {}, link);
    dispatchMouse('mousemove', 160, 100);
    dispatchMouse('mouseup', 160, 100);
    expect(forwardSpy).toHaveBeenCalledTimes(1);
  });
});

describe('content_handler - chrome.storage.onChanged sync', () => {
  afterEach(cleanupHandler);

  it('applies local options changes immediately and ignores unrelated updates', async () => {
    const {emitStorageChange, removeStorageListener} = await setupHandler();
    const storageGet = chrome.storage.local.get as jest.Mock;
    storageGet.mockClear();
    const link = document.getElementById('testLink')!;

    emitStorageChange({options: {newValue: JSON.stringify({enabled: false})}}, 'sync');
    emitStorageChange({otherKey: {newValue: 'ignored'}}, 'local');
    dispatchMouse('mousedown', 100, 100, {}, link);
    dispatchMouse('mousemove', 200, 100);
    expect(getOverlayElement('gestureTrailCanvas')).not.toBeNull();
    expect(storageGet).not.toHaveBeenCalled();
    dispatchMouse('mouseup', 200, 100);

    emitStorageChange({
      options: {newValue: JSON.stringify({disabled_domains: ['localhost'], enabled: true})},
    });
    dispatchMouse('mousedown', 100, 100, {}, link);
    dispatchMouse('mousemove', 200, 100);
    expect(getOverlayElement('gestureTrailCanvas')).toBeNull();
    dispatchMouse('mouseup', 200, 100);

    emitStorageChange({options: {newValue: undefined}});
    dispatchMouse('mousedown', 100, 100, {}, link);
    dispatchMouse('mousemove', 200, 100);
    expect(getOverlayElement('gestureTrailCanvas')).not.toBeNull();
    dispatchMouse('mouseup', 200, 100);

    activeHandler?.dispose();
    activeHandler = null;
    expect(removeStorageListener).toHaveBeenCalledTimes(1);
  });
});

describe('content_handler - runtime overhead optimizations', () => {
  afterEach(cleanupHandler);

  it('sends nextMenuSkipOff only when nextMenuSkip is true', async () => {
    const {sendMessage} = await setupHandler({userAgent: WINDOWS_UA});
    sendMessage.mockClear();

    dispatchContextmenu();
    expect(sendMessage).not.toHaveBeenCalledWith(
      {msg: 'nextMenuSkipOff'},
      expect.any(Function),
    );

    const link = document.getElementById('testLink')!;
    dispatchMouse('mousedown', 100, 100, {}, link);
    dispatchMouse('mousemove', 200, 100);
    dispatchMouse('mouseup', 200, 100);
    sendMessage.mockClear();

    expect(dispatchContextmenu().defaultPrevented).toBe(true);
    expect(sendMessage).toHaveBeenCalledWith(
      {msg: 'nextMenuSkipOff'},
      expect.any(Function),
    );
  });
});

describe('content_handler - drag tracking optimizations', () => {
  afterEach(cleanupHandler);

  it('resets tracking on buttons=0, ignores untrusted moves, and refreshes scroll', async () => {
    await setupHandler({userAgent: WINDOWS_UA});
    const link = document.getElementById('testLink')!;

    dispatchKey('keydown', 'a', true, false);
    dispatchKey('keyup', 'a', true, false);

    dispatchMouse('mousedown', 100, 100, {}, link);
    dispatchMouse('mousemove', 200, 100);
    const firstSvg = getOverlayElement('gestureCommandDiv')?.querySelector('svg');
    dispatchMouse('mousemove', 260, 100);
    expect(getOverlayElement('gestureCommandDiv')?.querySelector('svg')).toBe(firstSvg);

    document.dispatchEvent(new MouseEvent('mousemove', {bubbles: true, buttons: 2}));
    document.dispatchEvent(new MouseEvent('mouseup', {bubbles: true, button: 2}));
    expect(getOverlayElement('gestureTrailCanvas')).not.toBeNull();

    Object.defineProperty(document.documentElement, 'scrollTop', {
      configurable: true,
      value: 50,
    });
    window.dispatchEvent(new Event('scroll'));
    dispatchMouse('mousemove', 260, 260);
    expect(getOverlayElement('gestureTrailCanvas')).not.toBeNull();

    dispatchMouse('mousemove', 260, 280, {buttons: 0});
    expect(getOverlayElement('gestureTrailCanvas')).toBeNull();

    dispatchMouse('mousedown', 100, 100, {}, link);
    dispatchMouse('mousedown', 150, 100, {}, link);
    dispatchMouse('mousemove', 200, 100);
    dispatchMouse('mousedown', 200, 100, {}, link);
    dispatchMouse('mouseup', 200, 100);
    expect(getOverlayElement('gestureTrailCanvas')).toBeNull();
    Object.defineProperty(document.documentElement, 'scrollTop', {
      configurable: true,
      value: 0,
    });
  });
});

describe('content_handler - dispose before async option load', () => {
  afterEach(cleanupHandler);

  it('does not attach listeners if disposed before async option load completes', async () => {
    let resolveLoad: ((val: {options: string}) => void) | undefined;
    activeHandler?.dispose();
    activeHandler = null;
    mockTime += 2000;
    jest.spyOn(Date, 'now').mockReturnValue(mockTime);
    setUserAgent(WINDOWS_UA);
    setUserAgentDataPlatform(undefined);
    document.body.innerHTML = '<div><a id="testLink" href="https://example.com">x</a></div>';
    mockCanvasAndChrome({deferOptionLoad: true});
    (chrome.storage.local.get as jest.Mock).mockImplementation(
      (_key: string, cb: (val: {options: string}) => void) => {
        resolveLoad = cb;
      },
    );

    activeHandler = initContentHandler();
    activeHandler.dispose();
    activeHandler = null;
    resolveLoad?.({options: JSON.stringify({enabled: true, trail_on: true})});
    await flushAsync();

    const link = document.getElementById('testLink')!;
    dispatchMouse('mousedown', 100, 100, {}, link);
    dispatchMouse('mousemove', 200, 100);
    expect(getOverlayElement('gestureTrailCanvas')).toBeNull();
  });

  it('skips reload listener sync when disposed before focus load resolves', async () => {
    await setupHandler({userAgent: WINDOWS_UA});
    let resolveLoad: ((val: {options: string}) => void) | undefined;
    mockTime += 2000;
    jest.spyOn(Date, 'now').mockReturnValue(mockTime);
    (chrome.storage.local.get as jest.Mock).mockImplementation(
      (_key: string, cb: (val: {options: string}) => void) => {
        resolveLoad = cb;
      },
    );

    window.dispatchEvent(markTrusted(new FocusEvent('focus', {bubbles: true})));
    activeHandler?.dispose();
    activeHandler = null;
    resolveLoad?.({options: JSON.stringify({enabled: true, trail_on: true})});
    await flushAsync();

    expect(dispatchContextmenu().defaultPrevented).toBe(false);
  });
});

describe('content_handler - idle DOM and nextMenuSkip IPC elimination', () => {
  afterEach(cleanupHandler);

  it.each([
    {platform: 'Linux', userAgent: LINUX_UA},
    {platform: 'macOS', userAgent: MAC_UA},
  ])('never sends nextMenuSkip messages on $platform', async ({platform, userAgent}) => {
    const {sendMessage} = await setupHandler({userAgent, userAgentDataPlatform: platform});
    const link = document.getElementById('testLink')!;

    expect(sendMessage).not.toHaveBeenCalled();
    dispatchMouse('mousedown', 100, 100, {}, link);
    dispatchContextmenu();
    dispatchMouse('mousemove', 200, 100);
    dispatchMouse('mouseup', 200, 100);
    expect(sendMessage).not.toHaveBeenCalled();
  });

  it('skips nextMenuSkipGet when disabled or excluded and creates no idle DOM nodes', async () => {
    const createElementSpy = jest.spyOn(document, 'createElement');
    const disabled = await setupHandler({
      options: {enabled: false},
      userAgent: WINDOWS_UA,
    });
    expect(disabled.sendMessage).not.toHaveBeenCalled();
    expect(createElementSpy).not.toHaveBeenCalled();

    const excluded = await setupHandler({
      options: {disabled_domains: ['localhost'], enabled: true},
      userAgent: WINDOWS_UA,
    });
    expect(excluded.sendMessage).not.toHaveBeenCalled();
    expect(createElementSpy).not.toHaveBeenCalled();

    await setupHandler({userAgent: WINDOWS_UA});
    window.dispatchEvent(markTrusted(new FocusEvent('focus', {bubbles: true})));
    dispatchMouse('mousedown', 100, 100);
    dispatchMouse('mouseup', 100, 100);
    dispatchContextmenu();
    await flushAsync();
    expect(createElementSpy).not.toHaveBeenCalled();
  });
});
