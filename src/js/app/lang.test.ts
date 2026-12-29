import { GESTURE_ID_LIST } from './gestures';
import lang from './lang';

describe('lang', () => {
  it('should contain confirmOptionReset and UI prompt messages', () => {
    expect(lang.confirmOptionReset.English).toBe('Reset all settings. Is it OK?');
    expect(lang.confirmGestureReplace.English).toContain('{action}');
    expect(lang.confirmGestureReplace.Japanese).toContain('{action}');
    expect(lang.drawGesturePrompt.English).toHaveLength(2);
    expect(lang.drawGesturePrompt.Japanese).toHaveLength(2);
  });

  it('should contain gesture mappings for all gesture IDs and reset button label', () => {
    expect(lang.gesture.gesture_back).toEqual({
      English: 'Back',
      Japanese: '戻る',
    });
    for (const id of GESTURE_ID_LIST) {
      expect(lang.gesture[id]).toBeDefined();
    }
    expect(lang.exportOptionsSuccess.English).toBeTruthy();
    expect(lang.exportOptionsSuccess.Japanese).toBeTruthy();
    expect(lang.importOptionsInvalid.English).toBeTruthy();
    expect(lang.importOptionsInvalid.Japanese).toBeTruthy();
    expect(lang.importOptionsSuccess.English).toBeTruthy();
    expect(lang.importOptionsSuccess.Japanese).toBeTruthy();
    expect(lang.resetGestureButton.English).toContain('{action}');
    expect(lang.resetGestureButton.Japanese).toContain('{action}');
  });
});
