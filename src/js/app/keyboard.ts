/**
 * キーボードの状態を管理する
 */
class Keyboard {
  /**
   * キーボードの入力状態を記録する配列
   */
  keyBuffer: {[key:string]: boolean};

  /**
   * @constructor
   */
  constructor() {
    this.keyBuffer = {};
  }

  /**
   * @return {string}
   */
  static get KEY_CTRL(): string {
    return 'Control';
  }

  /**
   * 現在の入力状態をリセットする
   * @return {Keyboard}
   */
  reset(): Keyboard {
    this.keyBuffer = {};
    return this;
  }

  /**
   * 指定したキーが押されているか判定する。 押されていたら true
   * @param {string} keyCode
   * @return {boolean}
   */
  isOn(keyCode: string): boolean {
    return Boolean(this.keyBuffer[keyCode]);
  }

  /**
   * キーを押された状態に設定する
   * @param {string} keyCode
   * @return {Keyboard}
   */
  setOn(keyCode: string): Keyboard {
    this.keyBuffer[keyCode] = true;

    return this;
  }

  /**
   * キーを離した状態に設定する
   * @param {string} keyCode
   * @return {Keyboard}
   */
  setOff(keyCode: string): Keyboard {
    this.keyBuffer[keyCode] = false;
    return this;
  }
}

export default Keyboard;
