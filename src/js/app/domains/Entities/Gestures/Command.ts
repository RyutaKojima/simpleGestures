import {GestureDirection} from '../../../types/common';

const COMMAND_DISPLAY_MAP: Readonly<Record<GestureDirection, string>> = {
  D: '↓',
  L: '←',
  R: '→',
  U: '↑',
};

const OVERFLOW_COMMAND = '-'.repeat(14);

/**
 * 入力中のジェスチャコマンド列を管理する
 */
export default class Command {
  private gestureCommands = '';
  private gestureDisplay = '';

  /**
     * @return {number}
     */
  static get COMMAND_MAX_LENGTH(): number {
    return 14;
  }

  /**
     *
     */
  constructor() {
    this.clear();
  }

  /**
     * @return {this}
     */
  public clear(): this {
    this.gestureCommands = '';
    this.gestureDisplay = '';

    return this;
  }

  /**
     * @param {GestureDirection} newCommand
     * @return {this}
     */
  public add(newCommand: GestureDirection): this {
    if (newCommand === this.latestCommand()) {
      return this;
    }

    if (this.gestureCommands.length < Command.COMMAND_MAX_LENGTH) {
      this.gestureCommands += newCommand;
      this.gestureDisplay += COMMAND_DISPLAY_MAP[newCommand];
    } else {
      this.gestureCommands = OVERFLOW_COMMAND;
      this.gestureDisplay = OVERFLOW_COMMAND;
    }

    return this;
  }


  /**
     * @return {string|null}
     */
  private latestCommand(): string|null {
    if (this.gestureCommands.length === 0) {
      return null;
    }
    return this.gestureCommands[this.gestureCommands.length - 1];
  }

  /**
     * @return {string}
     */
  public get rawString(): string {
    return this.gestureCommands;
  }

  /**
     * @return {string}
     */
  public get displayString(): string {
    return this.gestureDisplay;
  }

  /**
     * ジェスチャコマンドを矢印表記に変換して返す D=>↓、U=>↑...
     * @param {string} commandString
     * @return {string}
     */
  public static replaceCommandToDisplay(commandString: string): string {
    if (!commandString) {
      return '';
    }

    return commandString.replace(
      /[RDLU]/g,
      (char) => COMMAND_DISPLAY_MAP[char as GestureDirection],
    );
  }

  /**
     * ジェスチャコマンド文字列が上限長以内の有効な方向文字（R/D/L/U）のみで構成されているか判定する
     * @param {string} commandString
     * @return {boolean}
     */
  public static isValidCommand(commandString: string): boolean {
    return (
      commandString.length <= Command.COMMAND_MAX_LENGTH &&
      /^[RDLU]*$/.test(commandString)
    );
  }
}
