import actionBrowserRestart from './browser_restart';
import actionCloseActiveTab from './close_active_tab';
import actionCloseActiveTabWithoutPinned from './close_active_tab_without_pinned';
import actionCloseAllBackgroundTab from './close_all_background_tab';
import actionCloseAllTab from './close_all_tab';
import actionCloseLeftTab from './close_left_tab';
import actionCloseLeftTabWithoutPinned from './close_left_tab_without_pinned';
import actionCloseRightTab from './close_right_tab';
import actionCloseRightTabWithoutPinned from './close_right_tab_without_pinned';
import actionLastActiveTab from './last_active_tab';
import actionNextTab from './next_tab';
import actionDuplicateTab from './open_duplicate_tab';
import actionOpenExtensionPage from './open_extension_page';
import actionOpenNewTab from './open_new_tab';
import actionOpenNewTabBackground from './open_new_tab_background';
import actionOpenOptionPage from './open_option_page';
import actionPrevTab from './prev_tab';
import actionReload from './reload';
import actionReloadAll from './reload_all';
import actionReloadWithoutCache from './reload_without_cache';
import actionRestoreLastTab from './restore_last_tab';
import actionTogglePinTab from './toggle_pin_tab';
import actionWindowMaximize from './window_maximize';
import actionWindowMinimize from './window_minimize';
import actionWindowNormalize from './window_normalize';

const setupChromeMocks = (): void => {
  globalThis.chrome = {
    runtime: {
      getURL: jest.fn((path) => `chrome-extension://id/${path}`),
      openOptionsPage: jest.fn().mockResolvedValue(undefined),
    },
    sessions: {
      getRecentlyClosed: jest.fn(
        (options, callback) => callback([{ tab: { id: 10 } }]),
      ),
      restore: jest.fn(),
    },
    tabs: {
      create: jest.fn().mockResolvedValue({ id: 100 }),
      duplicate: jest.fn(),
      query: jest.fn((queryInfo, callback) =>
        callback([{ active: true, id: 1, index: 0, pinned: false }]),
      ),
      reload: jest.fn(),
      remove: jest.fn(),
      update: jest.fn(),
    },
    windows: {
      getCurrent: jest.fn().mockResolvedValue({ id: 1 }),
      update: jest.fn().mockResolvedValue({ id: 1 }),
    },
  } as unknown as typeof chrome;
};

describe('Tab Close Active Actions', () => {
  beforeEach(setupChromeMocks);

  it('close_active_tab', async () => {
    (chrome.tabs.query as jest.Mock).mockImplementation(
      (q, cb) => cb([{ active: true, id: 1 }]),
    );
    await actionCloseActiveTab();
    expect(chrome.tabs.remove).toHaveBeenCalledWith(1);
  });

  it('close_active_tab_without_pinned', async () => {
    (chrome.tabs.query as jest.Mock).mockImplementation(
      (q, cb) => cb([{ active: true, id: 1, pinned: true }]),
    );
    await actionCloseActiveTabWithoutPinned();
    expect(chrome.tabs.remove).not.toHaveBeenCalled();

    (chrome.tabs.query as jest.Mock).mockImplementation(
      (q, cb) => cb([{ active: true, id: 2, pinned: false }]),
    );
    await actionCloseActiveTabWithoutPinned();
    expect(chrome.tabs.remove).toHaveBeenCalledWith(2);
  });

  it('close_all_background_tab and close_all_tab', async () => {
    const tabs = [
      { active: false, id: 1 },
      { active: true, id: 2 },
    ];
    (chrome.tabs.query as jest.Mock).mockImplementation((q, cb) => cb(tabs));

    await actionCloseAllBackgroundTab();
    expect(chrome.tabs.remove).toHaveBeenCalledWith([1]);

    await actionCloseAllTab();
    expect(chrome.tabs.remove).toHaveBeenCalledWith([1, 2]);
  });
});

describe('Tab Close Directional Actions', () => {
  beforeEach(setupChromeMocks);

  it('close_left_tab and close_left_tab_without_pinned', async () => {
    const tabs = [
      { active: false, id: 1, index: 0, pinned: true },
      { active: false, id: 2, index: 1, pinned: false },
      { active: true, id: 3, index: 2, pinned: false },
    ];
    (chrome.tabs.query as jest.Mock).mockImplementation((q, cb) => cb(tabs));

    await actionCloseLeftTab();
    expect(chrome.tabs.remove).toHaveBeenCalledWith([1, 2]);

    (chrome.tabs.remove as jest.Mock).mockClear();
    await actionCloseLeftTabWithoutPinned();
    expect(chrome.tabs.remove).toHaveBeenCalledWith([2]);
  });

  it('close_right_tab and close_right_tab_without_pinned', async () => {
    const tabs = [
      { active: true, id: 1, index: 0, pinned: false },
      { active: false, id: 2, index: 1, pinned: false },
      { active: false, id: 3, index: 2, pinned: true },
    ];
    (chrome.tabs.query as jest.Mock).mockImplementation((q, cb) => cb(tabs));

    await actionCloseRightTab();
    expect(chrome.tabs.remove).toHaveBeenCalledWith([2, 3]);

    (chrome.tabs.remove as jest.Mock).mockClear();
    await actionCloseRightTabWithoutPinned();
    expect(chrome.tabs.remove).toHaveBeenCalledWith([2]);
  });
});

