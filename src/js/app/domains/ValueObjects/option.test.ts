import Option from './option';

describe('Option', () => {
  it('should initialize with default values when empty object is passed', () => {
    const opt = new Option({});

    expect(opt.enabled).toBe(true);
    expect(opt.language).toBe('Japanese');
    expect(opt.colorCode).toBe('#FF0000');
    expect(opt.lineWidth).toBe(3);
    expect(opt.commandTextOn).toBe(true);
    expect(opt.actionTextOn).toBe(true);
    expect(opt.trailOn).toBe(true);
    expect(opt.getGesture('gesture_close_tab_without_pinned')).toBe('DR');
    expect(opt.getGesture('gesture_new_tab')).toBe('D');
    expect(opt.getGesture('gesture_reload')).toBe('DU');
  });

  it('should override defaults and serialize to JSON', () => {
    const opt = new Option({
      action_text_on: false,
      color_code: '#00FF00',
      command_text_on: false,
      enabled: false,
      gesture_close_tab: 'D',
      language: 'English',
      line_width: 5,
      trail_on: false,
    });

    expect(opt.enabled).toBe(false);
    expect(opt.language).toBe('English');
    expect(opt.colorCode).toBe('#00FF00');

    const serialized = opt.serialize();
    expect(serialized).toHaveProperty('enabled', false);
    expect(opt.toJson()).toBe(JSON.stringify(serialized));
  });

  it('should fallback to default values for invalid inputs', () => {
    const opt = new Option({
      color_code: 'invalid_color',
      enabled: 'not_a_boolean',
      gesture_close_tab_without_pinned: 'INVALID_COMMAND_123',
      gesture_new_tab: '<script>alert(1)</script>',
      language: 'Spanish',
      line_width: -5,
    });
    expect(opt.colorCode).toBe('#FF0000');
    expect(opt.lineWidth).toBe(3);
    expect(opt.enabled).toBe(true);
    expect(opt.language).toBe('Japanese');
    expect(opt.gestures.gesture_new_tab).toBe('D');
    expect(opt.getGesture('gesture_close_tab_without_pinned')).toBe('DR');

    const validShortHex = new Option({ color_code: '#abc', line_width: '10' });
    expect(validShortHex.colorCode).toBe('#abc');
    expect(validShortHex.lineWidth).toBe(10);
  });
});

describe('Option - defaults and line_width boundaries', () => {
  it('should initialize defaults with no args and validate line_width boundaries', () => {
    const defaultOpt = new Option();
    expect(defaultOpt.enabled).toBe(true);
    expect(defaultOpt.lineWidth).toBe(3);

    expect(new Option({ line_width: 1 }).lineWidth).toBe(1);
    expect(new Option({ line_width: 50 }).lineWidth).toBe(50);
    expect(new Option({ line_width: 0 }).lineWidth).toBe(3);
    expect(new Option({ line_width: 51 }).lineWidth).toBe(3);
    expect(new Option({ line_width: 1.5 }).lineWidth).toBe(3);
    expect(new Option({ line_width: {} }).lineWidth).toBe(3);
  });

  it('should handle gesture_reload_without_cache default, override, and serialization', () => {
    expect(new Option().getGesture('gesture_reload_without_cache')).toBe('');

    const opt = new Option({ gesture_reload_without_cache: 'UD' });
    expect(opt.getGesture('gesture_reload_without_cache')).toBe('UD');
    expect(opt.serialize()).toHaveProperty('gesture_reload_without_cache', 'UD');
  });

  it('should validate disabled_domains and gesture_distance boundaries', () => {
    const defaultOpt = new Option();
    expect(defaultOpt.disabledDomains).toEqual([]);
    expect(defaultOpt.gestureDistance).toBe(10);

    expect(new Option({ gesture_distance: 5 }).gestureDistance).toBe(5);
    expect(new Option({ gesture_distance: 100 }).gestureDistance).toBe(100);
    expect(new Option({ gesture_distance: 4 }).gestureDistance).toBe(10);
    expect(new Option({ gesture_distance: 101 }).gestureDistance).toBe(10);
    expect(new Option({ gesture_distance: 12.5 }).gestureDistance).toBe(10);
    expect(new Option({ gesture_distance: 'abc' }).gestureDistance).toBe(10);

    const opt = new Option({
      disabled_domains: 'Example.com\n*.example.org\nexample.com\ninvalid domain',
      gesture_distance: '25',
    });
    expect(opt.disabledDomains).toEqual(['example.com', '*.example.org']);
    expect(opt.gestureDistance).toBe(25);
    expect(opt.serialize()).toMatchObject({
      disabled_domains: ['example.com', '*.example.org'],
      gesture_distance: 25,
    });
  });
});
