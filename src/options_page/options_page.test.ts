import fs from 'fs';
import path from 'path';

import {GESTURE_DEFINITIONS} from '../js/app/gestures';
import lang from '../js/app/lang';
import {initOptionsPage, OptionsPageController} from './options_page_controller';

const optionsHtmlPath = path.resolve(__dirname, 'options_page.html');
const optionsHtml = fs.readFileSync(optionsHtmlPath, 'utf-8');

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

const createTrustedEvent = (type: string, options: EventInit = {}): Event =>
  markTrusted(new Event(type, options));

const createTrustedMouseEvent = (type: string, init: MouseEventInit = {}): MouseEvent =>
  markTrusted(new MouseEvent(type, init));

const createTrustedKeyboardEvent = (type: string, init: KeyboardEventInit = {}): KeyboardEvent =>
  markTrusted(new KeyboardEvent(type, init));

const flushPromises = async (): Promise<void> => {
  await Promise.resolve();
  await Promise.resolve();
  await new Promise((resolve) => setTimeout(resolve, 0));
};

const createMockCanvasContext = (): Partial<CanvasRenderingContext2D> => ({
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
  setTransform: jest.fn(),
  stroke: jest.fn(),
  strokeStyle: '',
  textBaseline: 'alphabetic',
});

interface OptionsPageTestEnv {
  getSavedOptions: () => Record<string, unknown>;
  mockClear: jest.Mock;
  mockLocalSet: jest.Mock;
}

interface SetupConfig {
  htmlBody?: string;
  initialOptions?: Record<string, unknown>;
  nullCanvasContext?: boolean;
  skipMount?: boolean;
}

let activeController: OptionsPageController | null = null;

const setupOptionsEnv = async (config: SetupConfig = {}): Promise<OptionsPageTestEnv> => {
  activeController?.dispose();
  activeController = null;
  const initialOptions = config.initialOptions ?? {};
  let storedData: Record<string, unknown> =
    Object.keys(initialOptions).length > 0 ? {options: JSON.stringify(initialOptions)} : {};
  const mockLocalGet = jest.fn((_keys, cb) => cb({...storedData}));
  const mockLocalSet = jest.fn((items, cb) => {
    storedData = {...storedData, ...items};
    cb?.();
  });
  const mockClear = jest.fn((cb) => {
    storedData = {};
    cb?.();
  });

  (globalThis as Record<string, unknown>).chrome = {
    storage: {
      local: {clear: mockClear, get: mockLocalGet, set: mockLocalSet},
      sync: {clear: mockClear, get: mockLocalGet, set: mockLocalSet},
    },
  };

  jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    config.nullCanvasContext ? null : (createMockCanvasContext() as CanvasRenderingContext2D),
  );

  if (config.htmlBody !== undefined) {
    document.body.innerHTML = config.htmlBody;
  } else {
    const parsed = new DOMParser().parseFromString(optionsHtml, 'text/html');
    document.body.innerHTML = parsed.body.innerHTML;
  }

  if (!config.skipMount) {
    activeController = await initOptionsPage();
    await flushPromises();
  }

  return {
    getSavedOptions: () =>
      typeof storedData.options === 'string' ? JSON.parse(storedData.options) : {},
    mockClear,
    mockLocalSet,
  };
};

const setupOptionsPage = (
  initialOptions: Record<string, unknown> = {},
): Promise<OptionsPageTestEnv> => setupOptionsEnv({initialOptions});

const cleanupOptionsPage = (): void => {
  activeController?.dispose();
  activeController = null;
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
    let htmlWithoutComments = optionsHtml;
    let previousHtml: string;
    do {
      previousHtml = htmlWithoutComments;
      htmlWithoutComments = htmlWithoutComments.replace(/<!--[\s\S]*?-->/g, '');
    } while (htmlWithoutComments !== previousHtml);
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
    expect(csp.toLowerCase()).not.toContain('cdnjs.cloudflare.com');
    expect(csp).not.toMatch(/'unsafe-inline'/i);
    expect(csp).toContain("style-src 'self'");
  });

  it('should not inject Flaticon CSS or expose web_accessible_resources', () => {
    expect(manifest.content_scripts[0].css).toBeUndefined();
    expect(manifest.web_accessible_resources).toBeUndefined();
  });
});