describe('Tab Navigation and Creation Actions', () => {
  beforeEach(setupChromeMocks);

  it('next_tab and prev_tab', async () => {
    const tabs = [
      { active: true, id: 1, index: 0 },
      { active: false, id: 2, index: 1 },
    ];
    (chrome.tabs.query as jest.Mock).mockImplementation((q, cb) => cb(tabs));

    await actionNextTab();
    expect(chrome.tabs.update).toHaveBeenCalledWith(2, { active: true });

    await actionPrevTab();
    expect(chrome.tabs.update).toHaveBeenCalledWith(2, { active: true });
  });

  it('open_duplicate_tab and page actions', async () => {
    (chrome.tabs.query as jest.Mock).mockImplementation(
      (q, cb) => cb([{ active: true, id: 10, index: 0 }]),
    );

    await actionDuplicateTab();
    expect(chrome.tabs.duplicate).toHaveBeenCalledWith(10);

    await actionOpenExtensionPage();
    expect(chrome.tabs.create).toHaveBeenCalledWith(
      expect.objectContaining({ url: 'chrome://extensions/' }),
    );

    await actionOpenOptionPage();
    expect(chrome.runtime.openOptionsPage).toHaveBeenCalled();
  });

  it('open_new_tab and open_new_tab_background', async () => {
    (chrome.tabs.query as jest.Mock).mockImplementation(
      (q, cb) => cb([{ active: true, id: 1, index: 0 }]),
    );

    await actionOpenNewTab({ href: 'https://example.com' });
    expect(chrome.tabs.create).toHaveBeenCalledWith(
      expect.objectContaining({ active: true, url: 'https://example.com' }),
    );

    await actionOpenNewTabBackground({ href: 'https://example.com' });
    expect(chrome.tabs.create).toHaveBeenCalledWith(
      expect.objectContaining({ active: false, url: 'https://example.com' }),
    );

    (chrome.tabs.create as jest.Mock).mockClear();
    await actionOpenNewTab({ href: 'javascript:alert(1)' });
    expect(chrome.tabs.create).toHaveBeenCalledWith(
      expect.objectContaining({ active: true, url: undefined }),
    );
  });
});

describe('Reload, Session, and Window Actions', () => {
  beforeEach(setupChromeMocks);

  it('reload actions', async () => {
    const tabs = [{ active: true, id: 1 }, { active: false, id: 2 }];
    (chrome.tabs.query as jest.Mock).mockImplementation((q, cb) => cb(tabs));

    await actionReload();
    expect(chrome.tabs.reload).toHaveBeenCalledWith(1, { bypassCache: false });

    await actionReloadAll();
    expect(chrome.tabs.reload).toHaveBeenCalledWith(1, { bypassCache: false });

    await actionReloadWithoutCache();
    expect(chrome.tabs.reload).toHaveBeenCalledWith(1, { bypassCache: true });
  });

  it('session, pin, and restart actions', async () => {
    (chrome.tabs.query as jest.Mock).mockImplementation(
      (q, cb) => cb([{ active: true, id: 1, pinned: false }]),
    );

    await actionRestoreLastTab();
    expect(chrome.sessions.restore).toHaveBeenCalled();

    await actionTogglePinTab();
    expect(chrome.tabs.update).toHaveBeenCalledWith(1, { pinned: true });

    await actionBrowserRestart();
    expect(chrome.tabs.create).toHaveBeenCalledWith(
      expect.objectContaining({ url: 'chrome://restart' }),
    );
  });

  it('window resize actions and missing window id guard', async () => {
    await actionWindowMaximize();
    expect(chrome.windows.update).toHaveBeenCalledWith(1, { state: 'maximized' });

    await actionWindowMinimize();
    expect(chrome.windows.update).toHaveBeenCalledWith(1, { state: 'minimized' });

    await actionWindowNormalize();
    expect(chrome.windows.update).toHaveBeenCalledWith(1, { state: 'normal' });

    (chrome.windows.update as jest.Mock).mockClear();
    (chrome.windows.getCurrent as jest.Mock).mockResolvedValueOnce({});
    await actionWindowMaximize();
    expect(chrome.windows.update).not.toHaveBeenCalled();
  });
});

