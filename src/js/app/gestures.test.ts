import {
  GESTURE_DEFAULT_MAP,
  GESTURE_DEFINITIONS,
  GESTURE_ID_LIST,
  GESTURE_LABEL_MAP,
  toGestureActionCode,
  toGestureId,
} from './gestures';

describe('GESTURE_DEFINITIONS', () => {
  it('defines 28 unique gesture IDs and option keys', () => {
    const ids = GESTURE_DEFINITIONS.map((def) => def.id);
    const optionKeys = GESTURE_DEFINITIONS.map((def) => def.optionKey);

    expect(GESTURE_DEFINITIONS).toHaveLength(28);
    expect(new Set(ids).size).toBe(28);
    expect(new Set(optionKeys).size).toBe(28);
    expect(GESTURE_ID_LIST).toEqual(ids);
  });

  it('uses valid default gesture commands and non-empty labels', () => {
    for (const def of GESTURE_DEFINITIONS) {
      expect(def.defaultCommand).toMatch(/^[RDLU]*$/);
      expect(def.label.English.length).toBeGreaterThan(0);
      expect(def.label.Japanese.length).toBeGreaterThan(0);
    }
  });

  it('builds consistent default and label maps', () => {
    for (const def of GESTURE_DEFINITIONS) {
      expect(GESTURE_DEFAULT_MAP[def.id]).toBe(def.defaultCommand);
      expect(GESTURE_LABEL_MAP[def.id]).toEqual(def.label);
    }
    expect(GESTURE_DEFAULT_MAP.gesture_open_option).toBe('RDLU');
  });

  it('converts between gesture ID and action code consistently', () => {
    for (const def of GESTURE_DEFINITIONS) {
      const actionCode = toGestureActionCode(def.id);
      expect(toGestureId(actionCode)).toBe(def.id);
    }
    expect(toGestureActionCode('gesture_close_tab_without_pinned'))
      .toBe('close_tab_without_pinned');
    expect(toGestureId('restart')).toBe('gesture_restart');
  });
});
