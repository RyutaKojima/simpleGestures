import fs from 'fs';
import path from 'path';

import {GESTURE_DEFINITIONS} from '../js/app/gestures';
import lang from '../js/app/lang';

const optionsHtmlPath = path.resolve(__dirname, 'options_page.html');
const optionsHtml = fs.readFileSync(optionsHtmlPath, 'utf-8');

const createTrustedEvent = (type: string, options: EventInit = {}): Event => {
  const event = new Event(type, options);
  return markTrusted(event);
};

const createTrustedMouseEvent = (type: string, init: MouseEventInit = {}): MouseEvent => {
  const event = new MouseEvent(type, init);
  return markTrusted(event);
};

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

interface OptionsPageTestEnv {
  getSavedOptions: () => Record<string, unknown>;
  mockClear: jest.Mock;
  mockLocalSet: jest.Mock;
}

const setupOptionsPage = async (
  initialOptions: Record<string, unknown> = {},
): Promise<OptionsPageTestEnv> => {
  jest.resetModules();
  expect((globalThis as Record<string, unknown>).$).toBeUndefined();
  expect((globalThis as Record<string, unknown>).jQuery).toBeUndefined();

  let storedData: Record<string, unknown> =
    Object.keys(initialOptions).length > 0
      ? {options: JSON.stringify(initialOptions)}
      : {};
  const mockLocalGet = jest.fn((_k: unknown, cb: (r: Record<string, unknown>) => void) =>
    cb({...storedData}));
  const mockLocalSet = jest.fn((items: Record<string, unknown>, cb?: () => void) => {
    storedData = {...storedData, ...items};
    cb?.();
  });
  const mockClear = jest.fn((cb?: () => void) => {
    storedData = {};
    cb?.();
  });

  (globalThis as Record<string, unknown>).chrome = {
    storage: {
      local: {clear: mockClear, get: mockLocalGet, set: mockLocalSet},
      sync: {clear: mockClear, get: mockLocalGet, set: mockLocalSet},
    },
  };

  const mockContext: Partial<CanvasRenderingContext2D> = {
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
  await import('./options_page');
  await flushPromises();

  return {
    getSavedOptions: () =>
      typeof storedData.options === 'string' ? JSON.parse(storedData.options) : {},
    mockClear,
    mockLocalSet,
  };
};

const cleanupOptionsPage = (): void => {
  jest.restoreAllMocks();
  document.body.innerHTML = '';
  delete (globalThis as Record<string, unknown>).chrome;
};

describe('options_page.html', () => {
  it('should not reference jQuery, Bulma CDN, or Flaticon stylesheet', () => {
    expect(optionsHtml).not.toMatch(/<script[^>]+jquery[^>]*>/i);
    expect(optionsHtml).not.toMatch(/cdnjs\.cloudflare\.com|bulma/i);
    expect(optionsHtml).not.toMatch(/flaticon\.css/i);
  });

  it('should not contain inline handlers, inline styles, or nested anchors in buttons', () => {
    const htmlWithoutComments = optionsHtml.replace(/<!--[\s\S]*?-->/g, '');
    expect(htmlWithoutComments).not.toMatch(/\son[a-z]+\s*=/i);
    expect(htmlWithoutComments).not.toMatch(/\sstyle\s*=/i);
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

describe('options_page initialization and tabs', () => {
  let env: OptionsPageTestEnv;

  beforeEach(async () => {
    env = await setupOptionsPage();
  });
  afterEach(cleanupOptionsPage);

  it('should dynamically render all 26 gesture rows in definition order', () => {
    const inputs = Array.from(document.querySelectorAll<HTMLInputElement>('input.input_gesture'));
    expect(inputs.map((el) => el.id)).toEqual(GESTURE_DEFINITIONS.map((def) => def.id));
  });

  it('should initialize DOM with default option values and SVG arrow preview', () => {
    const gestureNewTab = document.getElementById('gesture_new_tab') as HTMLInputElement;
    const viewSpan = gestureNewTab.parentElement?.querySelector('.views-gesture');
    expect((document.getElementById('enabled') as HTMLInputElement).checked).toBe(true);
    expect((document.getElementById('color_code') as HTMLInputElement).value).toBe('#ff0000');
    expect((document.getElementById('line_width') as HTMLInputElement).value).toBe('3');
    expect((document.getElementById('languageJapanese') as HTMLInputElement).checked).toBe(true);
    expect(gestureNewTab.style.display).toBe('none');
    expect(viewSpan?.querySelectorAll('svg')).toHaveLength(1);
    expect(viewSpan?.getAttribute('aria-label')).toBe('↓');
    expect(document.getElementById('tab_btn2')?.closest('li')?.classList.contains('is-active'))
      .toBe(true);
  });

  it('should switch tabs on trusted click and ignore untrusted click', () => {
    const tab1 = document.getElementById('tab_btn1') as HTMLAnchorElement;
    const contentGeneral = document.getElementById('content_general') as HTMLElement;
    const contentGesture = document.getElementById('content-gesture') as HTMLElement;

    tab1.dispatchEvent(new Event('click', {bubbles: true}));
    expect(contentGeneral.style.display).toBe('none');

    tab1.dispatchEvent(createTrustedEvent('click', {bubbles: true}));
    expect(tab1.closest('li')?.classList.contains('is-active')).toBe(true);
    expect(contentGeneral.style.display).toBe('');
    expect(contentGesture.style.display).toBe('none');
  });

  it('should keep env accessible for general option changes', () => {
    expect(env.mockLocalSet).not.toHaveBeenCalled();
  });
});

describe('options_page general option events', () => {
  let env: OptionsPageTestEnv;

  beforeEach(async () => {
    env = await setupOptionsPage();
  });
  afterEach(cleanupOptionsPage);

  it('should save text, color, and checkbox changes on trusted events', async () => {
    const colorInput = document.getElementById('color_code') as HTMLInputElement;
    colorInput.value = '#00ff00';
    colorInput.dispatchEvent(createTrustedEvent('change', {bubbles: true}));

    const lineWidth = document.getElementById('line_width') as HTMLInputElement;
    lineWidth.value = '6';
    lineWidth.dispatchEvent(createTrustedEvent('change', {bubbles: true}));

    const enabled = document.getElementById('enabled') as HTMLInputElement;
    enabled.checked = false;
    enabled.dispatchEvent(createTrustedEvent('change', {bubbles: true}));
    await flushPromises();

    expect(env.getSavedOptions()).toMatchObject({
      color_code: '#00ff00',
      enabled: false,
      line_width: 6,
    });
  });

  it('should switch language display and save option', async () => {
    const langEnRadio = document.getElementById('languageEnglish') as HTMLInputElement;
    const langEnSpans = document.querySelectorAll<HTMLElement>('.class_English');
    const langJaSpans = document.querySelectorAll<HTMLElement>('.class_Japanese');

    langEnRadio.checked = true;
    langEnRadio.dispatchEvent(createTrustedEvent('change', {bubbles: true}));
    await flushPromises();

    expect(langEnSpans[0].style.display).toBe('');
    expect(langJaSpans[0].style.display).toBe('none');
    expect(env.getSavedOptions().language).toBe('English');
  });
});

describe('options_page gesture canvas and reset', () => {
  let env: OptionsPageTestEnv;

  beforeEach(async () => {
    env = await setupOptionsPage();
  });
  afterEach(cleanupOptionsPage);

  it('should register gesture drawn on canvas and clean up on blur', async () => {
    const input = document.getElementById('gesture_pin_tab') as HTMLInputElement;
    const view = input.parentElement?.querySelector('.views-gesture') as HTMLElement;
    view.dispatchEvent(createTrustedEvent('click', {bubbles: true}));

    const canvas = document.getElementById('gestureOptionCanvas') as HTMLCanvasElement;
    expect(canvas).not.toBeNull();
    canvas.dispatchEvent(createTrustedMouseEvent('mousedown', {bubbles: true, buttons: 1}));
    const move = createTrustedMouseEvent('mousemove', {bubbles: true, buttons: 1});
    Object.defineProperty(move, 'pageX', {value: 100});
    Object.defineProperty(move, 'pageY', {value: 0});
    canvas.dispatchEvent(move);
    const moveDown = createTrustedMouseEvent('mousemove', {bubbles: true, buttons: 1});
    Object.defineProperty(moveDown, 'pageX', {value: 100});
    Object.defineProperty(moveDown, 'pageY', {value: 100});
    canvas.dispatchEvent(moveDown);
    canvas.dispatchEvent(createTrustedMouseEvent('mouseup', {bubbles: true}));
    await flushPromises();

    expect(input.value).toBe('RD');
    expect(env.getSavedOptions().gesture_pin_tab).toBe('RD');

    view.dispatchEvent(createTrustedEvent('click', {bubbles: true}));
    input.dispatchEvent(new FocusEvent('blur'));
    expect(document.getElementById('gestureOptionCanvas')).toBeNull();
  });

  it('should reset gesture on trusted reset button click and ignore untrusted click', async () => {
    const input = document.getElementById('gesture_new_tab') as HTMLInputElement;
    const resetBtn = document.querySelector(
      '.reset_gesture[data-target="gesture_new_tab"]',
    ) as HTMLButtonElement;
    const viewSpan = input.parentElement?.querySelector('.views-gesture') as HTMLElement;

    resetBtn.dispatchEvent(new Event('click', {bubbles: true}));
    expect(input.value).toBe('D');

    resetBtn.dispatchEvent(createTrustedEvent('click', {bubbles: true}));
    await flushPromises();
    expect(input.value).toBe('');
    expect(viewSpan.textContent).toBe('\u00A0');
    expect(viewSpan.querySelectorAll('svg')).toHaveLength(0);
    expect(viewSpan.getAttribute('aria-label')).toBeNull();
  });
});

describe('options_page conflict handling and reset all', () => {
  afterEach(cleanupOptionsPage);

  it('should handle duplicate gesture confirm accept/cancel in English and revert invalid',
    async () => {
      const env = await setupOptionsPage({language: 'English'});
      const confirmSpy = jest.spyOn(window, 'confirm').mockReturnValue(false);
      const pinInput = document.getElementById('gesture_pin_tab') as HTMLInputElement;
      const forwardInput = document.getElementById('gesture_forward') as HTMLInputElement;

      pinInput.dataset.prevValue = '';
      pinInput.value = 'R';
      pinInput.dispatchEvent(createTrustedEvent('change', {bubbles: true}));
      const expectedMsg = lang.confirmGestureReplace.English.replace('{action}', 'Forward');
      expect(confirmSpy).toHaveBeenCalledWith(expectedMsg);
      expect(pinInput.value).toBe('');

      confirmSpy.mockReturnValue(true);
      pinInput.value = 'R';
      pinInput.dispatchEvent(createTrustedEvent('change', {bubbles: true}));
      await flushPromises();
      expect(pinInput.value).toBe('R');
      expect(forwardInput.value).toBe('');
      expect(env.getSavedOptions().gesture_pin_tab).toBe('R');

      pinInput.value = 'INVALID';
      pinInput.dispatchEvent(createTrustedEvent('change', {bubbles: true}));
      expect(pinInput.value).toBe('');
    });

  it('should reset all options only when confirmed', async () => {
    const env = await setupOptionsPage({language: 'Japanese'});
    const confirmSpy = jest.spyOn(window, 'confirm').mockReturnValue(false);
    const resetAllBtn = document.getElementById('reset_all') as HTMLButtonElement;

    resetAllBtn.dispatchEvent(createTrustedEvent('click', {bubbles: true}));
    expect(env.mockClear).not.toHaveBeenCalled();

    confirmSpy.mockReturnValue(true);
    resetAllBtn.dispatchEvent(createTrustedEvent('click', {bubbles: true}));
    await flushPromises();
    expect(env.mockClear).toHaveBeenCalledTimes(1);
  });
});
