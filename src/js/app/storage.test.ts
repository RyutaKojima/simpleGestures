import MyStorage from './storage';

const createAreaMock = (store: { [key: string]: string }) => ({
  clear: jest.fn((cb?: () => void) => {
    Object.keys(store).forEach((k) => delete store[k]);
    cb?.();
  }),
  get: jest.fn(
    (key: string, cb: (result: { [key: string]: string }) => void) => {
      cb({[key]: store[key] || ''});
    },
  ),
  remove: jest.fn((key: string, cb?: () => void) => {
    delete store[key];
    cb?.();
  }),
  set: jest.fn((data: { [key: string]: string }, cb?: () => void) => {
    Object.assign(store, data);
    cb?.();
  }),
});

const setupChromeStorageMock = (
  localStorageMock: { [key: string]: string },
  lastError?: { message: string },
): void => {
  globalThis.chrome = {
    runtime: {lastError},
    storage: {
      local: createAreaMock(localStorageMock),
      sync: createAreaMock(localStorageMock),
    },
  } as unknown as typeof chrome;
};

describe('MyStorage - LOCAL_STORAGE', () => {
  let localStorageMock: { [key: string]: string };

  beforeEach(() => {
    localStorageMock = {};
    Object.defineProperty(window, 'localStorage', {
      value: {
        clear: jest.fn(() => {
          localStorageMock = {};
        }),
        getItem: jest.fn((key: string) => localStorageMock[key] || null),
        removeItem: jest.fn((key: string) => {
          delete localStorageMock[key];
        }),
        setItem: jest.fn((key: string, val: string) => {
          localStorageMock[key] = val;
        }),
      },
      writable: true,
    });
  });

  it('should save, load, remove and clear data in localStorage', async () => {
    const storage = new MyStorage(MyStorage.LOCAL_STORAGE);

    await storage.save('testKey', 'testVal');
    expect(await storage.load('testKey')).toBe('testVal');

    await storage.remove('testKey');
    expect(await storage.load('testKey')).toBe('');

    await storage.save('testKey', 'testVal');
    await storage.clear();
    expect(await storage.load('testKey')).toBe('');
  });
});

describe('MyStorage - CHROME_STORAGE_LOCAL and SYNC', () => {
  let localStorageMock: { [key: string]: string };

  beforeEach(() => {
    localStorageMock = {};
    setupChromeStorageMock(localStorageMock);
  });

  it('should save, load, remove, and clear in chrome.storage.local', async () => {
    const local = new MyStorage(MyStorage.CHROME_STORAGE_LOCAL);
    await local.save('key1', 'val1');
    expect(await local.load('key1')).toBe('val1');

    await local.remove('key1');
    expect(chrome.storage.local.remove).toHaveBeenCalledWith('key1', expect.any(Function));

    await local.clear();
    expect(chrome.storage.local.clear).toHaveBeenCalled();
  });

  it('should save and load in chrome.storage.sync', async () => {
    const sync = new MyStorage(MyStorage.CHROME_STORAGE_SYNC);
    await sync.save('syncKey', 'syncVal');
    expect(await sync.load('syncKey')).toBe('syncVal');
  });
});

describe('MyStorage - error and guard cases', () => {
  it('should handle invalid storageType safely and reject load', async () => {
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
    const storage = new MyStorage('invalid');

    await storage.save('key', 'val');
    await storage.remove('key');
    await storage.clear();
    await expect(storage.load('key')).rejects.toThrow('error');
    consoleSpy.mockRestore();
  });

  it('should safely skip clear when storage has no clear method', async () => {
    globalThis.chrome = {
      storage: {local: {}},
    } as unknown as typeof chrome;
    const storage = new MyStorage(MyStorage.CHROME_STORAGE_LOCAL);

    await expect(storage.clear()).resolves.toBeUndefined();
  });

  it('should reject operations when chrome.runtime.lastError is set', async () => {
    setupChromeStorageMock({}, {message: 'storage failure'});
    const local = new MyStorage(MyStorage.CHROME_STORAGE_LOCAL);

    await expect(local.load('k')).rejects.toThrow('storage failure');
    await expect(local.save('k', 'v')).rejects.toThrow('storage failure');
    await expect(local.remove('k')).rejects.toThrow('storage failure');
    await expect(local.clear()).rejects.toThrow('storage failure');
  });
});
