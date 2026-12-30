import LibOption from '../../lib_option';
import MousePoint from '../ValueObjects/MousePoint';
import InputGesture from './InputGesture';

describe('InputGesture', () => {
  let inputGesture: InputGesture;

  beforeEach(() => {
    inputGesture = new InputGesture();
  });

  it('should initialize with clear state and set link URL', () => {
    expect(inputGesture.isUpdateLine).toBe(false);
    expect(inputGesture.linkUrl).toBeNull();
    expect(inputGesture.latestConfirmedPoint).toBeNull();
    expect(inputGesture.trackingPoints).toEqual([]);
    expect(inputGesture.gestureActionCode).toBeNull();

    inputGesture.setLinkUrl('https://example.com');
    expect(inputGesture.linkUrl).toBe('https://example.com');
  });

  it('should add points and update tracking points', () => {
    const p1 = new MousePoint(0, 0);
    inputGesture.addPoint(p1);

    expect(inputGesture.latestConfirmedPoint).toBe(p1);
    expect(inputGesture.trackingPoints).toEqual([p1]);
    expect(inputGesture.isUpdateLine).toBe(false);

    const p2 = new MousePoint(5, 0);
    inputGesture.addPoint(p2);
    expect(inputGesture.isUpdateLine).toBe(false);

    const p3 = new MousePoint(20, 0);
    inputGesture.addPoint(p3);
    expect(inputGesture.isUpdateLine).toBe(true);
    expect(inputGesture.latestConfirmedPoint).toBe(p3);
    expect(inputGesture.gestureCommands.rawString).toBe('R');
  });

  it('should calculate newLineFrom, newLineTo and update action code', () => {
    const p1 = new MousePoint(0, 0);
    inputGesture.addPoint(p1);
    const p2 = new MousePoint(20, 0);
    inputGesture.addPoint(p2);

    expect(inputGesture.newLineFrom).toEqual(p1);
    expect(inputGesture.newLineTo).toEqual(p2);

    const option = new LibOption();
    option.setRawStorageData(
      JSON.stringify({ gesture_close_tab: 'R', gesture_forward: '' }),
    );

    inputGesture.updateAction(option);
    expect(inputGesture.gestureActionCode).toBe('close_tab');
    expect(inputGesture.gestureActionName(option)).not.toBe('');
  });
});

describe('InputGesture - boundary cases', () => {
  it('should return origin points and empty action name for fewer than two points', () => {
    const inputGesture = new InputGesture();
    const option = new LibOption();
    option.setRawStorageData(null);

    expect(inputGesture.newLineFrom).toEqual(new MousePoint(0, 0));
    expect(inputGesture.newLineTo).toEqual(new MousePoint(0, 0));
    expect(inputGesture.gestureActionName(option)).toBe('');

    const first = new MousePoint(12, 34);
    inputGesture.addPoint(first);
    expect(inputGesture.newLineFrom).toEqual(new MousePoint(0, 0));
    expect(inputGesture.newLineTo).toEqual(first);
  });

  it('should return empty string for unknown gestureActionCode', () => {
    const inputGesture = new InputGesture();
    const option = new LibOption();
    option.setRawStorageData(null);

    inputGesture.gestureActionCode = 'non_existent_action';
    expect(inputGesture.gestureActionName(option)).toBe('');
  });

  it('should honor custom minDistance threshold in addPoint', () => {
    const inputGesture = new InputGesture();
    inputGesture.addPoint(new MousePoint(0, 0), 30);

    inputGesture.addPoint(new MousePoint(30, 0), 30);
    expect(inputGesture.isUpdateLine).toBe(false);
    expect(inputGesture.gestureCommands.rawString).toBe('');

    inputGesture.addPoint(new MousePoint(31, 0), 30);
    expect(inputGesture.isUpdateLine).toBe(true);
    expect(inputGesture.gestureCommands.rawString).toBe('R');
  });
});

describe('InputGesture - addCoordinates and optimizations', () => {
  it('should handle addCoordinates, reuse Command on clear, and guard prototype keys', () => {
    const inputGesture = new InputGesture();
    const initialCommand = inputGesture.gestureCommands;
    const option = new LibOption();
    option.setRawStorageData(null);

    inputGesture.addCoordinates(10, 20);
    expect(inputGesture.trackingPoints).toEqual([new MousePoint(10, 20)]);
    expect(inputGesture.isUpdateLine).toBe(false);

    inputGesture.addCoordinates(20, 20);
    expect(inputGesture.trackingPoints).toHaveLength(1);
    expect(inputGesture.isUpdateLine).toBe(false);

    inputGesture.addCoordinates(21, 20);
    expect(inputGesture.trackingPoints).toHaveLength(2);
    expect(inputGesture.isUpdateLine).toBe(true);
    expect(inputGesture.gestureCommands.rawString).toBe('R');

    inputGesture.clear();
    expect(inputGesture.gestureCommands).toBe(initialCommand);
    expect(inputGesture.gestureCommands.rawString).toBe('');

    inputGesture.gestureActionCode = 'toString';
    expect(inputGesture.gestureActionName(option)).toBe('');
  });
});
