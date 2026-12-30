import TrailCanvas from './trail_canvas';

const createMockContext = (): Partial<CanvasRenderingContext2D> => ({
  beginPath: jest.fn(),
  clearRect: jest.fn(),
  fillStyle: '#111111',
  fillText: jest.fn(),
  lineTo: jest.fn(),
  lineWidth: 0,
  moveTo: jest.fn(),
  setTransform: jest.fn(),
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
    expect(canvas.style.pointerEvents).toBe('none');
    expect(trailCanvas.getCanvasId()).toBe('testCanvas');

    trailCanvas.setCanvasSize(800, 600);
    expect(canvas.width).toBe(800);
    expect(canvas.height).toBe(600);
    expect(canvas.style.width).toBe('800px');
    expect(canvas.style.height).toBe('600px');
    expect(mockContext.setTransform).toHaveBeenCalledWith(1, 0, 0, 1, 0, 0);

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

describe('TrailCanvas - pointerEvents and high DPI scaling', () => {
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

  it('should support explicit pointerEvents auto mode', () => {
    const interactiveCanvas = new TrailCanvas('inputCanvas', '10002', 'auto');
    expect(interactiveCanvas.getCanvas().style.pointerEvents).toBe('auto');
  });

  it('should scale canvas backing store and clear using logical size on high DPI', () => {
    const originalDescriptor = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio');
    Object.defineProperty(window, 'devicePixelRatio', {configurable: true, value: 2});
    try {
      const canvas = trailCanvas.getCanvas();
      trailCanvas.setCanvasSize(800, 600);
      expect(canvas.width).toBe(1600);
      expect(canvas.height).toBe(1200);
      expect(canvas.style.width).toBe('800px');
      expect(canvas.style.height).toBe('600px');
      expect(mockContext.setTransform).toHaveBeenCalledWith(2, 0, 0, 2, 0, 0);

      trailCanvas.clearCanvas();
      expect(mockContext.clearRect).toHaveBeenCalledWith(0, 0, 800, 600);
    } finally {
      if (originalDescriptor) {
        Object.defineProperty(window, 'devicePixelRatio', originalDescriptor);
      } else {
        delete (window as unknown as Record<string, unknown>).devicePixelRatio;
      }
    }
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
    expect(() => trailCanvas.setCanvasSize(100, 50)).not.toThrow();
    expect(() => trailCanvas.setLineStyle('#000000', 2)).not.toThrow();
    expect(() => trailCanvas.clearCanvas()).not.toThrow();
    expect(() => trailCanvas.drawText('Text', 1, 2, '#FFFFFF')).not.toThrow();
    expect(() => trailCanvas.drawLine(0, 0, 10, 10)).not.toThrow();
  });
});

describe('TrailCanvas - lazy context and release', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should lazily acquire and cache context, apply deferred style, and release memory', () => {
    const mockContext = createMockContext();
    const getContextSpy = jest
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue(mockContext as CanvasRenderingContext2D);
    const trailCanvas = new TrailCanvas('lazyCanvas', '100');
    const canvas = trailCanvas.getCanvas();

    expect(canvas.width).toBe(0);
    expect(canvas.height).toBe(0);

    trailCanvas.setLineStyle('#00FF00', 4);
    expect(getContextSpy).not.toHaveBeenCalled();

    trailCanvas.setCanvasSize(640, 480);
    expect(getContextSpy).toHaveBeenCalledTimes(1);
    expect(mockContext.strokeStyle).toBe('#00FF00');
    expect(mockContext.lineWidth).toBe(4);

    trailCanvas.drawLine(0, 0, 10, 10);
    trailCanvas.clearCanvas();
    expect(getContextSpy).toHaveBeenCalledTimes(1);

    trailCanvas.releaseCanvas();
    expect(canvas.width).toBe(0);
    expect(canvas.height).toBe(0);
    expect(canvas.style.width).toBe('');
    expect(canvas.style.height).toBe('');
  });

  it('should not create a canvas DOM element until accessed', () => {
    const createElementSpy = jest.spyOn(document, 'createElement');
    const trailCanvas = new TrailCanvas('uncreatedCanvas', '100');

    expect(trailCanvas.getCanvasId()).toBe('uncreatedCanvas');
    expect(trailCanvas.isConnected()).toBe(false);
    trailCanvas.setLineStyle('#0000FF', 2);
    trailCanvas.clearCanvas();
    trailCanvas.releaseCanvas();
    expect(createElementSpy).not.toHaveBeenCalled();

    const canvas = trailCanvas.getCanvas();
    expect(createElementSpy).toHaveBeenCalledTimes(1);
    expect(canvas.id).toBe('uncreatedCanvas');
    expect(canvas.width).toBe(0);
    expect(canvas.height).toBe(0);
  });
});