describe('options_page entrypoint and readyState', () => {
  afterEach(cleanupOptionsPage);

  it('should call initOptionsPage on options_page.ts import', async () => {
    jest.resetModules();
    const freshMod = await import('./options_page_controller');
    const spy = jest.spyOn(freshMod, 'initOptionsPage').mockResolvedValue({dispose: jest.fn()});
    await import('./options_page');
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('should defer initialization until DOMContentLoaded when readyState is loading', async () => {
    await setupOptionsEnv({skipMount: true});
    const descriptor = Object.getOwnPropertyDescriptor(document, 'readyState');
    Object.defineProperty(document, 'readyState', {configurable: true, get: () => 'loading'});
    try {
      activeController = await initOptionsPage();
      expect(document.querySelectorAll('input.input_gesture')).toHaveLength(0);
      document.dispatchEvent(new Event('DOMContentLoaded'));
      expect(document.querySelectorAll('input.input_gesture')).toHaveLength(
        GESTURE_DEFINITIONS.length,
      );
    } finally {
      if (descriptor) {
        Object.defineProperty(document, 'readyState', descriptor);
      } else {
        delete (document as unknown as Record<string, unknown>).readyState;
      }
    }
  });

  it('should prevent contextmenu only for trusted events', async () => {
    await setupOptionsPage();
    const untrusted = new MouseEvent('contextmenu', {bubbles: true, cancelable: true});
    document.dispatchEvent(untrusted);
    expect(untrusted.defaultPrevented).toBe(false);

    const trusted = createTrustedMouseEvent('contextmenu', {bubbles: true, cancelable: true});
    document.dispatchEvent(trusted);
    expect(trusted.defaultPrevented).toBe(true);
  });
});

describe('options_page initialization', () => {
  let env: OptionsPageTestEnv;

  beforeEach(async () => {
    env = await setupOptionsPage();
  });
  afterEach(cleanupOptionsPage);

  it('should dynamically render all gesture rows in definition order', () => {
    const inputs = Array.from(document.querySelectorAll<HTMLInputElement>('input.input_gesture'));
    expect(inputs.map((el) => el.id)).toEqual(GESTURE_DEFINITIONS.map((def) => def.id));
  });

  it('should initialize DOM with default option values and SVG arrow preview', () => {
    const gestureNewTab = document.getElementById('gesture_new_tab') as HTMLInputElement;
    const gesturePinTab = document.getElementById('gesture_pin_tab') as HTMLInputElement;
    const viewSpan = gestureNewTab.parentElement?.querySelector('.views-gesture');
    const emptyViewSpan = gesturePinTab.parentElement?.querySelector('.views-gesture');
    const resetBtn = document.querySelector(
      '.reset_gesture[data-target="gesture_new_tab"]',
    ) as HTMLButtonElement;
    const assignedCountEl = document.getElementById('gesture_assigned_count');
    const defaultAssigned = GESTURE_DEFINITIONS.filter((def) => Boolean(def.defaultCommand)).length;
    expect((document.getElementById('enabled') as HTMLInputElement).checked).toBe(true);
    expect((document.getElementById('color_code') as HTMLInputElement).value).toBe('#ff0000');
    expect(document.getElementById('color_code_value')?.textContent).toBe('#FF0000');
    expect((document.getElementById('line_width') as HTMLInputElement).value).toBe('3');
    expect((document.getElementById('languageJapanese') as HTMLInputElement).checked).toBe(true);
    expect(gestureNewTab.style.display).toBe('none');
    expect(viewSpan?.classList.contains('is-assigned')).toBe(true);
    expect(emptyViewSpan?.classList.contains('is-assigned')).toBe(false);
    expect(assignedCountEl?.textContent).toBe(`${defaultAssigned} / ${GESTURE_DEFINITIONS.length}`);
    expect(viewSpan?.querySelectorAll('svg')).toHaveLength(1);
    expect(viewSpan?.getAttribute('aria-label')).toBe('↓');
    expect(resetBtn.getAttribute('aria-label')).toBe(
      lang.resetGestureButton.Japanese.replace(
        '{action}',
        lang.gesture.gesture_new_tab.Japanese,
      ),
    );
    expect(document.getElementById('tab_btn2')?.closest('li')?.classList.contains('is-active'))
      .toBe(true);
    expect(document.getElementById('tab_btn2')?.getAttribute('aria-selected')).toBe('true');
    expect(document.getElementById('tab_btn1')?.getAttribute('aria-selected')).toBe('false');
    expect(env.mockLocalSet).not.toHaveBeenCalled();
  });
});

describe('options_page tab switching', () => {
  beforeEach(async () => {
    await setupOptionsPage();
  });
  afterEach(cleanupOptionsPage);

  it('should switch tabs on trusted click/keyboard and ignore untrusted click', () => {
    const tab1 = document.getElementById('tab_btn1') as HTMLAnchorElement;
    const tab2 = document.getElementById('tab_btn2') as HTMLAnchorElement;
    const contentGeneral = document.getElementById('content_general') as HTMLElement;
    const contentGesture = document.getElementById('content-gesture') as HTMLElement;

    tab1.dispatchEvent(new Event('click', {bubbles: true}));
    expect(contentGeneral.style.display).toBe('none');

    tab1.dispatchEvent(createTrustedEvent('click', {bubbles: true}));
    expect(tab1.closest('li')?.classList.contains('is-active')).toBe(true);
    expect(tab1.getAttribute('aria-selected')).toBe('true');
    expect(tab2.getAttribute('aria-selected')).toBe('false');
    expect(contentGeneral.style.display).toBe('');
    expect(contentGesture.style.display).toBe('none');

    tab2.dispatchEvent(createTrustedKeyboardEvent('keydown', {bubbles: true, key: 'a'}));
    expect(tab1.getAttribute('aria-selected')).toBe('true');

    tab2.dispatchEvent(createTrustedKeyboardEvent('keydown', {
      bubbles: true,
      cancelable: true,
      key: 'Enter',
    }));
    expect(tab2.getAttribute('aria-selected')).toBe('true');
    expect(tab1.getAttribute('aria-selected')).toBe('false');

    tab1.dispatchEvent(createTrustedKeyboardEvent('keydown', {
      bubbles: true,
      cancelable: true,
      key: ' ',
    }));
    expect(tab1.getAttribute('aria-selected')).toBe('true');
    expect(contentGeneral.style.display).toBe('');
  });
});

describe('options_page general option events', () => {
  let env: OptionsPageTestEnv;

  beforeEach(async () => {
    env = await setupOptionsPage();
  });
  afterEach(cleanupOptionsPage);

  it('should save text, color, and checkbox changes and ignore untrusted events', async () => {
    const colorInput = document.getElementById('color_code') as HTMLInputElement;
    const lineWidth = document.getElementById('line_width') as HTMLInputElement;
    const enabled = document.getElementById('enabled') as HTMLInputElement;
    const langEnRadio = document.getElementById('languageEnglish') as HTMLInputElement;

    colorInput.value = '#123456';
    colorInput.dispatchEvent(new Event('change', {bubbles: true}));
    enabled.checked = false;
    enabled.dispatchEvent(new Event('change', {bubbles: true}));
    langEnRadio.checked = true;
    langEnRadio.dispatchEvent(new Event('change', {bubbles: true}));
    expect(env.mockLocalSet).not.toHaveBeenCalled();

    colorInput.value = '#00ff00';
    colorInput.dispatchEvent(createTrustedEvent('change', {bubbles: true}));
    lineWidth.value = '6';
    lineWidth.dispatchEvent(createTrustedEvent('change', {bubbles: true}));
    enabled.dispatchEvent(createTrustedEvent('change', {bubbles: true}));
    await flushPromises();

    expect(document.getElementById('color_code_value')?.textContent).toBe('#00FF00');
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
    const resetBtn = document.querySelector(
      '.reset_gesture[data-target="gesture_new_tab"]',
    ) as HTMLButtonElement;

    langEnRadio.checked = true;
    langEnRadio.dispatchEvent(createTrustedEvent('change', {bubbles: true}));
    await flushPromises();

    expect(langEnSpans[0].style.display).toBe('');
    expect(langJaSpans[0].style.display).toBe('none');
    expect(resetBtn.getAttribute('aria-label')).toBe(
      lang.resetGestureButton.English.replace(
        '{action}',
        lang.gesture.gesture_new_tab.English,
      ),
    );
    expect(env.getSavedOptions().language).toBe('English');
  });
});

describe('options_page line_width validation', () => {
  let env: OptionsPageTestEnv;

  beforeEach(async () => {
    env = await setupOptionsPage();
  });
  afterEach(cleanupOptionsPage);

  it('should validate line_width range and toggle error feedback', async () => {
    const lineWidth = document.getElementById('line_width') as HTMLInputElement;
    const helpEl = document.getElementById('line_width_help') as HTMLElement;

    lineWidth.value = '0';
    lineWidth.dispatchEvent(createTrustedEvent('change', {bubbles: true}));
    await flushPromises();
    expect(lineWidth.classList.contains('is-danger')).toBe(true);
    expect(helpEl.classList.contains('is-danger')).toBe(true);
    expect(lineWidth.getAttribute('aria-invalid')).toBe('true');
    expect(lineWidth.value).toBe('3');
    expect(env.mockLocalSet).not.toHaveBeenCalled();

    lineWidth.value = '100';
    lineWidth.dispatchEvent(createTrustedEvent('change', {bubbles: true}));
    expect(lineWidth.classList.contains('is-danger')).toBe(true);
    expect(lineWidth.value).toBe('3');

    lineWidth.value = 'abc';
    lineWidth.dispatchEvent(createTrustedEvent('change', {bubbles: true}));
    expect(lineWidth.classList.contains('is-danger')).toBe(true);
    expect(lineWidth.value).toBe('3');

    lineWidth.value = '12';
    lineWidth.dispatchEvent(createTrustedEvent('change', {bubbles: true}));
    await flushPromises();
    expect(lineWidth.classList.contains('is-danger')).toBe(false);
    expect(helpEl.classList.contains('is-danger')).toBe(false);
    expect(lineWidth.getAttribute('aria-invalid')).toBeNull();
    expect(lineWidth.value).toBe('12');
    expect(env.getSavedOptions().line_width).toBe(12);
  });
});

describe('options_page disabled_domains and gesture_distance', () => {
  afterEach(cleanupOptionsPage);

  it('should render, normalize, save, and reset disabled_domains', async () => {
    const env = await setupOptionsPage({disabled_domains: ['example.com', '*.foo.org']});
    const textarea = document.getElementById('disabled_domains') as HTMLTextAreaElement;
    expect(textarea.value).toBe('example.com\n*.foo.org');

    textarea.value = 'Example.com\n\nhttps://Sub.Bar.com/page\ninvalid domain\nexample.com';
    textarea.dispatchEvent(new Event('change', {bubbles: true}));
    expect(env.mockLocalSet).not.toHaveBeenCalled();

    textarea.dispatchEvent(createTrustedEvent('change', {bubbles: true}));
    await flushPromises();
    expect(textarea.value).toBe('example.com\nsub.bar.com');
    expect(env.getSavedOptions().disabled_domains).toEqual(['example.com', 'sub.bar.com']);

    jest.spyOn(window, 'confirm').mockReturnValue(true);
    document.getElementById('reset_all')?.dispatchEvent(createTrustedEvent('click'));
    await flushPromises();
    expect(textarea.value).toBe('');
  });

  it('should validate gesture_distance range and persist valid values', async () => {
    const env = await setupOptionsPage();
    const input = document.getElementById('gesture_distance') as HTMLInputElement;
    const helpEl = document.getElementById('gesture_distance_help') as HTMLElement;
    expect(input.value).toBe('10');

    input.value = '4';
    input.dispatchEvent(createTrustedEvent('change', {bubbles: true}));
    await flushPromises();
    expect(input.classList.contains('is-danger')).toBe(true);
    expect(helpEl.classList.contains('is-danger')).toBe(true);
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.value).toBe('10');
    expect(env.mockLocalSet).not.toHaveBeenCalled();

    input.value = '25';
    input.dispatchEvent(createTrustedEvent('change', {bubbles: true}));
    await flushPromises();
    expect(input.classList.contains('is-danger')).toBe(false);
    expect(helpEl.classList.contains('is-danger')).toBe(false);
    expect(input.getAttribute('aria-invalid')).toBeNull();
    expect(input.value).toBe('25');
    expect(env.getSavedOptions().gesture_distance).toBe(25);
  });
});

describe('options_page import integration', () => {
  afterEach(cleanupOptionsPage);

  it('should refresh screen and language after importing settings JSON', async () => {
    const env = await setupOptionsPage();
    const fileInput = document.getElementById('import_options_file') as HTMLInputElement;
    const payload = JSON.stringify({language: 'English', line_width: 18});
    const file = new File([payload], 'options.json', {type: 'application/json'});
    Object.defineProperty(file, 'text', {value: () => Promise.resolve(payload)});
    Object.defineProperty(fileInput, 'files', {configurable: true, value: [file]});

    fileInput.dispatchEvent(createTrustedEvent('change'));
    await flushPromises();

    expect((document.getElementById('languageEnglish') as HTMLInputElement).checked).toBe(true);
    expect((document.getElementById('line_width') as HTMLInputElement).value).toBe('18');
    expect(env.getSavedOptions()).toMatchObject({language: 'English', line_width: 18});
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
    view.dispatchEvent(new Event('click', {bubbles: true}));
    expect(document.getElementById('gestureOptionCanvas')).toBeNull();

    view.dispatchEvent(createTrustedEvent('click', {bubbles: true}));
    const canvas = document.getElementById('gestureOptionCanvas') as HTMLCanvasElement;
    expect(canvas).not.toBeNull();
    expect(canvas.width).toBe(500);
    expect(canvas.height).toBe(500);
    const rectSpy = jest.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({
      bottom: 500,
      height: 500,
      left: 0,
      right: 500,
      toJSON: () => ({}),
      top: 0,
      width: 500,
      x: 0,
      y: 0,
    });

    canvas.dispatchEvent(createTrustedMouseEvent('mousedown', {bubbles: true, buttons: 1}));
    const move = createTrustedMouseEvent('mousemove', {bubbles: true, buttons: 1});
    Object.defineProperty(move, 'pageX', {value: 100});
    Object.defineProperty(move, 'pageY', {value: 0});
    canvas.dispatchEvent(move);
    const moveDown = createTrustedMouseEvent('mousemove', {bubbles: true, buttons: 1});
    Object.defineProperty(moveDown, 'pageX', {value: 100});
    Object.defineProperty(moveDown, 'pageY', {value: 100});
    canvas.dispatchEvent(moveDown);
    expect(rectSpy).toHaveBeenCalledTimes(1);
    canvas.dispatchEvent(createTrustedMouseEvent('mouseup', {bubbles: true}));
    await flushPromises();

    expect(canvas.width).toBe(0);
    expect(canvas.height).toBe(0);
    expect(input.value).toBe('RD');
    expect(env.getSavedOptions().gesture_pin_tab).toBe('RD');

    view.dispatchEvent(createTrustedEvent('click', {bubbles: true}));
    input.dispatchEvent(new FocusEvent('blur'));
    expect(document.getElementById('gestureOptionCanvas')).toBeNull();
    expect(canvas.width).toBe(0);
    expect(canvas.height).toBe(0);
    input.dispatchEvent(new FocusEvent('blur'));
    expect(input.style.display).toBe('none');
  });
});

describe('options_page gesture reset', () => {
  beforeEach(async () => {
    await setupOptionsPage();
  });
  afterEach(cleanupOptionsPage);

  it('should reset gesture on trusted reset click and ignore untrusted click', async () => {
    const input = document.getElementById('gesture_new_tab') as HTMLInputElement;
    const resetBtn = document.querySelector(
      '.reset_gesture[data-target="gesture_new_tab"]',
    ) as HTMLButtonElement;
    const viewSpan = input.parentElement?.querySelector('.views-gesture') as HTMLElement;
    const assignedCountEl = document.getElementById('gesture_assigned_count');
    const defaultAssigned = GESTURE_DEFINITIONS.filter((def) => Boolean(def.defaultCommand)).length;

    resetBtn.dispatchEvent(new Event('click', {bubbles: true}));
    expect(input.value).toBe('D');
    expect(viewSpan.classList.contains('is-assigned')).toBe(true);

    resetBtn.dispatchEvent(createTrustedEvent('click', {bubbles: true}));
    await flushPromises();
    expect(input.value).toBe('');
    expect(viewSpan.classList.contains('is-assigned')).toBe(false);
    expect(assignedCountEl?.textContent).toBe(
      `${defaultAssigned - 1} / ${GESTURE_DEFINITIONS.length}`,
    );
    expect(viewSpan.textContent).toBe('\u00A0');
    expect(viewSpan.querySelectorAll('svg')).toHaveLength(0);
    expect(viewSpan.getAttribute('aria-label')).toBeNull();
  });
});

describe('options_page direct input and canvas event guards', () => {
  afterEach(cleanupOptionsPage);

  it('should handle direct input_gesture click/change guards', async () => {
    await setupOptionsPage();
    const input = document.getElementById('gesture_pin_tab') as HTMLInputElement;

    input.dispatchEvent(new Event('click', {bubbles: true}));
    expect(document.getElementById('gestureOptionCanvas')).toBeNull();
    input.value = 'R';
    input.dispatchEvent(new Event('change', {bubbles: true}));
    expect(input.value).toBe('R');

    input.dispatchEvent(createTrustedEvent('click', {bubbles: true}));
    const canvas = document.getElementById('gestureOptionCanvas') as HTMLCanvasElement;
    expect(canvas).not.toBeNull();

    canvas.dispatchEvent(new MouseEvent('mousedown', {bubbles: true, buttons: 1}));
    canvas.dispatchEvent(new MouseEvent('mousemove', {bubbles: true, buttons: 1}));
    canvas.dispatchEvent(createTrustedMouseEvent('mousemove', {bubbles: true, buttons: 0}));
    const shortMove = createTrustedMouseEvent('mousemove', {bubbles: true, buttons: 1});
    Object.defineProperty(shortMove, 'pageX', {value: 3});
    Object.defineProperty(shortMove, 'pageY', {value: 3});
    canvas.dispatchEvent(shortMove);
    canvas.dispatchEvent(new MouseEvent('mouseup', {bubbles: true}));
    expect(document.getElementById('gestureOptionCanvas')).not.toBeNull();
  });

  it('should skip canvas setup cleanly when 2D context is null', async () => {
    await setupOptionsEnv({nullCanvasContext: true});
    const input = document.getElementById('gesture_pin_tab') as HTMLInputElement;
    input.dispatchEvent(createTrustedEvent('click', {bubbles: true}));
    expect(document.getElementById('gestureOptionCanvas')).toBeNull();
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

      confirmSpy.mockClear();
      pinInput.dispatchEvent(createTrustedEvent('change', {bubbles: true}));
      expect(confirmSpy).not.toHaveBeenCalled();

      pinInput.value = 'INVALID';
      pinInput.dispatchEvent(createTrustedEvent('change', {bubbles: true}));
      expect(pinInput.value).toBe('R');
      expect(pinInput.style.display).toBe('none');
    });

  it('should reset all options only on trusted confirmed click', async () => {
    const env = await setupOptionsPage({language: 'Japanese'});
    const confirmSpy = jest.spyOn(window, 'confirm').mockReturnValue(false);
    const resetAllBtn = document.getElementById('reset_all') as HTMLButtonElement;

    resetAllBtn.dispatchEvent(new Event('click', {bubbles: true}));
    expect(confirmSpy).not.toHaveBeenCalled();

    resetAllBtn.dispatchEvent(createTrustedEvent('click', {bubbles: true}));
    expect(env.mockClear).not.toHaveBeenCalled();

    confirmSpy.mockReturnValue(true);
    resetAllBtn.dispatchEvent(createTrustedEvent('click', {bubbles: true}));
    await flushPromises();
    expect(env.mockClear).toHaveBeenCalledTimes(1);
  });
});

describe('options_page defensive DOM guards', () => {
  afterEach(cleanupOptionsPage);

  it('should handle empty DOM without throwing and log missing gesture elements', async () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation();
    await setupOptionsEnv({htmlBody: ''});
    expect(errorSpy).toHaveBeenCalled();
  });

  it('should safely handle missing tab attrs, view spans, reset targets, and dup DOM',
    async () => {
      jest.spyOn(console, 'error').mockImplementation();
      jest.spyOn(window, 'confirm').mockReturnValue(true);
      const htmlBody = [
        '<ul class="tabs"><li><a id="tab_btn2" class="changeTab">NoAttrs</a></li>',
        '<li><a id="tab_missing" class="changeTab" data-show-body="missing">Missing</a></li></ul>',
        '<table><tr><th>Unknown</th><td><input id="unknown_gesture" class="input_gesture">',
        '</td></tr>',
        '<tr><th>Pin</th><td><input id="gesture_pin_tab" class="input_gesture">',
        '<button id="bad_reset" class="reset_gesture"></button></td></tr></table>',
        '<div><span class="views-gesture" id="orphan_view"></span></div>',
      ].join('');
      const env = await setupOptionsEnv({htmlBody});

      document.getElementById('tab_missing')?.dispatchEvent(
        createTrustedEvent('click', {bubbles: true}),
      );
      document.getElementById('orphan_view')?.dispatchEvent(
        createTrustedEvent('click', {bubbles: true}),
      );
      document.getElementById('bad_reset')?.dispatchEvent(
        createTrustedEvent('click', {bubbles: true}),
      );

      const pinInput = document.getElementById('gesture_pin_tab') as HTMLInputElement;
      pinInput.value = 'R';
      pinInput.dispatchEvent(createTrustedEvent('change', {bubbles: true}));
      await flushPromises();
      expect(env.getSavedOptions().gesture_pin_tab).toBe('R');
    });
});

