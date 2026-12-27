import ContentScripts from './content_scripts';
import TrailCanvas from './trail_canvas';

const createContentScripts = (): {
  contentScripts: ContentScripts;
  trailCanvas: TrailCanvas;
} => {
  document.body.innerHTML = '';
  const trailCanvas = new TrailCanvas('canvasId', '1000');
  jest.spyOn(trailCanvas, 'drawLine').mockImplementation();
  jest.spyOn(trailCanvas, 'setLineStyle').mockImplementation();
  return {
    contentScripts: new ContentScripts(trailCanvas),
    trailCanvas,
  };
};

describe('ContentScripts - initialization and options', () => {
  let contentScripts: ContentScripts;

  beforeEach(() => {
    ({contentScripts} = createContentScripts());
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should initialize infoDiv once and reuse elements on subsequent calls', () => {
    contentScripts.createInfoDiv();
    const firstInfoDiv = contentScripts.infoDiv;
    const firstCommandDiv = contentScripts.commandDiv;
    const firstActionNameDiv = contentScripts.actionNameDiv;

    expect(firstInfoDiv).not.toBeNull();
    expect(firstCommandDiv).not.toBeNull();
    expect(firstActionNameDiv).not.toBeNull();

    contentScripts.createInfoDivElements();
    expect(contentScripts.infoDiv).toBe(firstInfoDiv);
    expect(contentScripts.commandDiv).toBe(firstCommandDiv);
    expect(contentScripts.actionNameDiv).toBe(firstActionNameDiv);
  });

  it('should load options and observe threshold without extending skipped window', async () => {
    jest.spyOn(contentScripts.option, 'load').mockResolvedValue();
    const nowSpy = jest.spyOn(Date, 'now');

    nowSpy.mockReturnValue(2000);
    await contentScripts.loadOption();
    expect(contentScripts.option.load).toHaveBeenCalledTimes(1);

    nowSpy.mockReturnValue(2500);
    await contentScripts.loadOption();
    expect(contentScripts.option.load).toHaveBeenCalledTimes(1);

    nowSpy.mockReturnValue(3100);
    await contentScripts.loadOption();
    expect(contentScripts.option.load).toHaveBeenCalledTimes(2);
  });

  it('elementExists should return false for null id', () => {
    expect(contentScripts.elementExists(null)).toBe(false);
    expect(contentScripts.elementExists('missingId')).toBe(false);
  });
});

describe('ContentScripts - drawing', () => {
  let contentScripts: ContentScripts;
  let trailCanvas: TrailCanvas;

  beforeEach(() => {
    ({contentScripts, trailCanvas} = createContentScripts());
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should draw trail and text when elements exist in document', () => {
    contentScripts.createInfoDiv();
    document.body.appendChild(contentScripts.infoDiv!);
    document.body.appendChild(trailCanvas.getCanvas());

    contentScripts.draw({fromX: 0, fromY: 0, toX: 10, toY: 10}, 'R', 'Right');

    expect(trailCanvas.drawLine).toHaveBeenCalledWith(0, 0, 10, 10);
    expect(contentScripts.commandDiv!.querySelectorAll('svg')).toHaveLength(1);
    const arrowPath = contentScripts.commandDiv!.querySelector('svg > path');
    expect(arrowPath?.getAttribute('transform')).toBe('rotate(90 12 12)');
    expect(contentScripts.actionNameDiv!.textContent).toBe('Right');
  });

  it('clearText should reset displayed text and ignore detached infoDiv', () => {
    contentScripts.createInfoDiv();
    contentScripts.drawText('R', 'Right');
    expect(contentScripts.commandDiv!.querySelectorAll('svg')).toHaveLength(0);

    document.body.appendChild(contentScripts.infoDiv!);
    contentScripts.drawText('R', 'Right');
    expect(contentScripts.commandDiv!.querySelectorAll('svg')).toHaveLength(1);

    contentScripts.clearText();
    expect(contentScripts.commandDiv!.querySelectorAll('svg')).toHaveLength(0);
    expect(contentScripts.commandDiv!.textContent).toBe('');
    expect(contentScripts.actionNameDiv!.textContent).toBe('');
  });
});

describe('ContentScripts - drawing guards', () => {
  let contentScripts: ContentScripts;
  let trailCanvas: TrailCanvas;

  beforeEach(() => {
    ({contentScripts, trailCanvas} = createContentScripts());
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should skip trail drawing when disabled or canvas is detached', () => {
    contentScripts.option.setRawStorageData(JSON.stringify({trail_on: false}));
    document.body.appendChild(trailCanvas.getCanvas());
    contentScripts.drawTrail({fromX: 0, fromY: 0, toX: 10, toY: 10});
    expect(trailCanvas.drawLine).not.toHaveBeenCalled();

    contentScripts.option.setRawStorageData(JSON.stringify({trail_on: true}));
    document.body.removeChild(trailCanvas.getCanvas());
    contentScripts.drawTrail({fromX: 0, fromY: 0, toX: 10, toY: 10});
    expect(trailCanvas.drawLine).not.toHaveBeenCalled();
  });

  it('should clear action and command elements when text options are off', () => {
    contentScripts.createInfoDiv();
    document.body.appendChild(contentScripts.infoDiv!);
    contentScripts.drawText('R', 'Right');

    contentScripts.option.setRawStorageData(
      JSON.stringify({action_text_on: false, command_text_on: false}),
    );
    contentScripts.drawText('D', 'Down');

    expect(contentScripts.actionNameDiv!.textContent).toBe('');
    expect(contentScripts.commandDiv!.childNodes).toHaveLength(0);
  });
});

