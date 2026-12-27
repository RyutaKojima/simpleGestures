const getChromeLastError = (): Error | null => {
  const message = chrome.runtime?.lastError?.message;
  return message ? new Error(message) : null;
};

const settleChromeVoid = (resolve: () => void, reject: (reason: Error) => void): void => {
  const error = getChromeLastError();
  if (error) {
    reject(error);
    return;
  }
  resolve();
};

type ResolvedStorage =
  | { kind: 'chrome'; storage: chrome.storage.StorageArea }
  | { kind: 'local'; storage: Storage };

/**
 * ストレージ読み書きを抽象化するクラス
 */
export default class MyStorage {
  storageType: string;

  /**
   * @param {string} storageType
   */
  constructor(storageType: string) {
    this.storageType = storageType;
  }

  /**
   * @return {string}
   */
  static get LOCAL_STORAGE(): string {
    return 'localStorage';
  }

  /**
   * @return {string}
   */
  static get CHROME_STORAGE_LOCAL(): string {
    return 'chrome.storage.local';
  }

  /**
   * @return {string}
   */
  static get CHROME_STORAGE_SYNC(): string {
    return 'chrome.storage.sync';
  }

  /**
   * @return {ResolvedStorage | null}
   */
  private getStorage(): ResolvedStorage | null {
    switch (this.storageType) {
      case MyStorage.CHROME_STORAGE_LOCAL:
        return {kind: 'chrome', storage: chrome.storage.local};
      case MyStorage.CHROME_STORAGE_SYNC:
        return {kind: 'chrome', storage: chrome.storage.sync};
      case MyStorage.LOCAL_STORAGE:
        return {kind: 'local', storage: localStorage};
      default:
        console.error('error: invalid storageType');
        return null;
    }
  }

  /**
   * 戻り値のないストレージ操作（localStorage / chrome.storage）を共通化する
   */
  private runVoidOperation(
    onLocal: (storage: Storage) => void,
    onChrome: (storage: chrome.storage.StorageArea, done: () => void) => void,
    shouldSkip?: (resolved: ResolvedStorage) => boolean,
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      const resolved = this.getStorage();
      if (!resolved || shouldSkip?.(resolved)) {
        resolve();
        return;
      }

      if (resolved.kind === 'local') {
        onLocal(resolved.storage);
        resolve();
      } else {
        onChrome(resolved.storage, () => settleChromeVoid(resolve, reject));
      }
    });
  }

  /**
   * Removes all items from storage.
   */
  clear(): Promise<void> {
    return this.runVoidOperation(
      (storage) => storage.clear(),
      (storage, done) => storage.clear(done),
      (resolved) =>
        !('clear' in resolved.storage) || typeof resolved.storage.clear !== 'function',
    );
  }

  /**
   * 指定されたアイテム１件を削除する
   *
   * @param {string} key
   */
  remove(key: string): Promise<void> {
    return this.runVoidOperation(
      (storage) => storage.removeItem(key),
      (storage, done) => storage.remove(key, done),
    );
  }

  /**
   * @param {string} key
   * @return {Promise<string>}
   */
  load(key: string): Promise<string> {
    return new Promise((resolve, reject) => {
      const resolved = this.getStorage();
      if (!resolved) {
        reject(new Error('error'));
        return;
      }

      if (resolved.kind === 'local') {
        const loadData = resolved.storage.getItem(key);
        resolve(loadData || '');
      } else {
        resolved.storage.get(key, (value) => {
          const error = getChromeLastError();
          if (error) {
            reject(error);
            return;
          }
          resolve((value[key] as string) || '');
        });
      }
    });
  }

  /**
   * @param {string} key
   * @param {string} saveData
   */
  save(key: string, saveData: string): Promise<void> {
    return this.runVoidOperation(
      (storage) => storage.setItem(key, saveData),
      (storage, done) => storage.set({[key]: saveData}, done),
    );
  }
}