describe('options_page gesture canvas visibility', () => {
  afterEach(cleanupOptionsPage);

  it('uses high-contrast stroke and slate backdrop when opening canvas', async () => {
    await setupOptionsPage();
    const input = document.getElementById('gesture_pin_tab') as HTMLInputElement;
    const view = input.parentElement?.querySelector('.views-gesture') as HTMLElement;
    view.dispatchEvent(createTrustedEvent('click', {bubbles: true}));

    const canvas = document.getElementById('gestureOptionCanvas') as HTMLCanvasElement;
    const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
    expect(ctx.strokeStyle).toBe('#60A5FA');
    expect(ctx.lineWidth).toBe(3);
    expect(ctx.lineCap).toBe('round');
    expect(ctx.lineJoin).toBe('round');
    expect(ctx.fillStyle).toBe('#1E293B');
    expect(ctx.fillText).toHaveBeenCalled();
  });
});

describe('options_page gesture UI revert on overflow and cancel', () => {
  afterEach(cleanupOptionsPage);

  it('reverts input visibility, value, and chip when drawn gesture exceeds max length',
    async () => {
      const env = await setupOptionsPage();
      const input = document.getElementById('gesture_new_tab') as HTMLInputElement;
      const view = input.parentElement?.querySelector('.views-gesture') as HTMLElement;
      expect(input.value).toBe('D');
      expect(input.style.display).toBe('none');

      view.dispatchEvent(createTrustedEvent('click', {bubbles: true}));
      const canvas = document.getElementById('gestureOptionCanvas') as HTMLCanvasElement;
      expect(input.style.display).toBe('');

      canvas.dispatchEvent(createTrustedMouseEvent('mousedown', {bubbles: true, buttons: 1}));
      for (let i = 1; i <= 15; i += 1) {
        const move = createTrustedMouseEvent('mousemove', {bubbles: true, buttons: 1});
        Object.defineProperty(move, 'pageX', {value: i % 2 === 1 ? 100 : 0});
        Object.defineProperty(move, 'pageY', {value: i * 10});
        canvas.dispatchEvent(move);
      }
      canvas.dispatchEvent(createTrustedMouseEvent('mouseup', {bubbles: true}));
      await flushPromises();

      expect(document.getElementById('gestureOptionCanvas')).toBeNull();
      expect(input.style.display).toBe('none');
      expect(input.value).toBe('D');
      expect(view.classList.contains('is-assigned')).toBe(true);
      expect(view.querySelectorAll('svg')).toHaveLength(1);
      expect(env.mockLocalSet).not.toHaveBeenCalled();
    });

  it('hides input and reverts value when duplicate gesture confirmation is canceled',
    async () => {
      await setupOptionsPage();
      jest.spyOn(window, 'confirm').mockReturnValue(false);
      const pinInput = document.getElementById('gesture_pin_tab') as HTMLInputElement;
      const view = pinInput.parentElement?.querySelector('.views-gesture') as HTMLElement;

      view.dispatchEvent(createTrustedEvent('click', {bubbles: true}));
      expect(pinInput.style.display).toBe('');
      pinInput.value = 'R';
      pinInput.dispatchEvent(createTrustedEvent('change', {bubbles: true}));

      expect(pinInput.style.display).toBe('none');
      expect(pinInput.value).toBe('');
      expect(view.classList.contains('is-assigned')).toBe(false);
    });
});

