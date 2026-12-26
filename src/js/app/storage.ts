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
   * @return {chrome.storage.StorageArea | Storage | null}
   */
  private getStorage(): chrome.storage.StorageArea | Storage | null {
    switch (this.storageType) {
      case MyStorage.CHROME_STORAGE_LOCAL:
        return chrome.storage.local;
      case MyStorage.CHROME_STORAGE_SYNC:
        return chrome.storage.sync;
      case MyStorage.LOCAL_STORAGE:
        return localStorage;
      default:
        console.error('error: invalid storageType');
        return null;
    }
  }

  /**
   * Removes all items from storage.
   */
  clear(): Promise<void> {
    return new Promise((resolve, reject) => {
      const storage = this.getStorage();
      if (!storage || !('clear' in storage) || typeof storage.clear !== 'function') {
        resolve();
        return;
      }

      if (this.storageType === MyStorage.LOCAL_STORAGE) {
        (storage as Storage).clear();
        resolve();
      } else {
        (storage as chrome.storage.StorageArea).clear(() => settleChromeVoid(resolve, reject));
      }
    });
  }

  /**
   * 指定されたアイテム１件を削除する
   *
   * @param {string} key
   */
  remove(key: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const storage = this.getStorage();
      if (!storage) {
        resolve();
        return;
      }

      if (this.storageType === MyStorage.LOCAL_STORAGE) {
        (storage as Storage).removeItem(key);
        resolve();
      } else {
        (storage as chrome.storage.StorageArea).remove(
          key,
          () => settleChromeVoid(resolve, reject),
        );
      }
    });
  }

  /**
   * @param {string} key
   * @return {Promise<string>}
   */
  load(key: string): Promise<string> {
    return new Promise((resolve, reject) => {
      const storage = this.getStorage();
      if (!storage) {
        reject(new Error('error'));
        return;
      }

      if (this.storageType === MyStorage.LOCAL_STORAGE) {
        const loadData = (storage as Storage).getItem(key);
        resolve(loadData || '');
      } else {
        (storage as chrome.storage.StorageArea).get(key, (value) => {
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
    return new Promise((resolve, reject) => {
      const storage = this.getStorage();
      if (!storage) {
        resolve();
        return;
      }

      if (this.storageType === MyStorage.LOCAL_STORAGE) {
        (storage as Storage).setItem(key, saveData);
        resolve();
      } else {
        const saveParam: { [key: string]: string } = {
          [key]: saveData,
        };
        (storage as chrome.storage.StorageArea).set(
          saveParam,
          () => settleChromeVoid(resolve, reject),
        );
      }
    });
  }
}
