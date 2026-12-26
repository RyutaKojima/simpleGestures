import {backgroundActions, isSafeUrl} from './backgroundActions';

const setupMocks = () => {
  globalThis.chrome = {
    runtime: {
      getURL: jest.fn((path: string) => `chrome-extension://id/${path}`),
      openOptionsPage: jest.fn().mockResolvedValue(undefined),
    },
    sessions: {
      restore: jest.fn(),
    },
    tabs: {
      create: jest.fn(),
      duplicate: jest.fn(),
      query: jest.fn(
        (_queryInfo, callback: (tabs: chrome.tabs.Tab[]) => void) =>
          callback([{active: true, id: 1, index: 0, pinned: false} as chrome.tabs.Tab]),
      ),
      reload: jest.fn(),
      remove: jest.fn(),
      update: jest.fn(),
    },
    windows: {
      getCurrent: jest.fn((callback: (w: chrome.windows.Window) => void) =>
        callback({alwaysOnTop: false, focused: true, id: 1, incognito: false}),
      ),
      update: jest.fn(),
    },
  } as unknown as typeof chrome;
};

describe('backgroundActions', () => {
  beforeEach(setupMocks);
  afterEach(() => jest.restoreAllMocks());

  it('should return true for valid registered background actions', () => {
    expect(backgroundActions('close_tab')).toBe(true);
    expect(backgroundActions('last_active_tab')).toBe(true);
    expect(backgroundActions('new_tab')).toBe(true);
    expect(backgroundActions('reload')).toBe(true);
    expect(backgroundActions('reload_without_cache')).toBe(true);
    expect(backgroundActions('open_option')).toBe(true);
  });

  it('should return false for unknown or invalid action names', () => {
    expect(backgroundActions('invalid_action')).toBe(false);
    expect(backgroundActions('toString')).toBe(false);
    expect(backgroundActions(123 as unknown as string)).toBe(false);
    expect(backgroundActions(null as unknown as string)).toBe(false);
  });

  it('should catch and log rejected async background actions', async () => {
    const error = new Error('action failed');
    const errorSpy = jest.spyOn(console, 'error').mockImplementation();
    (chrome.runtime.openOptionsPage as jest.Mock).mockRejectedValueOnce(error);

    expect(backgroundActions('open_option')).toBe(true);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(errorSpy).toHaveBeenCalledWith(error);
  });
});

describe('URL Validation and Sanitization', () => {
  beforeEach(setupMocks);

  it('should correctly validate safe URLs with isSafeUrl', () => {
    expect(isSafeUrl('https://example.com')).toBe(true);
    expect(isSafeUrl('http://example.com/path')).toBe(true);
    expect(isSafeUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeUrl('file:///etc/passwd')).toBe(false);
    expect(isSafeUrl('data:text/html,test')).toBe(false);
    expect(isSafeUrl('chrome://extensions')).toBe(false);
    expect(isSafeUrl(null)).toBe(false);
    expect(isSafeUrl('')).toBe(false);
    expect(isSafeUrl(123 as unknown as string)).toBe(false);
  });

  it('should sanitize unsafe href parameters when calling backgroundActions', async () => {
    backgroundActions('new_tab', 'javascript:alert(1)');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(chrome.tabs.create).toHaveBeenCalledWith(
      expect.objectContaining({active: true, url: undefined}),
    );

    (chrome.tabs.create as jest.Mock).mockClear();
    backgroundActions('new_tab', 'https://example.com');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(chrome.tabs.create).toHaveBeenCalledWith(
      expect.objectContaining({active: true, url: 'https://example.com'}),
    );
  });
});