const getVisibleGestureRowIds = (): string[] =>
  Array.from(document.querySelectorAll<HTMLTableRowElement>('#gesture_table_body tr'))
    .filter((row) => !row.classList.contains('is-hidden'))
    .map((row) => row.dataset.gestureId ?? '');

describe('options_page gesture filter matching', () => {
  afterEach(cleanupOptionsPage);

  it('filters rows by trusted input event on query field and toggles empty state', async () => {
    await setupOptionsPage();
    const queryInput = document.getElementById('gesture_filter_query') as HTMLInputElement;
    const emptyEl = document.getElementById('gesture_filter_empty') as HTMLElement;

    expect(getVisibleGestureRowIds()).toHaveLength(GESTURE_DEFINITIONS.length);
    expect(emptyEl.classList.contains('is-hidden')).toBe(true);

    queryInput.value = '↓→';
    queryInput.dispatchEvent(createTrustedEvent('input', {bubbles: true}));
    expect(getVisibleGestureRowIds()).toEqual(['gesture_close_tab_without_pinned']);
    expect(emptyEl.classList.contains('is-hidden')).toBe(true);

    queryInput.value = 'no-such-gesture-xyz';
    queryInput.dispatchEvent(createTrustedEvent('input', {bubbles: true}));
    expect(getVisibleGestureRowIds()).toHaveLength(0);
    expect(emptyEl.classList.contains('is-hidden')).toBe(false);

    queryInput.value = '';
    queryInput.dispatchEvent(createTrustedEvent('input', {bubbles: true}));
    expect(getVisibleGestureRowIds()).toHaveLength(GESTURE_DEFINITIONS.length);
    expect(emptyEl.classList.contains('is-hidden')).toBe(true);
  });

  it('filters rows by status radios and retains cleared row until filter changes', async () => {
    await setupOptionsPage();
    const assignedRadio = document.getElementById('gesture_filter_assigned') as HTMLInputElement;
    const unassigned = document.getElementById('gesture_filter_unassigned') as HTMLInputElement;
    const allRadio = document.getElementById('gesture_filter_all') as HTMLInputElement;

    assignedRadio.checked = true;
    assignedRadio.dispatchEvent(createTrustedEvent('change', {bubbles: true}));
    const initialAssigned = getVisibleGestureRowIds();
    expect(initialAssigned).toContain('gesture_new_tab');
    expect(initialAssigned).not.toContain('gesture_pin_tab');

    const resetBtn = document.querySelector<HTMLButtonElement>(
      '.reset_gesture[data-target="gesture_new_tab"]',
    ) as HTMLButtonElement;
    resetBtn.dispatchEvent(createTrustedEvent('click', {bubbles: true}));
    await flushPromises();
    const newTabRow = document.getElementById('gesture_new_tab')?.closest('tr');
    expect(getVisibleGestureRowIds()).toContain('gesture_new_tab');
    expect(newTabRow?.classList.contains('is-filter-retained')).toBe(true);

    unassigned.checked = true;
    unassigned.dispatchEvent(createTrustedEvent('change', {bubbles: true}));
    expect(getVisibleGestureRowIds()).toContain('gesture_new_tab');
    expect(getVisibleGestureRowIds()).toContain('gesture_pin_tab');
    expect(newTabRow?.classList.contains('is-filter-retained')).toBe(false);

    allRadio.checked = true;
    allRadio.dispatchEvent(createTrustedEvent('change', {bubbles: true}));
    expect(getVisibleGestureRowIds()).toHaveLength(GESTURE_DEFINITIONS.length);
  });
});

