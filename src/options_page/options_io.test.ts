import lang from '../js/app/lang';
import LibOption from '../js/app/lib_option';
import {
  exportOptionsToFile,
  parseImportedOptionsJson,
  registerOptionsIoEvents,
} from './options_io';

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

const setupDom = (): void => {
  document.body.innerHTML = [
    '<button id="export_options" type="button">Export</button>',
    '<button id="import_options" type="button">Import</button>',
    '<input id="import_options_file" type="file" />',
    '<p id="io_status_message" class="help"></p>',
  ].join('');
};

const setupChromeStorage = (): Record<string, string> => {
  const stored: Record<string, string> = {};
  globalThis.chrome = {
    runtime: {},
    storage: {
      local: {
        clear: jest.fn((cb?: () => void) => cb?.()),
        get: jest.fn((key: string, cb: (res: Record<string, string>) => void) => cb({[key]: ''})),
        remove: jest.fn((_k: string, cb?: () => void) => cb?.()),
        set: jest.fn((data: Record<string, string>, cb?: () => void) => {
          Object.assign(stored, data);
          cb?.();
        }),
      },
    },
  } as unknown as typeof chrome;
  return stored;
};

const attachFile = (
  input: HTMLInputElement,
  content: string,
  withTextMethod = true,
  name = 'options.json',
): void => {
  const file = new File([content], name, {type: 'application/json'});
  if (withTextMethod) {
    Object.defineProperty(file, 'text', {
      configurable: true,
      value: () => Promise.resolve(content),
    });
  }
  Object.defineProperty(input, 'files', {configurable: true, value: [file]});
};

describe('parseImportedOptionsJson', () => {
  it('parses valid plain objects and rejects invalid inputs', () => {
    const parsed = parseImportedOptionsJson(JSON.stringify({language: 'English', line_width: 8}));
    expect(parsed?.language).toBe('English');
    expect(parsed?.lineWidth).toBe(8);

    expect(parseImportedOptionsJson('not-json')).toBeNull();
    expect(parseImportedOptionsJson('null')).toBeNull();
    expect(parseImportedOptionsJson('[]')).toBeNull();
    expect(parseImportedOptionsJson('"text"')).toBeNull();
  });
});

describe('exportOptionsToFile', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('creates a downloadable JSON blob and revokes object URL', () => {
    const originalCreate = URL.createObjectURL;
    const originalRevoke = URL.revokeObjectURL;
    URL.createObjectURL = jest.fn(() => 'blob:mock-url');
    URL.revokeObjectURL = jest.fn();
    const clickSpy = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation();

    try {
      const option = new LibOption();
      exportOptionsToFile(option);

      expect(URL.createObjectURL).toHaveBeenCalledWith(expect.any(Blob));
      expect(clickSpy).toHaveBeenCalledTimes(1);
      const anchor = clickSpy.mock.contexts[0] as HTMLAnchorElement;
      expect(anchor.download).toBe('simpleGestures-options.json');
      expect(anchor.href).toBe('blob:mock-url');
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock-url');
    } finally {
      URL.createObjectURL = originalCreate;
      URL.revokeObjectURL = originalRevoke;
    }
  });
});

