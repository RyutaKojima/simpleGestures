import MousePoint, {getDirectionFromDelta} from './MousePoint';

describe('MousePoint', () => {
  it('should calculate squared and euclidean distance correctly', () => {
    const point1 = new MousePoint(0, 0);
    const point2 = new MousePoint(3, 4);

    expect(point1.squaredDistance(point2)).toBe(25);
    expect(point1.euclideanDistance(point2)).toBe(5);
  });

  it('should return correct direction R', () => {
    const point1 = new MousePoint(0, 0);
    const point2 = new MousePoint(10, 0);

    expect(point1.direction(point2)).toBe('R');
  });

  it('should return correct direction D', () => {
    const point1 = new MousePoint(0, 0);
    const point2 = new MousePoint(0, 10);

    expect(point1.direction(point2)).toBe('D');
  });

  it('should return correct direction U', () => {
    const point1 = new MousePoint(0, 0);
    const point2 = new MousePoint(0, -10);

    expect(point1.direction(point2)).toBe('U');
  });

  it('should return correct direction L', () => {
    const point1 = new MousePoint(0, 0);
    const point2 = new MousePoint(-10, 0);

    expect(point1.direction(point2)).toBe('L');
  });

  it('should match Math.atan2 quadrant boundaries for getDirectionFromDelta', () => {
    expect(getDirectionFromDelta(0, 0)).toBe('R');
    expect(getDirectionFromDelta(10, -10)).toBe('R');
    expect(getDirectionFromDelta(10, 10)).toBe('D');
    expect(getDirectionFromDelta(-10, 10)).toBe('L');
    expect(getDirectionFromDelta(-10, -10)).toBe('U');
    expect(getDirectionFromDelta(10, 9.9)).toBe('R');
    expect(getDirectionFromDelta(9.9, 10)).toBe('D');
    expect(getDirectionFromDelta(-9.9, 10)).toBe('D');
    expect(getDirectionFromDelta(-10, 9.9)).toBe('L');
    expect(getDirectionFromDelta(-10, -9.9)).toBe('L');
    expect(getDirectionFromDelta(-9.9, -10)).toBe('U');
    expect(getDirectionFromDelta(9.9, -10)).toBe('U');
  });
});
