import LibOption from './lib_option';

const setupStorageMock = (localStorageMock: { [key: string]: string }): void => {
  globalThis.chrome = {
    runtime: {},
    storage: {
      local: {
        clear: jest.fn((cb?: () => void) => {
          Object.keys(localStorageMock).forEach((key) => delete localStorageMock[key]);
          cb?.();
        }),
        get: jest.fn(
          (key: string, callback: (result: { [key: string]: string }) => void) => {
            callback({[key]: localStorageMock[key] || ''});
          },
        ),
        remove: jest.fn((key: string, cb?: () => void) => {
          delete localStorageMock[key];
          cb?.();
        }),
        set: jest.fn((data: { [key: string]: string }, cb?: () => void) => {
          Object.assign(localStorageMock, data);
          cb?.();
        }),
      },
    },
  } as unknown as typeof chrome;
};

describe('LibOption - loading and options management', () => {
  let libOption: LibOption;
  let localStorageMock: { [key: string]: string };

  beforeEach(() => {
    localStorageMock = {};
    setupStorageMock(localStorageMock);
    libOption = new LibOption();
  });

  it('should initialize with default options when no storage data exists', () => {
    libOption.setRawStorageData(null);
    expect(libOption.storageData).toBeNull();
    expect(libOption.getEnabled()).toBe(true);
    expect(libOption.getLanguage()).toBe('Japanese');
    expect(libOption.getColorCode()).toBe('#FF0000');
  });

  it('should return consistent defaults before storage is loaded', () => {
    expect(libOption.getDisabledDomains()).toEqual([]);
    expect(libOption.getLanguage()).toBe('Japanese');
    expect(libOption.getGestureDistance()).toBe(10);
    expect(libOption.getLineWidth()).toBe(3);
    expect(libOption.getColorCode()).toBe('#FF0000');
    expect(libOption.isCommandTextOn()).toBe(true);
    expect(libOption.isActionTextOn()).toBe(true);
    expect(libOption.isTrailOn()).toBe(true);
    expect(libOption.serialize()).toMatchObject({enabled: true, gesture_distance: 10});
  });

  it('should handle empty string or invalid JSON without crashing', () => {
    libOption.setRawStorageData('');
    expect(libOption.storageData).toBe('');
    expect(libOption.getEnabled()).toBe(true);
    expect(libOption.getColorCode()).toBe('#FF0000');

    libOption.setRawStorageData('invalid json');
    expect(libOption.storageData).toBe('invalid json');
    expect(libOption.getEnabled()).toBe(true);
    expect(libOption.getColorCode()).toBe('#FF0000');
  });

  it('should load storage data and handle load failure', async () => {
    const raw = JSON.stringify({language: 'English', line_width: 5});
    localStorageMock.options = raw;

    await libOption.load();
    expect(libOption.storageData).toBe(raw);
    expect(libOption.getLanguage()).toBe('English');

    jest.spyOn(libOption.storage, 'load').mockRejectedValue(new Error('Storage error'));
    await expect(libOption.load()).rejects.toThrow('Storage error');
    expect(libOption.storageData).toBeNull();
  });
});

describe('LibOption - parameters, gestures, and reset', () => {
  let libOption: LibOption;

  beforeEach(() => {
    setupStorageMock({});
    libOption = new LibOption();
  });

  it('should parse gesture hash and check existing gestures', () => {
    const raw = JSON.stringify({
      gesture_close_tab: 'DR',
      gesture_close_tab_without_pinned: '',
    });
    libOption.setRawStorageData(raw);

    expect(libOption.getGestureActionName('DR')).toBe('close_tab');
    expect(libOption.getGestureActionName('UNKNOWN')).toBeNull();
    expect(libOption.isGestureAlreadyExist('DR')).toBe('gesture_close_tab');
  });

  it('should safely handle prototype properties in paramExists and getGestureActionName', () => {
    libOption.setRawStorageData(null);

    expect(libOption.paramExists('toString')).toBe(false);
    expect(libOption.paramExists('constructor')).toBe(false);
    expect(libOption.getGestureActionName('toString')).toBeNull();
    expect(libOption.getGestureActionName('valueOf')).toBeNull();
    expect(libOption.getGestureActionName('__proto__')).toBeNull();
  });

  it('should set, save, and await clear before load in reset', async () => {
    const order: string[] = [];
    jest.spyOn(libOption.storage, 'clear').mockImplementation(async () => {
      await Promise.resolve();
      order.push('clear');
    });
    jest.spyOn(libOption.storage, 'load').mockImplementation(async () => {
      order.push('load');
      return '';
    });

    libOption.setRawStorageData(null);
    libOption.setParam('line_width', 10);
    expect(libOption.getLineWidth()).toBe(10);

    await libOption.save();
    expect(chrome.storage.local.set).toHaveBeenCalled();

    await libOption.reset();
    expect(order).toEqual(['clear', 'load']);
  });
});

