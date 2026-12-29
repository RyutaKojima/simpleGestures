import {normalizeDisabledDomains} from '../../domain_matcher';
import {GESTURE_DEFAULT_MAP, GESTURE_DEFINITIONS, GestureId, LanguageCode} from '../../gestures';
import Command from '../Entities/Gestures/Command';

export const DEFAULT_OPTION_VALUES = {
  actionTextOn: true,
  colorCode: '#FF0000',
  commandTextOn: true,
  disabledDomains: [] as readonly string[],
  enabled: true,
  gestureDistance: 10,
  language: 'Japanese' as LanguageCode,
  lineWidth: 3,
  trailOn: true,
};

const COLOR_HEX_PATTERN = /^#([0-9a-fA-F]{3}){1,2}$/;
const MIN_LINE_WIDTH = 1;
const MAX_LINE_WIDTH = 50;
const MIN_GESTURE_DISTANCE = 5;
const MAX_GESTURE_DISTANCE = 100;

const parseBoolean = (raw: unknown, fallback: boolean): boolean =>
  typeof raw === 'boolean' ? raw : fallback;

const parseColorCode = (raw: unknown): string =>
  typeof raw === 'string' && COLOR_HEX_PATTERN.test(raw) ? raw : DEFAULT_OPTION_VALUES.colorCode;

const parseLanguage = (raw: unknown): LanguageCode =>
  raw === 'English' || raw === 'Japanese' ? raw : DEFAULT_OPTION_VALUES.language;

const getGesture = (value: Record<string, unknown>, id: GestureId): string => {
  const raw = value[id];
  return typeof raw === 'string' && Command.isValidCommand(raw) ? raw : GESTURE_DEFAULT_MAP[id];
};

const parseIntInRange = (
  raw: unknown,
  min: number,
  max: number,
  fallback: number,
): number => {
  const parsed = typeof raw === 'number'
    ? raw
    : typeof raw === 'string'
      ? parseInt(raw, 10)
      : NaN;
  const isValid = Number.isInteger(parsed) && parsed >= min && parsed <= max;
  return isValid ? parsed : fallback;
};

const parseLineWidth = (raw: unknown): number =>
  parseIntInRange(raw, MIN_LINE_WIDTH, MAX_LINE_WIDTH, DEFAULT_OPTION_VALUES.lineWidth);

const parseGestureDistance = (raw: unknown): number =>
  parseIntInRange(
    raw,
    MIN_GESTURE_DISTANCE,
    MAX_GESTURE_DISTANCE,
    DEFAULT_OPTION_VALUES.gestureDistance,
  );

/**
 * オプション設定ドメインオブジェクト
 */
class Option {
  public readonly enabled: boolean;
  public readonly disabledDomains: readonly string[];
  public readonly language: LanguageCode;
  public readonly colorCode: string;
  public readonly gestureDistance: number;
  public readonly lineWidth: number;
  public readonly commandTextOn: boolean;
  public readonly actionTextOn: boolean;
  public readonly trailOn: boolean;
  public readonly gestures: Readonly<Record<GestureId, string>>;

  /**
   * @param {Record<string, unknown>} value
   */
  constructor(value: Record<string, unknown> = {}) {
    const d = DEFAULT_OPTION_VALUES;
    this.enabled = parseBoolean(value.enabled, d.enabled);
    this.disabledDomains = normalizeDisabledDomains(value.disabled_domains);
    this.language = parseLanguage(value.language);
    this.colorCode = parseColorCode(value.color_code);
    this.gestureDistance = parseGestureDistance(value.gesture_distance);
    this.lineWidth = parseLineWidth(value.line_width);
    this.commandTextOn = parseBoolean(value.command_text_on, d.commandTextOn);
    this.actionTextOn = parseBoolean(value.action_text_on, d.actionTextOn);
    this.trailOn = parseBoolean(value.trail_on, d.trailOn);

    const gestures = {} as Record<GestureId, string>;
    for (const def of GESTURE_DEFINITIONS) {
      gestures[def.id] = getGesture(value, def.id);
    }
    this.gestures = gestures;
  }

  /**
   * 指定されたジェスチャ ID に対応するコマンド文字列を返す
   */
  public getGesture(id: GestureId): string {
    return this.gestures[id];
  }

  /**
   * @return {object}
   */
  public serialize(): Record<string, unknown> {
    const serialized: Record<string, unknown> = {
      action_text_on: this.actionTextOn,
      color_code: this.colorCode,
      command_text_on: this.commandTextOn,
      disabled_domains: [...this.disabledDomains],
      enabled: this.enabled,
      gesture_distance: this.gestureDistance,
      language: this.language,
      line_width: this.lineWidth,
      trail_on: this.trailOn,
    };
    for (const def of GESTURE_DEFINITIONS) {
      serialized[def.id] = this.gestures[def.id];
    }
    return serialized;
  }

  /**
   * @return {string}
   */
  public toJson(): string {
    return JSON.stringify(this.serialize());
  }
}

export default Option;
