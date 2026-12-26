import Option, {DEFAULT_OPTION_VALUES} from './domains/ValueObjects/option';
import {GESTURE_ID_LIST, LanguageCode} from './gestures';
import MyStorage from './storage';

const snakeToCamel = (value: string): string =>
  value.replace(/_+([a-zA-Z0-9])/g, (_, char: string) => char.toUpperCase());

/**
 * オプション情報管理
 */
class LibOption {
  LOCAL_STORAGE_KEY: string;
  OPTION_ID_LIST: string[];
  GESTURE_ID_LIST: string[];
  storage: MyStorage;
  storageData: string | null;
  optionsInstance: Option | null;
  gestureHash: {
    [key: string]: string;
  };

  /**
   * @constructor
   */
  constructor() {
    /**
     * ローカル領域に保存するときのキー
     * @const
     */
    this.LOCAL_STORAGE_KEY = 'options';

    this.storage = new MyStorage(MyStorage.CHROME_STORAGE_LOCAL);

    /**
     * @const
     */
    this.OPTION_ID_LIST = [
      'color_code',
      'line_width',
    ];

    /**
     * @const
     */
    this.GESTURE_ID_LIST = [...GESTURE_ID_LIST];

    this.storageData = null;
    this.optionsInstance = null;
    this.gestureHash = {};
  }

  /**
   * 設定のリセット
   */
  async reset(): Promise<void> {
    await this.storage.clear();
    await this.load();
  }

  /**
   * 永続化データを読み込み
   */
  async load(): Promise<void> {
    try {
      this.storageData = await this.storage.load(this.LOCAL_STORAGE_KEY);
    } catch (e) {
      this.storageData = null;
      throw e;
    } finally {
      this.setRawStorageData(this.storageData);
    }
  }

  // noinspection JSUnusedGlobalSymbols
  /**
   * 永続化したデータのままを取得
   * @return {null|string}
   */
  getRawStorageData(): null | string {
    return this.storageData;
  }

  /**
   * 永続化データを設定
   * @param {string | null} rawStorageData
   */
  setRawStorageData(rawStorageData: string | null): void {
    this.storageData = rawStorageData;

    if (!this.storageData || !this.storageData.trim()) {
      this.optionsInstance = new Option({});
    } else {
      try {
        this.optionsInstance = new Option(JSON.parse(this.storageData));
      } catch {
        this.optionsInstance = new Option({});
      }
    }

    this.gestureHash = {};
    this.GESTURE_ID_LIST.forEach((key) => {
      const command: string = this.getParam(key, '');
      const action: string = key.replace('gesture_', '');
      if (command) {
        // cut "gesture_" prefix
        this.gestureHash[command] = action;
      }
    });
  }

  /**
   * ジェスチャ名が存在するかを確認
   *
   * @param {string} paramName
   * @return {boolean}
   */
  enableGestureParam(paramName: string): boolean {
    return this.GESTURE_ID_LIST.includes(paramName);
  }

  /**
   * オプション設定値が存在するか確認
   *
   * @param {string} paramName
   * @return {boolean}
   */
  paramExists(paramName: string): boolean {
    const camelParamName = snakeToCamel(paramName);
    return (
      this.optionsInstance !== null &&
      Object.prototype.hasOwnProperty.call(this.optionsInstance, camelParamName)
    );
  }

  /**
   * 設定パラメータ値を取得
   *
   * @param {string} paramName
   * @param {T} defaultValue
   * @return {T}
   */
  getParam<T>(paramName: string, defaultValue: T): T {
    const camelParamName = snakeToCamel(paramName);
    if (
      this.optionsInstance !== null &&
      Object.prototype.hasOwnProperty.call(this.optionsInstance, camelParamName)
    ) {
      const record = this.optionsInstance as unknown as Record<string, unknown>;
      return record[camelParamName] as T;
    }
    return defaultValue;
  }

  /**
   * 設定パラメータ値を設定
   *
   * @param {string} paramName
   * @param {unknown} value
   */
  setParam(paramName: string, value: unknown): void {
    if (this.paramExists(paramName) || this.enableGestureParam(paramName)) {
      const current = this.optionsInstance ? this.optionsInstance.serialize() : {};
      this.optionsInstance = new Option({...current, [paramName]: value});
    }
  }

  /**
   * コマンドからジェスチャ名を取得
   *
   * @param {string} command
   * @return {null|string}
   */
  getGestureActionName(command: string): null | string {
    if (this.gestureHash && Object.prototype.hasOwnProperty.call(this.gestureHash, command)) {
      return this.gestureHash[command];
    }

    return null;
  }

  /**
   * 現在の端末でこのプラグインを利用するか？
   * @return {boolean}
   */
  getEnabled(): boolean {
    return this.optionsInstance?.enabled ?? false;
  }

  /**
   * 言語設定が「日本語」か？
   * @return {boolean}
   */
  isJapanese(): boolean {
    return this.getLanguage() === 'Japanese';
  }

  // noinspection JSUnusedGlobalSymbols
  /**
   * 言語設定が「英語」か？
   *
   * @return {boolean}
   */
  isEnglish(): boolean {
    return this.getLanguage() === 'English';
  }

  /**
   * 言語設定を返す
   * @return {'Japanese'|'English'}
   */
  getLanguage(): LanguageCode {
    return this.getParam('language', DEFAULT_OPTION_VALUES.language);
  }

  /**
   * ジェスチャ軌跡/コマンド/アクションの表示色を返す
   *
   * @return {string}
   */
  getColorCode(): string {
    return this.getParam('color_code', DEFAULT_OPTION_VALUES.colorCode);
  }

  /**
   * ジェスチャ軌跡の太さを返す
   * @return {number}
   */
  getLineWidth(): number {
    return this.getParam('line_width', DEFAULT_OPTION_VALUES.lineWidth);
  }

  /**
   * コマンドを表示するか？
   *
   * @return {boolean}
   */
  isCommandTextOn(): boolean {
    return this.getParam('command_text_on', DEFAULT_OPTION_VALUES.commandTextOn);
  }

  /**
   * アクションを表示するか？
   *
   * @return {boolean}
   */
  isActionTextOn(): boolean {
    return this.getParam('action_text_on', DEFAULT_OPTION_VALUES.actionTextOn);
  }

  /**
   * ジェスチャ軌跡を表示するか？
   *
   * @return {boolean}
   */
  isTrailOn(): boolean {
    return this.getParam('trail_on', DEFAULT_OPTION_VALUES.trailOn);
  }

  /**
   * すでに同じジェスチャが何かのアクションに設定されている
   *
   * @param {string|null|undefined} gesture
   * @return {false|string}
   */
  isGestureAlreadyExist(gesture: string | null | undefined): false | string {
    if (!gesture) {
      return false;
    }
    let actionName: string | false = false;

    this.GESTURE_ID_LIST.forEach((key: string) => {
      const setText = this.getParam(key, '');

      if (gesture === setText) {
        actionName = key;
      }
    });

    return actionName;
  }

  /**
   * 永続化する
   */
  async save(): Promise<void> {
    if (!this.optionsInstance) {
      return;
    }
    const saveRawData: string = this.optionsInstance.toJson();
    await this.storage.save(this.LOCAL_STORAGE_KEY, saveRawData);
  }
}

export default LibOption;
