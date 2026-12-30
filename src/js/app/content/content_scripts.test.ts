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
    expect(firstInfoDiv?.style.pointerEvents).toBe('none');
    expect(firstInfoDiv?.style.zIndex).toBe('1000001');
    expect(firstInfoDiv?.style.maxWidth).toBe('80vw');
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
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should attach and clear canvas/infoDiv inside open Shadow DOM without duplicates', () => {
    const {contentScripts, trailCanvas} = createContentScripts();
    const clearCanvasSpy = jest.spyOn(trailCanvas, 'clearCanvas').mockImplementation();
    const setSizeSpy = jest.spyOn(trailCanvas, 'setCanvasSize').mockImplementation();
    contentScripts.applyRawOption(
      JSON.stringify({action_text_on: false, command_text_on: false, trail_on: false}),
    );

    contentScripts.attachDisplay();
    expect(document.getElementById('simpleGesturesOverlayHost')).toBeNull();
    expect(document.getElementById(trailCanvas.getCanvasId())).toBeNull();
    expect(contentScripts.infoDiv).toBeNull();

    contentScripts.applyRawOption(
      JSON.stringify({
        action_text_on: true,
        color_code: '#00AAFF',
        command_text_on: false,
        trail_on: true,
      }),
    );
    const appendSpy = jest.spyOn(document.body, 'appendChild');
    contentScripts.attachDisplay();
    contentScripts.attachDisplay();
    const host = document.getElementById('simpleGesturesOverlayHost');
    expect(host).not.toBeNull();
    expect(host?.style.contain).toBe('layout style');
    expect(host?.shadowRoot?.mode).toBe('open');
    expect(document.getElementById(trailCanvas.getCanvasId())).toBeNull();
    expect(document.getElementById(contentScripts.infoDiv!.id)).toBeNull();
    expect(host?.shadowRoot?.getElementById(trailCanvas.getCanvasId())).not.toBeNull();
    expect(host?.shadowRoot?.getElementById(contentScripts.infoDiv!.id)).not.toBeNull();
    expect(contentScripts.infoDiv?.style.color).toBe('rgb(0, 170, 255)');
    expect(setSizeSpy).toHaveBeenCalledTimes(1);
    expect(appendSpy).toHaveBeenCalledTimes(1);

    contentScripts.drawText('R', 'Right');
    expect(contentScripts.actionNameDiv!.textContent).toBe('Right');

    const releaseCanvasSpy = jest.spyOn(trailCanvas, 'releaseCanvas');
    contentScripts.clearDisplay();
    expect(clearCanvasSpy).toHaveBeenCalledTimes(1);
    expect(releaseCanvasSpy).toHaveBeenCalledTimes(1);
    expect(trailCanvas.getCanvas().width).toBe(0);
    expect(trailCanvas.getCanvas().height).toBe(0);
    expect(document.getElementById('simpleGesturesOverlayHost')).toBeNull();
    expect(host?.shadowRoot?.getElementById(trailCanvas.getCanvasId())).toBeNull();
    expect(host?.shadowRoot?.getElementById(contentScripts.infoDiv!.id)).toBeNull();
    expect(contentScripts.actionNameDiv!.textContent).toBe('');
    expect(() => contentScripts.clearDisplay()).not.toThrow();
  });
});