describe('Missing active tab guards', () => {
  beforeEach(setupChromeMocks);

  it('should safely return without tab operations when no active tab exists', async () => {
    (chrome.tabs.query as jest.Mock).mockImplementation((_q, cb) => cb([]));

    await actionCloseActiveTab();
    await actionCloseActiveTabWithoutPinned();
    await actionCloseLeftTab();
    await actionCloseLeftTabWithoutPinned();
    await actionCloseRightTab();
    await actionCloseRightTabWithoutPinned();
    await actionLastActiveTab();
    await actionNextTab();
    await actionPrevTab();
    await actionReload();
    await actionReloadWithoutCache();
    await actionTogglePinTab();

    expect(chrome.tabs.remove).not.toHaveBeenCalled();
    expect(chrome.tabs.reload).not.toHaveBeenCalled();
    expect(chrome.tabs.update).not.toHaveBeenCalled();
  });
});

describe('Navigation wraparound and fallback edge cases', () => {
  beforeEach(setupChromeMocks);

  it('should wrap next_tab to first tab and move prev_tab backward', async () => {
    const tabs = [
      { active: false, id: 1, index: 0 },
      { active: true, id: 2, index: 1 },
    ];
    (chrome.tabs.query as jest.Mock).mockImplementation((_q, cb) => cb(tabs));

    await actionNextTab();
    expect(chrome.tabs.update).toHaveBeenCalledWith(1, { active: true });

    (chrome.tabs.update as jest.Mock).mockClear();
    await actionPrevTab();
    expect(chrome.tabs.update).toHaveBeenCalledWith(1, { active: true });
  });

  it('should fallback to undefined url in open_new_tab_background for missing/unsafe href',
    async () => {
      await actionOpenNewTabBackground({} as never);
      await actionOpenNewTabBackground(undefined as never);
      await actionOpenNewTabBackground({ href: 'javascript:alert(1)' });

      expect(chrome.tabs.create).toHaveBeenCalledTimes(3);
      for (const call of (chrome.tabs.create as jest.Mock).mock.calls) {
        expect(call[0]).toEqual(expect.objectContaining({ active: false, url: undefined }));
      }
    },
  );

  it('should not call sessions.restore when recently closed sessions are empty', async () => {
    (chrome.sessions.getRecentlyClosed as jest.Mock).mockImplementation((_opts, cb) => cb([]));

    await actionRestoreLastTab();
    expect(chrome.sessions.restore).not.toHaveBeenCalled();
  });
});

describe('last_active_tab action', () => {
  beforeEach(setupChromeMocks);

  it('should activate the non-active tab with the latest lastAccessed timestamp', async () => {
    const tabs = [
      { active: false, id: 1, index: 0, lastAccessed: 1000 },
      { active: true, id: 2, index: 1, lastAccessed: 5000 },
      { active: false, id: 3, index: 2, lastAccessed: 3000 },
      { active: false, id: 4, index: 3, lastAccessed: 2000 },
    ];
    (chrome.tabs.query as jest.Mock).mockImplementation((_q, cb) => cb(tabs));

    await actionLastActiveTab();
    expect(chrome.tabs.update).toHaveBeenCalledWith(3, { active: true });
  });

  it('should ignore tabs with undefined lastAccessed', async () => {
    const tabs = [
      { active: false, id: 1, index: 0, lastAccessed: undefined },
      { active: false, id: 2, index: 1, lastAccessed: 1500 },
      { active: true, id: 3, index: 2, lastAccessed: 4000 },
    ];
    (chrome.tabs.query as jest.Mock).mockImplementation((_q, cb) => cb(tabs));

    await actionLastActiveTab();
    expect(chrome.tabs.update).toHaveBeenCalledWith(2, { active: true });
  });

  it('should not activate any tab when only one tab exists or none have lastAccessed', async () => {
    (chrome.tabs.query as jest.Mock).mockImplementation(
      (_q, cb) => cb([{ active: true, id: 1, index: 0, lastAccessed: 1000 }]),
    );
    await actionLastActiveTab();
    expect(chrome.tabs.update).not.toHaveBeenCalled();

    (chrome.tabs.query as jest.Mock).mockImplementation((_q, cb) =>
      cb([
        { active: true, id: 1, index: 0, lastAccessed: 1000 },
        { active: false, id: 2, index: 1 },
      ]),
    );
    await actionLastActiveTab();
    expect(chrome.tabs.update).not.toHaveBeenCalled();
  });
});

