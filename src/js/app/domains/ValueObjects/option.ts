import {GESTURE_DEFAULT_MAP, GestureId, LanguageCode} from '../../gestures';

export const DEFAULT_OPTION_VALUES = {
  actionTextOn: true,
  colorCode: '#FF0000',
  commandTextOn: true,
  enabled: true,
  language: 'Japanese' as LanguageCode,
  lineWidth: 3,
  trailOn: true,
};

const getGesture = (value: Record<string, unknown>, id: GestureId): string => {
  const raw = value[id];
  return typeof raw === 'string' && /^[RDLU]*$/.test(raw) ? raw : GESTURE_DEFAULT_MAP[id];
};

const parseLineWidth = (raw: unknown): number => {
  const parsed = typeof raw === 'number'
    ? raw
    : typeof raw === 'string'
      ? parseInt(raw, 10)
      : NaN;
  const isValid = Number.isInteger(parsed) && parsed >= 1 && parsed <= 50;
  return isValid ? parsed : DEFAULT_OPTION_VALUES.lineWidth;
};

/**
 * オプション設定ドメインオブジェクト
 */
class Option {
  public readonly enabled: boolean;
  public readonly language: LanguageCode;
  public readonly colorCode: string;
  public readonly lineWidth: number;
  public readonly commandTextOn: boolean;
  public readonly actionTextOn: boolean;
  public readonly trailOn: boolean;

  public readonly gestureCloseTab: string;
  public readonly gestureCloseTabWithoutPinned: string;
  public readonly gestureNewTab: string;
  public readonly gestureNewTabBackground: string;
  public readonly gestureDuplicateTab: string;
  public readonly gesturePinTab: string;
  public readonly gestureReload: string;
  public readonly gestureForward: string;
  public readonly gestureBack: string;
  public readonly gestureScrollTop: string;
  public readonly gestureScrollBottom: string;
  public readonly gestureLastTab: string;
  public readonly gestureReloadAll: string;
  public readonly gestureNextTab: string;
  public readonly gesturePrevTab: string;
  public readonly gestureCloseRightTabWithoutPinned: string;
  public readonly gestureCloseRightTab: string;
  public readonly gestureCloseLeftTabWithoutPinned: string;
  public readonly gestureCloseLeftTab: string;
  public readonly gestureCloseAllBackground: string;
  public readonly gestureCloseAll: string;
  public readonly gestureOpenOption: string;
  public readonly gestureOpenExtension: string;
  public readonly gestureWindowMaximize: string;
  public readonly gestureWindowMinimize: string;
  public readonly gestureWindowNormalize: string;

  /**
   * @param {Record<string, unknown>} value
   */
  constructor(value: Record<string, unknown> = {}) {
    const d = DEFAULT_OPTION_VALUES;
    const isHex = typeof value.color_code === 'string' && /^#([0-9a-fA-F]{3}){1,2}$/.test(
      value.color_code,
    );
    this.enabled = typeof value.enabled === 'boolean' ? value.enabled : d.enabled;
    this.language =
      value.language === 'English' || value.language === 'Japanese' ? value.language : d.language;
    this.colorCode = isHex ? (value.color_code as string) : d.colorCode;
    this.lineWidth = parseLineWidth(value.line_width);
    this.commandTextOn =
      typeof value.command_text_on === 'boolean' ? value.command_text_on : d.commandTextOn;
    this.actionTextOn =
      typeof value.action_text_on === 'boolean' ? value.action_text_on : d.actionTextOn;
    this.trailOn = typeof value.trail_on === 'boolean' ? value.trail_on : d.trailOn;