describe('options_page gesture filter row retention', () => {
  afterEach(cleanupOptionsPage);

  it('restores normal style when re-assigning a retained row and clears on query change',
    async () => {
      await setupOptionsPage();
      const assignedRadio = document.getElementById('gesture_filter_assigned') as HTMLInputElement;
      const queryInput = document.getElementById('gesture_filter_query') as HTMLInputElement;
      assignedRadio.checked = true;
      assignedRadio.dispatchEvent(createTrustedEvent('change', {bubbles: true}));

      const resetBtn = document.querySelector<HTMLButtonElement>(
        '.reset_gesture[data-target="gesture_new_tab"]',
      ) as HTMLButtonElement;
      resetBtn.dispatchEvent(createTrustedEvent('click', {bubbles: true}));
      await flushPromises();

      const newTabInput = document.getElementById('gesture_new_tab') as HTMLInputElement;
      const newTabRow = newTabInput.closest('tr');
      expect(newTabRow?.classList.contains('is-filter-retained')).toBe(true);

      newTabInput.value = 'D';
      newTabInput.dispatchEvent(createTrustedEvent('change', {bubbles: true}));
      await flushPromises();
      expect(newTabRow?.classList.contains('is-filter-retained')).toBe(false);
      expect(getVisibleGestureRowIds()).toContain('gesture_new_tab');

      resetBtn.dispatchEvent(createTrustedEvent('click', {bubbles: true}));
      await flushPromises();
      expect(newTabRow?.classList.contains('is-filter-retained')).toBe(true);

      queryInput.value = ' ';
      queryInput.dispatchEvent(createTrustedEvent('input', {bubbles: true}));
      expect(getVisibleGestureRowIds()).not.toContain('gesture_new_tab');
      expect(newTabRow?.classList.contains('is-filter-retained')).toBe(false);
    });

  it('keeps newly assigned row visible while filtering unassigned gestures', async () => {
    await setupOptionsPage();
    const unassignedRadio = document.getElementById(
      'gesture_filter_unassigned',
    ) as HTMLInputElement;
    unassignedRadio.checked = true;
    unassignedRadio.dispatchEvent(createTrustedEvent('change', {bubbles: true}));

    const pinInput = document.getElementById('gesture_pin_tab') as HTMLInputElement;
    const pinRow = pinInput.closest('tr');
    expect(getVisibleGestureRowIds()).toContain('gesture_pin_tab');

    pinInput.value = 'U';
    pinInput.dispatchEvent(createTrustedEvent('change', {bubbles: true}));
    await flushPromises();

    expect(getVisibleGestureRowIds()).toContain('gesture_pin_tab');
    expect(pinRow?.classList.contains('is-filter-retained')).toBe(true);
  });
});