describe('ContentScripts - display lifecycle', () => {
  let contentScripts: ContentScripts;
  let trailCanvas: TrailCanvas;

  beforeEach(() => {
    ({contentScripts, trailCanvas} = createContentScripts());
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should attach and clear canvas/infoDiv according to options without duplicates', () => {
    const clearCanvasSpy = jest.spyOn(trailCanvas, 'clearCanvas').mockImplementation();
    const setSizeSpy = jest.spyOn(trailCanvas, 'setCanvasSize').mockImplementation();
    contentScripts.createInfoDiv();
    contentScripts.option.setRawStorageData(
      JSON.stringify({action_text_on: false, command_text_on: false, trail_on: false}),
    );

    contentScripts.attachDisplay();
    expect(document.getElementById(trailCanvas.getCanvasId())).toBeNull();
    expect(document.getElementById(contentScripts.infoDiv!.id)).toBeNull();

    contentScripts.option.setRawStorageData(
      JSON.stringify({action_text_on: true, command_text_on: false, trail_on: true}),
    );
    const appendSpy = jest.spyOn(document.body, 'appendChild');
    contentScripts.attachDisplay();
    contentScripts.attachDisplay();
    expect(document.getElementById(trailCanvas.getCanvasId())).not.toBeNull();
    expect(document.getElementById(contentScripts.infoDiv!.id)).not.toBeNull();
    expect(setSizeSpy).toHaveBeenCalledTimes(1);
    expect(appendSpy).toHaveBeenCalledTimes(2);

    contentScripts.drawText('R', 'Right');
    contentScripts.clearDisplay();
    expect(clearCanvasSpy).toHaveBeenCalledTimes(1);
    expect(document.getElementById(trailCanvas.getCanvasId())).toBeNull();
    expect(document.getElementById(contentScripts.infoDiv!.id)).toBeNull();
    expect(contentScripts.actionNameDiv!.textContent).toBe('');

    expect(() => contentScripts.clearDisplay()).not.toThrow();
  });
});

describe('ContentScripts - actions execution', () => {
  let contentScripts: ContentScripts;

  beforeEach(() => {
    ({contentScripts} = createContentScripts());
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should execute history and stop actions', () => {
    const historyBackSpy = jest.spyOn(window.history, 'back').mockImplementation();
    const historyForwardSpy = jest.spyOn(window.history, 'forward').mockImplementation();
    const windowStopSpy = jest.spyOn(window, 'stop').mockImplementation();

    expect(contentScripts.exeAction('back', null)).toBe(true);
    expect(historyBackSpy).toHaveBeenCalled();

    expect(contentScripts.exeAction('forward', null)).toBe(true);
    expect(historyForwardSpy).toHaveBeenCalled();

    expect(contentScripts.exeAction('stop', null)).toBe(true);
    expect(windowStopSpy).toHaveBeenCalled();

    expect(contentScripts.exeAction('unsupported_action', null)).toBe(false);
  });

  it('should scroll target and ancestor elements to top and bottom', () => {
    const windowScrollToSpy = jest.spyOn(window, 'scrollTo').mockImplementation();
    const parent = document.createElement('div');
    const child = document.createElement('div');
    parent.appendChild(child);
    parent.scrollTo = jest.fn();
    child.scrollTo = jest.fn();

    expect(contentScripts.exeAction('scroll_top', child)).toBe(true);
    expect(windowScrollToSpy).toHaveBeenCalledWith(0, 0);
    expect(child.scrollTo).toHaveBeenCalledWith(0, 0);
    expect(parent.scrollTo).toHaveBeenCalledWith(0, 0);

    expect(contentScripts.exeAction('scroll_bottom', child)).toBe(true);
    expect(child.scrollTo).toHaveBeenCalledWith(0, expect.any(Number));
    expect(parent.scrollTo).toHaveBeenCalledWith(0, expect.any(Number));
  });
});

describe('ContentScripts - NaN and null guards', () => {
  let contentScripts: ContentScripts;

  beforeEach(() => {
    ({contentScripts} = createContentScripts());
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should avoid NaN when body computed height is auto in scrollToBottom', () => {
    const windowScrollToSpy = jest.spyOn(window, 'scrollTo').mockImplementation();
    jest.spyOn(window, 'getComputedStyle').mockReturnValue(
      {height: 'auto'} as CSSStyleDeclaration,
    );
    Object.defineProperty(document.body, 'scrollHeight', {
      configurable: true,
      value: 1200,
    });

    contentScripts.scrollToBottom(null);
    expect(windowScrollToSpy).toHaveBeenCalledWith(0, 1200);

    jest.spyOn(window, 'getComputedStyle').mockReturnValue(
      {height: '2000px'} as CSSStyleDeclaration,
    );
    contentScripts.scrollToBottom(null);
    expect(windowScrollToSpy).toHaveBeenCalledWith(0, 2000);
  });

  it('should safely handle null infoDiv/actionNameDiv/commandDiv', () => {
    expect(() => contentScripts.setStyleForInfoDiv()).not.toThrow();
    contentScripts.createInfoDiv();
    document.body.appendChild(contentScripts.infoDiv!);
    contentScripts.actionNameDiv = null;
    contentScripts.commandDiv = null;
    expect(() => contentScripts.drawText('R', 'Right')).not.toThrow();
  });
});