describe('LibOption - key conversion and edge cases', () => {
  it('should resolve snake_case, camelCase, __proto__, and unknown keys', () => {
    setupStorageMock({});
    const libOption = new LibOption();
    libOption.setRawStorageData(
      JSON.stringify({
        color_code: '#123456',
        gesture_close_tab_without_pinned: 'LU',
        line_width: 7,
      }),
    );

    expect(libOption.paramExists('color_code')).toBe(true);
    expect(libOption.getParam('color_code', '#000000')).toBe('#123456');
    expect(libOption.paramExists('colorCode')).toBe(true);
    expect(libOption.getParam('colorCode', '#000000')).toBe('#123456');
    expect(libOption.getParam('lineWidth', 1)).toBe(7);
    expect(libOption.getParam('gesture_close_tab_without_pinned', '')).toBe('LU');
    expect(libOption.paramExists('__proto__')).toBe(false);
    expect(libOption.getParam('__proto__', 'fallback')).toBe('fallback');
    expect(libOption.paramExists('unknown_param')).toBe(false);
    expect(libOption.getParam('unknown_param', 'fallback')).toBe('fallback');
  });

  it('should handle null optionsInstance in getEnabled, setParam, and save', async () => {
    setupStorageMock({});
    const libOption = new LibOption();

    expect(libOption.getEnabled()).toBe(false);
    await libOption.save();
    expect(chrome.storage.local.set).not.toHaveBeenCalled();

    expect(libOption.enableGestureParam('gesture_new_tab')).toBe(true);
    expect(libOption.enableGestureParam('unknown_param')).toBe(false);
    libOption.setParam('gesture_new_tab', 'UD');
    expect(libOption.getParam('gesture_new_tab', '')).toBe('UD');
  });

  it('should ignore unknown keys in setParam and handle empty/unknown gesture checks', () => {
    setupStorageMock({});
    const libOption = new LibOption();
    libOption.setRawStorageData(null);

    expect(() => libOption.setParam('unknown_param', 'ignored')).not.toThrow();
    expect(libOption.getParam('unknown_param', 'fallback')).toBe('fallback');
    expect(libOption.isGestureAlreadyExist('')).toBe(false);
    expect(libOption.isGestureAlreadyExist(null)).toBe(false);
    expect(libOption.isGestureAlreadyExist(undefined)).toBe(false);
    expect(libOption.isGestureAlreadyExist('UUUU')).toBe(false);
  });
});

describe('LibOption - gestureHash synchronization', () => {
  it('should update gestureHash immediately when setParam changes a gesture', () => {
    setupStorageMock({});
    const libOption = new LibOption();
    libOption.setRawStorageData(
      JSON.stringify({
        gesture_close_tab: 'DR',
        gesture_close_tab_without_pinned: '',
      }),
    );
    expect(libOption.getGestureActionName('DR')).toBe('close_tab');

    libOption.setParam('gesture_close_tab', 'DL');
    expect(libOption.getGestureActionName('DR')).toBeNull();
    expect(libOption.getGestureActionName('DL')).toBe('close_tab');

    libOption.setParam('gesture_close_tab', '');
    expect(libOption.getGestureActionName('DL')).toBeNull();
  });

  it('should skip re-parsing identical data and invalidate cache on setParam', async () => {
    setupStorageMock({});
    const libOption = new LibOption();
    const raw = JSON.stringify({language: 'English', line_width: 5});

    expect(libOption.setRawStorageData(raw)).toBe(true);
    const firstInstance = libOption.optionsInstance;
    expect(libOption.setRawStorageData(raw)).toBe(false);
    expect(libOption.optionsInstance).toBe(firstInstance);

    libOption.setParam('line_width', 10);
    expect(libOption.storageData).toBeNull();
    expect(libOption.setRawStorageData(raw)).toBe(true);
    expect(libOption.getLineWidth()).toBe(5);

    libOption.setParam('line_width', 12);
    await libOption.save();
    expect(libOption.storageData).toBe(libOption.optionsInstance?.toJson());
    expect(libOption.setRawStorageData(libOption.storageData)).toBe(false);
  });
});