describe('registerOptionsIoEvents - export and import flow', () => {
  beforeEach(() => {
    setupDom();
    setupChromeStorage();
  });

  afterEach(() => {
    jest.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('exports on trusted click and triggers file chooser on import click', () => {
    const originalCreate = URL.createObjectURL;
    const originalRevoke = URL.revokeObjectURL;
    URL.createObjectURL = jest.fn(() => 'blob:mock-url');
    URL.revokeObjectURL = jest.fn();
    jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation();

    try {
      const option = new LibOption();
      option.setRawStorageData(JSON.stringify({language: 'English'}));
      const controller = new AbortController();
      registerOptionsIoEvents({onImported: jest.fn(), option, signal: controller.signal});

      const exportBtn = document.getElementById('export_options')!;
      const importBtn = document.getElementById('import_options')!;
      const fileInput = document.getElementById('import_options_file') as HTMLInputElement;
      const fileClickSpy = jest.spyOn(fileInput, 'click').mockImplementation();
      const statusEl = document.getElementById('io_status_message')!;

      exportBtn.dispatchEvent(new Event('click'));
      expect(statusEl.textContent).toBe('');

      exportBtn.dispatchEvent(markTrusted(new Event('click')));
      expect(statusEl.textContent).toBe(lang.exportOptionsSuccess.English);

      importBtn.dispatchEvent(markTrusted(new Event('click')));
      expect(fileClickSpy).toHaveBeenCalledTimes(1);
    } finally {
      URL.createObjectURL = originalCreate;
      URL.revokeObjectURL = originalRevoke;
    }
  });
});

describe('registerOptionsIoEvents - import flow', () => {
  beforeEach(() => {
    setupDom();
    setupChromeStorage();
  });

  afterEach(() => {
    jest.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('imports valid JSON file and reports status', async () => {
    const option = new LibOption();
    option.setRawStorageData(JSON.stringify({language: 'Japanese'}));
    const onImported = jest.fn();
    const controller = new AbortController();
    registerOptionsIoEvents({onImported, option, signal: controller.signal});

    const fileInput = document.getElementById('import_options_file') as HTMLInputElement;
    const statusEl = document.getElementById('io_status_message')!;
    attachFile(fileInput, JSON.stringify({language: 'English', line_width: 15}));
    fileInput.dispatchEvent(markTrusted(new Event('change')));
    await flushPromises();

    expect(option.getLanguage()).toBe('English');
    expect(option.getLineWidth()).toBe(15);
    expect(onImported).toHaveBeenCalledTimes(1);
    expect(statusEl.textContent).toBe(lang.importOptionsSuccess.English);
    expect(statusEl.classList.contains('is-danger')).toBe(false);
  });

  it('imports via FileReader fallback when file.text is unavailable', async () => {
    const option = new LibOption();
    option.setRawStorageData(JSON.stringify({language: 'Japanese'}));
    let resolveImported!: () => void;
    const importedPromise = new Promise<void>((resolve) => {
      resolveImported = resolve;
    });
    const controller = new AbortController();
    registerOptionsIoEvents({onImported: resolveImported, option, signal: controller.signal});

    const fileInput = document.getElementById('import_options_file') as HTMLInputElement;
    attachFile(fileInput, JSON.stringify({language: 'English', line_width: 9}), false);
    fileInput.dispatchEvent(markTrusted(new Event('change')));
    await importedPromise;
    expect(option.getLanguage()).toBe('English');
    expect(option.getLineWidth()).toBe(9);
  });
});

describe('registerOptionsIoEvents - error handling', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('shows error for invalid JSON, handles empty selection, and handles read error', async () => {
    setupDom();
    setupChromeStorage();
    const option = new LibOption();
    option.setRawStorageData(JSON.stringify({language: 'Japanese'}));
    const onImported = jest.fn();
    const controller = new AbortController();
    registerOptionsIoEvents({onImported, option, signal: controller.signal});

    const fileInput = document.getElementById('import_options_file') as HTMLInputElement;
    const statusEl = document.getElementById('io_status_message')!;

    fileInput.dispatchEvent(markTrusted(new Event('change')));
    await flushPromises();
    expect(onImported).not.toHaveBeenCalled();

    attachFile(fileInput, 'invalid json');
    fileInput.dispatchEvent(markTrusted(new Event('change')));
    await flushPromises();
    expect(onImported).not.toHaveBeenCalled();
    expect(statusEl.textContent).toBe(lang.importOptionsInvalid.Japanese);
    expect(statusEl.classList.contains('is-danger')).toBe(true);

    const errorSpy = jest.spyOn(console, 'error').mockImplementation();
    const failingFile = new File(['{}'], 'fail.json', {type: 'application/json'});
    Object.defineProperty(failingFile, 'text', {
      value: jest.fn().mockRejectedValue(new Error('read failed')),
    });
    Object.defineProperty(fileInput, 'files', {configurable: true, value: [failingFile]});
    fileInput.dispatchEvent(markTrusted(new Event('change')));
    await flushPromises();
    expect(errorSpy).toHaveBeenCalled();
    expect(statusEl.classList.contains('is-danger')).toBe(true);
  });
});

describe('registerOptionsIoEvents - FileReader error fallback', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('handles FileReader error fallback cleanly', async () => {
    setupDom();
    setupChromeStorage();
    const option = new LibOption();
    const errorSpy = jest.spyOn(console, 'error').mockImplementation();
    const originalFileReader = globalThis.FileReader;
    globalThis.FileReader = class {
      error: Error | null = new Error('reader boom');
      onerror: (() => void) | null = null;
      onload: (() => void) | null = null;
      result: string | ArrayBuffer | null = null;
      readAsText(): void {
        this.onerror?.();
      }
    } as unknown as typeof FileReader;

    try {
      const controller = new AbortController();
      registerOptionsIoEvents({onImported: jest.fn(), option, signal: controller.signal});
      const fileInput = document.getElementById('import_options_file') as HTMLInputElement;
      const statusEl = document.getElementById('io_status_message')!;
      attachFile(fileInput, '{}', false);
      fileInput.dispatchEvent(markTrusted(new Event('change')));
      await flushPromises();
      expect(errorSpy).toHaveBeenCalled();
      expect(statusEl.classList.contains('is-danger')).toBe(true);
    } finally {
      globalThis.FileReader = originalFileReader;
    }
  });
});

describe('registerOptionsIoEvents - missing DOM guards', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('safely handles missing DOM elements', () => {
    const option = new LibOption();
    const controller = new AbortController();
    expect(() => {
      registerOptionsIoEvents({onImported: jest.fn(), option, signal: controller.signal});
    }).not.toThrow();

    const originalCreate = URL.createObjectURL;
    const originalRevoke = URL.revokeObjectURL;
    URL.createObjectURL = jest.fn(() => 'blob:mock-url');
    URL.revokeObjectURL = jest.fn();
    jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation();
    document.body.innerHTML = '<button id="export_options" type="button">Export</button>';
    try {
      registerOptionsIoEvents({onImported: jest.fn(), option, signal: controller.signal});
      expect(() => {
        document.getElementById('export_options')?.dispatchEvent(markTrusted(new Event('click')));
      }).not.toThrow();
    } finally {
      URL.createObjectURL = originalCreate;
      URL.revokeObjectURL = originalRevoke;
    }
  });
});