    this.gestureCloseTab = getGesture(value, 'gesture_close_tab');
    this.gestureCloseTabWithoutPinned = getGesture(value, 'gesture_close_tab_without_pinned');
    this.gestureNewTab = getGesture(value, 'gesture_new_tab');
    this.gestureNewTabBackground = getGesture(value, 'gesture_new_tab_background');
    this.gestureDuplicateTab = getGesture(value, 'gesture_duplicate_tab');
    this.gesturePinTab = getGesture(value, 'gesture_pin_tab');
    this.gestureReload = getGesture(value, 'gesture_reload');
    this.gestureForward = getGesture(value, 'gesture_forward');
    this.gestureBack = getGesture(value, 'gesture_back');
    this.gestureScrollTop = getGesture(value, 'gesture_scroll_top');
    this.gestureScrollBottom = getGesture(value, 'gesture_scroll_bottom');
    this.gestureLastTab = getGesture(value, 'gesture_last_tab');
    this.gestureReloadAll = getGesture(value, 'gesture_reload_all');
    this.gestureNextTab = getGesture(value, 'gesture_next_tab');
    this.gesturePrevTab = getGesture(value, 'gesture_prev_tab');
    this.gestureCloseRightTabWithoutPinned = getGesture(
      value,
      'gesture_close_right_tab_without_pinned',
    );
    this.gestureCloseRightTab = getGesture(value, 'gesture_close_right_tab');
    this.gestureCloseLeftTabWithoutPinned = getGesture(
      value,
      'gesture_close_left_tab_without_pinned',
    );
    this.gestureCloseLeftTab = getGesture(value, 'gesture_close_left_tab');
    this.gestureCloseAllBackground = getGesture(value, 'gesture_close_all_background');
    this.gestureCloseAll = getGesture(value, 'gesture_close_all');
    this.gestureOpenOption = getGesture(value, 'gesture_open_option');
    this.gestureOpenExtension = getGesture(value, 'gesture_open_extension');
    this.gestureWindowMaximize = getGesture(value, 'gesture_window_maximize');
    this.gestureWindowMinimize = getGesture(value, 'gesture_window_minimize');
    this.gestureWindowNormalize = getGesture(value, 'gesture_window_normalize');
  }

  /**
   * @return {object}
   */
  public serialize(): Record<string, unknown> {
    return {
      action_text_on: this.actionTextOn,
      color_code: this.colorCode,
      command_text_on: this.commandTextOn,
      enabled: this.enabled,
      gesture_back: this.gestureBack,
      gesture_close_all: this.gestureCloseAll,
      gesture_close_all_background: this.gestureCloseAllBackground,

      gesture_close_left_tab: this.gestureCloseLeftTab,
      gesture_close_left_tab_without_pinned: this.gestureCloseLeftTabWithoutPinned,
      gesture_close_right_tab: this.gestureCloseRightTab,
      gesture_close_right_tab_without_pinned: this.gestureCloseRightTabWithoutPinned,
      gesture_close_tab: this.gestureCloseTab,
      gesture_close_tab_without_pinned: this.gestureCloseTabWithoutPinned,
      gesture_duplicate_tab: this.gestureDuplicateTab,
      gesture_forward: this.gestureForward,
      gesture_last_tab: this.gestureLastTab,
      gesture_new_tab: this.gestureNewTab,
      gesture_new_tab_background: this.gestureNewTabBackground,
      gesture_next_tab: this.gestureNextTab,
      gesture_open_extension: this.gestureOpenExtension,
      gesture_open_option: this.gestureOpenOption,
      gesture_pin_tab: this.gesturePinTab,
      gesture_prev_tab: this.gesturePrevTab,
      gesture_reload: this.gestureReload,
      gesture_reload_all: this.gestureReloadAll,
      gesture_scroll_bottom: this.gestureScrollBottom,
      gesture_scroll_top: this.gestureScrollTop,
      gesture_window_maximize: this.gestureWindowMaximize,
      gesture_window_minimize: this.gestureWindowMinimize,
      gesture_window_normalize: this.gestureWindowNormalize,

      language: this.language,
      line_width: this.lineWidth,
      trail_on: this.trailOn,
    };
  }

  /**
   * @return {string}
   */
  public toJson(): string {
    return JSON.stringify(this.serialize());
  }
}

export default Option;