describe('options_page gesture filter labels and security', () => {
  afterEach(cleanupOptionsPage);

  it('updates filter input placeholder and aria-label when language changes', async () => {
    await setupOptionsPage();
    const queryInput = document.getElementById('gesture_filter_query') as HTMLInputElement;
    expect(queryInput.placeholder).toBe(lang.gestureFilterPlaceholder.Japanese);
    expect(queryInput.getAttribute('aria-label')).toBe(lang.gestureFilterAriaLabel.Japanese);

    const englishRadio = document.getElementById('languageEnglish') as HTMLInputElement;
    englishRadio.checked = true;
    englishRadio.dispatchEvent(createTrustedEvent('change', {bubbles: true}));
    await flushPromises();

    expect(queryInput.placeholder).toBe(lang.gestureFilterPlaceholder.English);
    expect(queryInput.getAttribute('aria-label')).toBe(lang.gestureFilterAriaLabel.English);
  });

  it('ignores untrusted filter input and status change events', async () => {
    await setupOptionsPage();
    const queryInput = document.getElementById('gesture_filter_query') as HTMLInputElement;
    const assignedRadio = document.getElementById('gesture_filter_assigned') as HTMLInputElement;

    queryInput.value = 'no-such-gesture-xyz';
    queryInput.dispatchEvent(new Event('input', {bubbles: true}));
    expect(getVisibleGestureRowIds()).toHaveLength(GESTURE_DEFINITIONS.length);

    assignedRadio.checked = true;
    assignedRadio.dispatchEvent(new Event('change', {bubbles: true}));
    expect(getVisibleGestureRowIds()).toHaveLength(GESTURE_DEFINITIONS.length);
  });
});
