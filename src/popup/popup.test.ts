import fs from 'fs';
import path from 'path';

import {initPopup, PopupController} from './popup_controller';

const popupHtmlPath = path.resolve(__dirname, 'popup.html');
const popupHtml = fs.readFileSync(popupHtmlPath, 'utf-8');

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

const flushPromises = async (): Promise<void> => {
  await Promise.resolve();
  await Promise.resolve();
  await new Promise((resolve) => setTimeout(resolve, 0));
};

interface PopupTestEnv {
  getSavedOptions: () => Record<string, unknown>;
  openOptionsPage: jest.Mock;
}

let activeController: PopupController | null = null;

const setupPopupEnv = async (config: {
  htmlBody?: string;
  initialOptions?: Record<string, unknown>;
  skipMount?: boolean;
  tabUrl?: string;
  withoutTabsApi?: boolean;
} = {}): Promise<PopupTestEnv> => {
  activeController?.dispose();
  activeController = null;
  let storedData: Record<string, unknown> =
    config.initialOptions ? {options: JSON.stringify(config.initialOptions)} : {};
  const openOptionsPage = jest.fn().mockResolvedValue(undefined);

  globalThis.chrome = {
    runtime: {openOptionsPage},
    storage: {
      local: {
        clear: jest.fn((cb?: () => void) => cb?.()),
        get: jest.fn((_k: string, cb: (r: Record<string, unknown>) => void) => cb({...storedData})),
        remove: jest.fn((_k: string, cb?: () => void) => cb?.()),
        set: jest.fn((items: Record<string, unknown>, cb?: () => void) => {
          storedData = {...storedData, ...items};
          cb?.();
        }),
      },
    },
    tabs: config.withoutTabsApi
      ? undefined
      : {
          query: jest.fn((_q, cb: (tabs: chrome.tabs.Tab[]) => void) =>
            cb(config.tabUrl === undefined ? [] : [{url: config.tabUrl} as chrome.tabs.Tab]),
          ),
        },
  } as unknown as typeof chrome;

  if (config.htmlBody !== undefined) {
    document.body.innerHTML = config.htmlBody;
  } else {
    const parsed = new DOMParser().parseFromString(popupHtml, 'text/html');
    document.body.innerHTML = parsed.body.innerHTML;
  }

  if (!config.skipMount) {
    activeController = await initPopup();
    await flushPromises();
  }

  return {
    getSavedOptions: () =>
      typeof storedData.options === 'string' ? JSON.parse(storedData.options) : {},
    openOptionsPage,
  };
};

const cleanupPopup = (): void => {
  activeController?.dispose();
  activeController = null;
  jest.restoreAllMocks();
  document.body.innerHTML = '';
};

describe('popup.html and entrypoint', () => {
  afterEach(cleanupPopup);

  it('should not contain inline handlers or inline styles', () => {
    expect(popupHtml).not.toMatch(/\son[a-z]+\s*=/i);
    expect(popupHtml).not.toMatch(/\sstyle\s*=/i);
  });

  it('should call initPopup on popup.ts import', async () => {
    jest.resetModules();
    const freshMod = await import('./popup_controller');
    const spy = jest.spyOn(freshMod, 'initPopup').mockResolvedValue({dispose: jest.fn()});
    await import('./popup');
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('should defer initialization until DOMContentLoaded when readyState is loading', async () => {
    await setupPopupEnv({
      initialOptions: {language: 'English'},
      skipMount: true,
      tabUrl: 'https://example.com',
    });
    const descriptor = Object.getOwnPropertyDescriptor(document, 'readyState');
    Object.defineProperty(document, 'readyState', {configurable: true, get: () => 'loading'});
    try {
      activeController = await initPopup();
      expect(document.getElementById('popup_current_host')?.textContent).toBe('');
      document.dispatchEvent(new Event('DOMContentLoaded'));
      expect(document.getElementById('popup_current_host')?.textContent).toBe('example.com');
    } finally {
      if (descriptor) {
        Object.defineProperty(document, 'readyState', descriptor);
      } else {
        delete (document as unknown as Record<string, unknown>).readyState;
      }
    }
  });
});

describe('popup state and language reflection', () => {
  afterEach(cleanupPopup);

  it('reflects English language, enabled toggle, and site toggle for http(s) tabs', async () => {
    const env = await setupPopupEnv({
      initialOptions: {
        disabled_domains: ['*.example.com'],
        enabled: true,
        language: 'English',
      },
      tabUrl: 'https://Sub.Example.com/page',
    });

    expect((document.querySelector('.class_English') as HTMLElement).style.display).toBe('');
    expect((document.querySelector('.class_Japanese') as HTMLElement).style.display).toBe('none');
    expect(document.getElementById('popup_site_section')?.classList.contains('is-hidden'))
      .toBe(false);
    expect(document.getElementById('popup_current_host')?.textContent).toBe('sub.example.com');

    const disableInput = document.getElementById('popup_disable_site') as HTMLInputElement;
    expect(disableInput.checked).toBe(true);

    disableInput.checked = false;
    disableInput.dispatchEvent(markTrusted(new Event('change')));
    await flushPromises();
    expect(env.getSavedOptions().disabled_domains).toEqual([]);

    disableInput.checked = true;
    disableInput.dispatchEvent(markTrusted(new Event('change')));
    await flushPromises();
    expect(env.getSavedOptions().disabled_domains).toEqual(['sub.example.com']);
  });
});

describe('popup global toggle and open settings', () => {
  afterEach(cleanupPopup);

  it('toggles enabled only for trusted events and opens options page', async () => {
    const env = await setupPopupEnv({
      initialOptions: {enabled: true, language: 'Japanese'},
      tabUrl: 'https://example.org',
    });

    const enabledInput = document.getElementById('popup_enabled') as HTMLInputElement;
    enabledInput.checked = false;
    enabledInput.dispatchEvent(new Event('change'));
    await flushPromises();
    expect(env.getSavedOptions().enabled).toBe(true);

    enabledInput.dispatchEvent(markTrusted(new Event('change')));
    await flushPromises();
    expect(env.getSavedOptions().enabled).toBe(false);

    document.getElementById('popup_open_options')?.dispatchEvent(markTrusted(new Event('click')));
    expect(env.openOptionsPage).toHaveBeenCalledTimes(1);
  });
});

describe('popup defensive guards', () => {
  afterEach(cleanupPopup);

  it('hides site section for non-http URLs and missing tabs API', async () => {
    await setupPopupEnv({tabUrl: 'chrome://extensions/'});
    expect(document.getElementById('popup_site_section')?.classList.contains('is-hidden'))
      .toBe(true);

    await setupPopupEnv({withoutTabsApi: true});
    expect(document.getElementById('popup_site_section')?.classList.contains('is-hidden'))
      .toBe(true);
  });

  it('safely handles empty DOM without throwing', async () => {
    await expect(
      setupPopupEnv({htmlBody: '', tabUrl: 'https://example.com'}),
    ).resolves.toBeDefined();
  });
});
