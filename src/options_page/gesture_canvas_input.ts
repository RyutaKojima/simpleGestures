import TrailCanvas from '../js/app/content/trail_canvas';
import InputGesture from '../js/app/domains/Entities/InputGesture';
import MousePoint from '../js/app/domains/ValueObjects/MousePoint';
import lang from '../js/app/lang';
import LibOption from '../js/app/lib_option';

export interface GestureCanvasInput {
  close: () => void;
  dispose: () => void;
  initStyle: () => void;
  open: (inputElement: HTMLInputElement, onComplete: (gestureText: string) => void) => void;
}

const setCanvasStyle = (canvas: TrailCanvas): void => {
  canvas.setLineStyle('#000000', 1);
  const ctx = canvas.getContext2d();
  if (!ctx) {
    return;
  }
  ctx.font = 'bold 30px \'Arial\'';
  ctx.textBaseline = 'top';
};

const drawCanvasGuide = (
  canvas: TrailCanvas,
  option: LibOption,
  drawCanvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
): void => {
  canvas.clearCanvas();
  ctx.globalAlpha = 0.5;
  ctx.fillRect(0, 0, drawCanvas.width, drawCanvas.height);
  ctx.globalAlpha = 1.0;

  lang.drawGesturePrompt[option.getLanguage()].forEach((text, index) => {
    canvas.drawText(text, 80, 180 + index * 80, '#ECECEC');
  });
};

const getRelativeCanvasPoint = (drawCanvas: HTMLCanvasElement, event: MouseEvent): MousePoint => {
  const rect = drawCanvas.getBoundingClientRect();
  return new MousePoint(
    event.pageX - (rect.left + window.scrollX),
    event.pageY - (rect.top + window.scrollY),
  );
};

interface CanvasEventContext {
  abortEvents: () => void;
  canvas: TrailCanvas;
  drawCanvas: HTMLCanvasElement;
  inputGesture: InputGesture;
  onComplete: (gestureText: string) => void;
  option: LibOption;
  signal: AbortSignal;
}

const bindCanvasGestureEvents = (context: CanvasEventContext): void => {
  const {abortEvents, canvas, drawCanvas, inputGesture, onComplete, option, signal} = context;

  drawCanvas.addEventListener('mousedown', (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!event.isTrusted) {
      return;
    }
    inputGesture.addPoint(getRelativeCanvasPoint(drawCanvas, event));
  }, {signal});

  drawCanvas.addEventListener('mousemove', (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!event.isTrusted || event.buttons === 0) {
      return;
    }
    inputGesture.addPoint(getRelativeCanvasPoint(drawCanvas, event));
    if (inputGesture.isUpdateLine) {
      inputGesture.updateAction(option);
      canvas.drawLine(
        inputGesture.newLineFrom.x,
        inputGesture.newLineFrom.y,
        inputGesture.newLineTo.x,
        inputGesture.newLineTo.y,
      );
    }
  }, {signal});

  drawCanvas.addEventListener('mouseup', (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!event.isTrusted) {
      return;
    }
    document.getElementById(drawCanvas.id)?.remove();
    abortEvents();
    onComplete(inputGesture.gestureCommands.rawString);
  }, {signal});
};

/**
 * オプション画面でのジェスチャ入力用オーバーレイキャンバスを生成する
 */
export const createGestureCanvasInput = (option: LibOption): GestureCanvasInput => {
  const canvas = new TrailCanvas('gestureOptionCanvas', '10002');
  const inputGesture = new InputGesture();
  let canvasEventAbortController: AbortController | null = null;

  canvas.setCanvasSize(500, 500);

  const abortEvents = (): void => {
    if (canvasEventAbortController) {
      canvasEventAbortController.abort();
      canvasEventAbortController = null;
    }
  };

  const close = (): void => {
    const removeCanvas = document.getElementById(canvas.getCanvasId());
    if (removeCanvas) {
      document.body.removeChild(removeCanvas);
      abortEvents();
    }
  };

  const open = (
    inputElement: HTMLInputElement,
    onComplete: (gestureText: string) => void,
  ): void => {
    const ctx = canvas.getContext2d();
    if (!ctx) {
      return;
    }

    const drawCanvas = canvas.getCanvas();
    document.body.appendChild(drawCanvas);
    inputElement.dataset.prevValue = inputElement.value;
    inputGesture.clear();
    drawCanvasGuide(canvas, option, drawCanvas, ctx);

    abortEvents();
    canvasEventAbortController = new AbortController();
    bindCanvasGestureEvents({
      abortEvents,
      canvas,
      drawCanvas,
      inputGesture,
      onComplete,
      option,
      signal: canvasEventAbortController.signal,
    });
  };

  return {
    close,
    dispose: abortEvents,
    initStyle: () => setCanvasStyle(canvas),
    open,
  };
};