describe('ContentScripts - option update skip and HUD diff reuse', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should reuse SVG nodes when drawText receives identical command and action', () => {
    const {contentScripts} = createContentScripts();
    contentScripts.createInfoDiv();
    document.body.appendChild(contentScripts.infoDiv!);

    contentScripts.drawText('R', 'Right');
    const firstArrowSvg = contentScripts.commandDiv!.querySelector('svg');
    expect(firstArrowSvg).not.toBeNull();

    contentScripts.drawText('R', 'Right');
    expect(contentScripts.commandDiv!.querySelector('svg')).toBe(firstArrowSvg);
    expect(contentScripts.actionNameDiv!.textContent).toBe('Right');
  });

  it('should defer infoDiv creation and skip redundant updates when unchanged',
    async () => {
      const {contentScripts} = createContentScripts();
      const setStyleSpy = jest.spyOn(contentScripts, 'setCanvasStyle');
      const setInfoStyleSpy = jest.spyOn(contentScripts, 'setStyleForInfoDiv');
      const raw = JSON.stringify({color_code: '#112233'});

      contentScripts.applyRawOption(raw);
      expect(setStyleSpy).toHaveBeenCalledTimes(1);
      expect(contentScripts.infoDiv).toBeNull();
      expect(setInfoStyleSpy).not.toHaveBeenCalled();

      contentScripts.createInfoDiv();
      setInfoStyleSpy.mockClear();
      contentScripts.applyRawOption(raw);
      expect(setStyleSpy).toHaveBeenCalledTimes(1);
      expect(setInfoStyleSpy).not.toHaveBeenCalled();

      contentScripts.applyRawOption(JSON.stringify({color_code: '#445566'}));
      expect(setStyleSpy).toHaveBeenCalledTimes(2);
      expect(setInfoStyleSpy).toHaveBeenCalledTimes(1);

      jest.spyOn(contentScripts.option, 'load').mockResolvedValue();
      const nowSpy = jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 2000);
      await contentScripts.loadOption();
      expect(setStyleSpy).toHaveBeenCalledTimes(2);
      expect(setInfoStyleSpy).toHaveBeenCalledTimes(1);

      jest.spyOn(contentScripts.option, 'load').mockImplementation(async () => {
        contentScripts.option.setRawStorageData(JSON.stringify({color_code: '#778899'}));
      });
      nowSpy.mockReturnValue(Date.now() + 4000);
      await contentScripts.loadOption();
      expect(setStyleSpy).toHaveBeenCalledTimes(3);
      expect(setInfoStyleSpy).toHaveBeenCalledTimes(2);
      nowSpy.mockRestore();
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

describe('ContentScripts - new_tab actions', () => {
  let contentScripts: ContentScripts;

  beforeEach(() => {
    ({contentScripts} = createContentScripts());
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should open safe link in new foreground tab via detached anchor', () => {
    const dispatchSpy = jest
      .spyOn(HTMLAnchorElement.prototype, 'dispatchEvent')
      .mockReturnValue(true);

    expect(contentScripts.exeAction('new_tab', null, 'https://example.com/page')).toBe(true);
    expect(dispatchSpy).toHaveBeenCalledTimes(1);
    const dispatchedAnchor = dispatchSpy.mock.contexts[0] as HTMLAnchorElement;
    expect(dispatchedAnchor.href).toBe('https://example.com/page');
    expect(dispatchedAnchor.target).toBe('_blank');
    expect(dispatchedAnchor.rel).toBe('noopener');
    expect(dispatchedAnchor.isConnected).toBe(false);
    const mouseEvent = dispatchSpy.mock.calls[0][0] as MouseEvent;
    expect(mouseEvent).toBeInstanceOf(MouseEvent);
    expect(mouseEvent.type).toBe('click');
    expect(mouseEvent.bubbles).toBe(false);
    expect(mouseEvent.cancelable).toBe(true);
    expect(mouseEvent.ctrlKey).toBe(false);
    expect(mouseEvent.metaKey).toBe(false);
  });

  it('should return false for new_tab actions when linkUrl is missing or unsafe', () => {
    const dispatchSpy = jest
      .spyOn(HTMLAnchorElement.prototype, 'dispatchEvent')
      .mockReturnValue(true);

    expect(contentScripts.exeAction('new_tab', null, null)).toBe(false);
    expect(contentScripts.exeAction('new_tab', null, 'javascript:alert(1)')).toBe(false);
    expect(contentScripts.exeAction('new_tab_background', null, null)).toBe(false);
    expect(contentScripts.exeAction('new_tab_background', null, 'data:text/html,hi')).toBe(false);
    expect(dispatchSpy).not.toHaveBeenCalled();
  });
});

describe('ContentScripts - new_tab_background OS modifiers', () => {
  let contentScripts: ContentScripts;

  beforeEach(() => {
    ({contentScripts} = createContentScripts());
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it.each([
    {ctrlKey: true, metaKey: false, userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'},
    {ctrlKey: true, metaKey: false, userAgent: 'Mozilla/5.0 (X11; Linux x86_64)'},
    {ctrlKey: false, metaKey: true, userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)'},
  ])(
    'should open safe link in new background tab with OS modifier ($userAgent)',
    ({ctrlKey, metaKey, userAgent}) => {
      const originalDescriptor = Object.getOwnPropertyDescriptor(window.navigator, 'userAgent');
      Object.defineProperty(window.navigator, 'userAgent', {
        configurable: true,
        get: () => userAgent,
      });
      const dispatchSpy = jest
        .spyOn(HTMLAnchorElement.prototype, 'dispatchEvent')
        .mockReturnValue(true);

      try {
        expect(
          contentScripts.exeAction('new_tab_background', null, 'https://example.com/bg'),
        ).toBe(true);
        expect(dispatchSpy).toHaveBeenCalledTimes(1);
        const mouseEvent = dispatchSpy.mock.calls[0][0] as MouseEvent;
        expect(mouseEvent.bubbles).toBe(false);
        expect(mouseEvent.cancelable).toBe(true);
        expect(mouseEvent.ctrlKey).toBe(ctrlKey);
        expect(mouseEvent.metaKey).toBe(metaKey);
        expect(mouseEvent.shiftKey).toBe(false);
      } finally {
        if (originalDescriptor) {
          Object.defineProperty(window.navigator, 'userAgent', originalDescriptor);
        }
      }
    },
  );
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
