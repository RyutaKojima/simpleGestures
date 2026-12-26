import fs from 'fs';
import path from 'path';

const optionsHtmlPath = path.resolve(__dirname, 'options_page.html');
const optionsHtml = fs.readFileSync(optionsHtmlPath, 'utf-8');

const createTrustedEvent = (type: string, options: EventInit = {}): Event => {
  const event = new Event(type, options);
  const symbols = Object.getOwnPropertySymbols(event);
  if (symbols.length > 0) {
    const impl = (event as unknown as Record<symbol, unknown>)[symbols[0]];
    if (impl) {
      Object.defineProperty(impl, 'isTrusted', {
        get() {
          return true;
        },
        set() {},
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

describe('options_page.html', () => {
  it('should not reference jQuery script', () => {
    expect(optionsHtml).not.toMatch(/<script[^>]+jquery[^>]*>/i);
  });

  it('should not reference Bulma CDN or Flaticon stylesheet', () => {
    expect(optionsHtml).not.toMatch(/cdnjs\.cloudflare\.com|bulma/i);
    expect(optionsHtml).not.toMatch(/flaticon\.css/i);
  });

  it('should not contain inline event handler or style attributes', () => {
    const htmlWithoutComments = optionsHtml.replace(/<!--[\s\S]*?-->/g, '');
    expect(htmlWithoutComments).not.toMatch(/\son[a-z]+\s*=/i);
    expect(htmlWithoutComments).not.toMatch(/\sstyle\s*=/i);
  });

  it('should not nest anchor elements inside button elements', () => {
    const htmlWithoutComments = optionsHtml.replace(/<!--[\s\S]*?-->/g, '');
    expect(htmlWithoutComments).not.toMatch(/<button\b[^>]*>[\s\S]*?<a\b[\s\S]*?<\/button>/i);
  });
});

describe('manifest.json', () => {
  const manifestPath = path.resolve(__dirname, '../manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));

  it('should enforce strict style-src without external CDN or unsafe-inline', () => {
    const csp: string = manifest.content_security_policy.extension_pages;
    expect(csp).not.toMatch(/cdnjs\.cloudflare\.com/i);
    expect(csp).not.toMatch(/'unsafe-inline'/i);
    expect(csp).toContain("style-src 'self'");
  });

  it('should not inject Flaticon CSS or expose web_accessible_resources', () => {
    expect(manifest.content_scripts[0].css).toBeUndefined();
    expect(manifest.web_accessible_resources).toBeUndefined();
  });
});

describe('options_page.js without jQuery', () => {
  let mockLocalGet: jest.Mock;
  let mockLocalSet: jest.Mock;
  let mockContext: Partial<CanvasRenderingContext2D>;
  let storedData: Record<string, unknown>;

  const getSavedOptions = (): Record<string, unknown> => {
    const raw = storedData.options;
    return typeof raw === 'string' ? JSON.parse(raw) : {};
  };

  beforeEach(async () => {
    jest.resetModules();

    // jQuery が存在しないことを保証する
    expect((globalThis as Record<string, unknown>).$).toBeUndefined();
    expect((globalThis as Record<string, unknown>).jQuery).toBeUndefined();

    storedData = {};
    mockLocalGet = jest.fn((_keys, callback) => callback({ ...storedData }));
    mockLocalSet = jest.fn((items, callback) => {
      storedData = { ...storedData, ...items };
      if (callback) {
        callback();
      }
    });

    (globalThis as Record<string, unknown>).chrome = {
      storage: {
        local: {
          clear: jest.fn((callback) => {
            storedData = {};
            if (callback) {
              callback();
            }
          }),
          get: mockLocalGet,
          set: mockLocalSet,
        },
        sync: {
          clear: jest.fn((callback) => {
            storedData = {};
            if (callback) {
              callback();
            }
          }),
          get: mockLocalGet,
          set: mockLocalSet,
        },
      },
    };

    mockContext = {
      beginPath: jest.fn(),
      clearRect: jest.fn(),
      fillRect: jest.fn(),
      fillStyle: '',
      fillText: jest.fn(),
      font: '',
      globalAlpha: 1,
      lineTo: jest.fn(),
      lineWidth: 0,
      moveTo: jest.fn(),
      stroke: jest.fn(),
      strokeStyle: '',
      textBaseline: 'alphabetic',
    };

    jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      mockContext as CanvasRenderingContext2D,
    );

    const parsed = new DOMParser().parseFromString(optionsHtml, 'text/html');
    document.body.innerHTML = parsed.body.innerHTML;

    jest.isolateModules(() => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      require('./options_page.js');
    });

    await flushPromises();
  });

  afterEach(() => {
    jest.restoreAllMocks();
    document.body.innerHTML = '';
    delete (globalThis as Record<string, unknown>).chrome;
  });

  it('should initialize DOM with default option values', () => {
    const enabled = document.getElementById('enabled') as HTMLInputElement;
    const commandTextOn = document.getElementById('command_text_on') as HTMLInputElement;
    const actionTextOn = document.getElementById('action_text_on') as HTMLInputElement;
    const trailOn = document.getElementById('trail_on') as HTMLInputElement;
    const colorCode = document.getElementById('color_code') as HTMLInputElement;
    const lineWidth = document.getElementById('line_width') as HTMLInputElement;
    const langJapanese = document.getElementById('languageJapanese') as HTMLInputElement;
    const gestureNewTab = document.getElementById('gesture_new_tab') as HTMLInputElement;

    expect(enabled.checked).toBe(true);
    expect(commandTextOn.checked).toBe(true);
    expect(actionTextOn.checked).toBe(true);
    expect(trailOn.checked).toBe(true);
    expect(colorCode.value).toBe('#ff0000');
    expect(lineWidth.value).toBe('3');
    expect(langJapanese.checked).toBe(true);
    expect(gestureNewTab.style.display).toBe('none');
    const viewSpan = gestureNewTab.parentElement?.querySelector('.views-gesture');
    expect(viewSpan?.querySelectorAll('svg')).toHaveLength(1);
    expect(viewSpan?.getAttribute('aria-label')).toBe('↓');

    // デフォルトでタブ2（ジェスチャ設定）がアクティブ
    const tab2Li = document.getElementById('tab_btn2')?.closest('li');
    expect(tab2Li?.classList.contains('is-active')).toBe(true);
    expect((document.getElementById('content_general') as HTMLElement).style.display).toBe('none');
    expect((document.getElementById('content-gesture') as HTMLElement).style.display).toBe('');
  });

  it('should switch tabs on trusted click and ignore untrusted click', () => {
    const tab1 = document.getElementById('tab_btn1') as HTMLAnchorElement;
    const tab1Li = tab1.closest('li') as HTMLLIElement;
    const tab2Li = document.getElementById('tab_btn2')?.closest('li') as HTMLLIElement;
    const contentGeneral = document.getElementById('content_general') as HTMLElement;
    const contentGesture = document.getElementById('content-gesture') as HTMLElement;

    // untrusted click は無視される
    tab1.dispatchEvent(new Event('click', { bubbles: true }));
    expect(tab2Li.classList.contains('is-active')).toBe(true);
    expect(contentGeneral.style.display).toBe('none');

    // trusted click で切り替わる
    tab1.dispatchEvent(createTrustedEvent('click', { bubbles: true }));
    expect(tab1Li.classList.contains('is-active')).toBe(true);
    expect(tab2Li.classList.contains('is-active')).toBe(false);
    expect(contentGeneral.style.display).toBe('');
    expect(contentGesture.style.display).toBe('none');
  });

  it('should switch language display and save option', async () => {
    const langEnRadio = document.getElementById('languageEnglish') as HTMLInputElement;
    const langEnSpans = document.querySelectorAll<HTMLElement>('.class_English');
    const langJaSpans = document.querySelectorAll<HTMLElement>('.class_Japanese');

    expect(langEnSpans[0].style.display).toBe('none');
    expect(langJaSpans[0].style.display).toBe('');

    langEnRadio.checked = true;
    langEnRadio.dispatchEvent(createTrustedEvent('change', { bubbles: true }));
    await flushPromises();

    expect(langEnSpans[0].style.display).toBe('');
    expect(langJaSpans[0].style.display).toBe('none');
    expect(mockLocalSet).toHaveBeenCalled();
    expect(getSavedOptions().language).toBe('English');
  });

  it('should reset gesture on trusted reset button click and ignore untrusted click', async () => {
    const gestureInput = document.getElementById('gesture_new_tab') as HTMLInputElement;
    const resetButton = document.querySelector(
      '.reset_gesture[data-target="gesture_new_tab"]',
    ) as HTMLButtonElement;
    const viewSpan = gestureInput.parentElement?.querySelector('.views-gesture') as HTMLElement;

    const initialValue = gestureInput.value;
    expect(initialValue).not.toBe('');

    // untrusted click は無視される
    resetButton.dispatchEvent(new Event('click', { bubbles: true }));
    expect(gestureInput.value).toBe(initialValue);

    // trusted click で空になり保存される
    resetButton.dispatchEvent(createTrustedEvent('click', { bubbles: true }));
    await flushPromises();

    expect(gestureInput.value).toBe('');
    expect(viewSpan.textContent).toBe('\u00A0');
    expect(viewSpan.querySelectorAll('svg')).toHaveLength(0);
    expect(viewSpan.getAttribute('aria-label')).toBeNull();
    expect(mockLocalSet).toHaveBeenCalled();
    expect(getSavedOptions().gesture_new_tab).toBe('');
  });
});
