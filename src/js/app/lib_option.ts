import Option, {DEFAULT_OPTION_VALUES} from './domains/ValueObjects/option';
import {
  GESTURE_DEFINITIONS,
  GESTURE_ID_LIST,
  GestureId,
  LanguageCode,
  toGestureActionCode,
} from './gestures';
import MyStorage from './storage';

const snakeToCamel = (value: string): string =>
  value.replace(/_+([a-zA-Z0-9])/g, (_, char: string) => char.toUpperCase());

/**
 * オプション情報管理
 */
class LibOption {
  readonly LOCAL_STORAGE_KEY: string;
  readonly OPTION_ID_LIST: string[];
  readonly GESTURE_ID_LIST: readonly string[];
  readonly storage: MyStorage;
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
      'gesture_distance',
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
    let loadedData: string | null = null;
    try {
      loadedData = await this.storage.load(this.LOCAL_STORAGE_KEY);
    } finally {
      this.setRawStorageData(loadedData);
    }
  }

  /**
   * 永続化データを設定（同一文字列かつ初期化済みの場合は再パースをスキップし false を返す）
   * @param {string | null} rawStorageData
   * @return {boolean}
   */
  setRawStorageData(rawStorageData: string | null): boolean {
    if (this.optionsInstance !== null && this.storageData === rawStorageData) {
      return false;
    }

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

    this.rebuildGestureHash();
    return true;
  }

  /**
   * ジェスチャコマンドからアクション名への逆引きマップを再構築する
   */
  private rebuildGestureHash(): void {
    this.gestureHash = {};
    GESTURE_DEFINITIONS.forEach((def) => {
      const command = this.optionsInstance?.getGesture(def.id) ?? '';
      if (command) {
        this.gestureHash[command] = toGestureActionCode(def.id);
      }
    });
  }

  /**
   * オプションオブジェクトに存在する camelCase キーを返す（存在しなければ null）
   *
   * @param {string} paramName
   * @return {string | null}
   */
  private resolveOptionKey(paramName: string): string | null {
    const camelParamName = snakeToCamel(paramName);
    if (
      this.optionsInstance !== null &&
      Object.prototype.hasOwnProperty.call(this.optionsInstance, camelParamName)
    ) {
      return camelParamName;
    }
    return null;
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
    return this.resolveOptionKey(paramName) !== null;
  }

  /**
   * 設定パラメータ値を取得
   *
   * @param {string} paramName
   * @param {T} defaultValue
   * @return {T}
   */
  getParam<T>(paramName: string, defaultValue: T): T {
    if (this.optionsInstance !== null && this.enableGestureParam(paramName)) {
      return this.optionsInstance.getGesture(paramName as GestureId) as unknown as T;
    }
    const camelParamName = this.resolveOptionKey(paramName);
    if (camelParamName !== null) {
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
      this.storageData = null;
      this.rebuildGestureHash();
    }
  }

  /**
   * コマンドからジェスチャ名を取得
   *
   * @param {string} command
   * @return {null|string}
   */
  getGestureActionName(command: string): null | string {
    if (Object.prototype.hasOwnProperty.call(this.gestureHash, command)) {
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
   * 無効化するドメイン一覧を返す
   * @return {readonly string[]}
   */
  getDisabledDomains(): readonly string[] {
    return this.optionsInstance?.disabledDomains ?? DEFAULT_OPTION_VALUES.disabledDomains;
  }

  /**
   * 言語設定を返す
   * @return {'Japanese'|'English'}
   */
  getLanguage(): LanguageCode {
    return this.optionsInstance?.language ?? DEFAULT_OPTION_VALUES.language;
  }

  /**
   * ジェスチャ軌跡/コマンド/アクションの表示色を返す
   *
   * @return {string}
   */
  getColorCode(): string {
    return this.optionsInstance?.colorCode ?? DEFAULT_OPTION_VALUES.colorCode;
  }

  /**
   * ジェスチャの認識開始距離(px)を返す
   * @return {number}
   */
  getGestureDistance(): number {
    return this.optionsInstance?.gestureDistance ?? DEFAULT_OPTION_VALUES.gestureDistance;
  }

  /**
   * ジェスチャ軌跡の太さを返す
   * @return {number}
   */
  getLineWidth(): number {
    return this.optionsInstance?.lineWidth ?? DEFAULT_OPTION_VALUES.lineWidth;
  }

  /**
   * コマンドを表示するか？
   *
   * @return {boolean}
   */
  isCommandTextOn(): boolean {
    return this.optionsInstance?.commandTextOn ?? DEFAULT_OPTION_VALUES.commandTextOn;
  }

  /**
   * アクションを表示するか？
   *
   * @return {boolean}
   */
  isActionTextOn(): boolean {
    return this.optionsInstance?.actionTextOn ?? DEFAULT_OPTION_VALUES.actionTextOn;
  }

  /**
   * ジェスチャ軌跡を表示するか？
   *
   * @return {boolean}
   */
  isTrailOn(): boolean {
    return this.optionsInstance?.trailOn ?? DEFAULT_OPTION_VALUES.trailOn;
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
    return GESTURE_DEFINITIONS.find(
      (def) => this.optionsInstance?.getGesture(def.id) === gesture,
    )?.id ?? false;
  }

  /**
   * 現在の設定をプレーンオブジェクトとして返す
   * @return {Record<string, unknown>}
   */
  serialize(): Record<string, unknown> {
    return this.optionsInstance ? this.optionsInstance.serialize() : new Option().serialize();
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
    this.storageData = saveRawData;
  }
}

export default LibOption;
