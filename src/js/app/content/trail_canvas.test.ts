import TrailCanvas from './trail_canvas';

const createMockContext = (): Partial<CanvasRenderingContext2D> => ({
  beginPath: jest.fn(),
  clearRect: jest.fn(),
  fillStyle: '#111111',
  fillText: jest.fn(),
  lineTo: jest.fn(),
  lineWidth: 0,
  moveTo: jest.fn(),
  stroke: jest.fn(),
  strokeStyle: '',
});

describe('TrailCanvas - drawing operations', () => {
  let trailCanvas: TrailCanvas;
  let mockContext: Partial<CanvasRenderingContext2D>;

  beforeEach(() => {
    mockContext = createMockContext();
    jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      mockContext as CanvasRenderingContext2D,
    );
    trailCanvas = new TrailCanvas('testCanvas', '9999');
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should initialize canvas and set size and style', () => {
    const canvas = trailCanvas.getCanvas();
    expect(canvas.id).toBe('testCanvas');
    expect(canvas.style.zIndex).toBe('9999');
    expect(trailCanvas.getCanvasId()).toBe('testCanvas');

    trailCanvas.setCanvasSize(800, 600);
    expect(canvas.width).toBe(800);
    expect(canvas.height).toBe(600);

    trailCanvas.setLineStyle('#FF0000', 5);
    expect(mockContext.strokeStyle).toBe('#FF0000');
    expect(mockContext.lineWidth).toBe(5);
  });

  it('should clear canvas, draw text with color restore, and draw line', () => {
    trailCanvas.setCanvasSize(800, 600);
    trailCanvas.clearCanvas();
    expect(mockContext.clearRect).toHaveBeenCalledWith(0, 0, 800, 600);

    trailCanvas.drawText('Test', 10, 20, '#00FF00');
    expect(mockContext.fillText).toHaveBeenCalledWith('Test', 10, 20);
    expect(mockContext.fillStyle).toBe('#111111');

    trailCanvas.drawLine(0, 0, 100, 200);
    expect(mockContext.beginPath).toHaveBeenCalled();
    expect(mockContext.moveTo).toHaveBeenCalledWith(0, 0);
    expect(mockContext.lineTo).toHaveBeenCalledWith(100, 200);
    expect(mockContext.stroke).toHaveBeenCalled();
  });
});

describe('TrailCanvas - empty textColor and null 2D context guards', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should keep existing fillStyle when textColor is empty', () => {
    const mockContext = createMockContext();
    jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      mockContext as CanvasRenderingContext2D,
    );
    let assignCount = 0;
    let currentStyle = '#222222';
    Object.defineProperty(mockContext, 'fillStyle', {
      get: () => currentStyle,
      set: (value: string) => {
        assignCount += 1;
        currentStyle = value;
      },
    });
    const trailCanvas = new TrailCanvas('testCanvas', '9999');

    trailCanvas.drawText('Plain', 5, 15, '');
    expect(mockContext.fillText).toHaveBeenCalledWith('Plain', 5, 15);
    expect(assignCount).toBe(0);
    expect(currentStyle).toBe('#222222');
  });

  it('should safely return early when getContext returns null', () => {
    jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const trailCanvas = new TrailCanvas('nullCanvas', '1');

    expect(trailCanvas.getContext2d()).toBeNull();
    expect(() => trailCanvas.setLineStyle('#000000', 2)).not.toThrow();
    expect(() => trailCanvas.clearCanvas()).not.toThrow();
    expect(() => trailCanvas.drawText('Text', 1, 2, '#FFFFFF')).not.toThrow();
    expect(() => trailCanvas.drawLine(0, 0, 10, 10)).not.toThrow();
  });
});
