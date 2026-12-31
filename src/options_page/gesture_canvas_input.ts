import TrailCanvas from '../js/app/content/trail_canvas';
import InputGesture from '../js/app/domains/Entities/InputGesture';
import lang from '../js/app/lang';
import LibOption from '../js/app/lib_option';

export interface GestureCanvasInput {
  close: () => void;
  dispose: () => void;
  open: (inputElement: HTMLInputElement, onComplete: (gestureText: string) => void) => void;
}

const setCanvasStyle = (canvas: TrailCanvas, ctx: CanvasRenderingContext2D): void => {
  canvas.setLineStyle('#60A5FA', 3);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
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
  ctx.fillStyle = '#1E293B';
  ctx.globalAlpha = 0.9;
  ctx.fillRect(0, 0, drawCanvas.width, drawCanvas.height);
  ctx.globalAlpha = 1.0;

  lang.drawGesturePrompt[option.getLanguage()].forEach((text, index) => {
    canvas.drawText(text, 80, 180 + index * 80, '#F8FAFC');
  });
};

interface CanvasEventContext {
  canvas: TrailCanvas;
  close: () => void;
  drawCanvas: HTMLCanvasElement;
  inputGesture: InputGesture;
  onComplete: (gestureText: string) => void;
  signal: AbortSignal;
}

const bindCanvasGestureEvents = (context: CanvasEventContext): void => {
  const {canvas, close, drawCanvas, inputGesture, onComplete, signal} = context;
  let offsetLeft = 0;
  let offsetTop = 0;

  const refreshCanvasOffset = (): void => {
    const rect = drawCanvas.getBoundingClientRect();
    offsetLeft = rect.left + window.scrollX;
    offsetTop = rect.top + window.scrollY;
  };

  refreshCanvasOffset();

  drawCanvas.addEventListener('mousedown', (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!event.isTrusted) {
      return;
    }
    refreshCanvasOffset();
    inputGesture.addCoordinates(event.pageX - offsetLeft, event.pageY - offsetTop);
  }, {signal});

  drawCanvas.addEventListener('mousemove', (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!event.isTrusted || event.buttons === 0) {
      return;
    }
    inputGesture.addCoordinates(event.pageX - offsetLeft, event.pageY - offsetTop);
    if (inputGesture.isUpdateLine) {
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
    close();
    onComplete(inputGesture.gestureCommands.rawString);
  }, {signal});
};

/**
 * オプション画面でのジェスチャ入力用オーバーレイキャンバスを生成する
 */
export const createGestureCanvasInput = (option: LibOption): GestureCanvasInput => {
  const canvas = new TrailCanvas('gestureOptionCanvas', '10002', 'auto');
  const inputGesture = new InputGesture();
  let canvasEventAbortController: AbortController | null = null;

  const abortEvents = (): void => {
    if (canvasEventAbortController) {
      canvasEventAbortController.abort();
      canvasEventAbortController = null;
    }
  };

  const close = (): void => {
    if (canvas.isConnected()) {
      canvas.getCanvas().remove();
      canvas.releaseCanvas();
    }
    abortEvents();
  };

  const open = (
    inputElement: HTMLInputElement,
    onComplete: (gestureText: string) => void,
  ): void => {
    const ctx = canvas.getContext2d();
    if (!ctx) {
      return;
    }

    canvas.setCanvasSize(500, 500);
    setCanvasStyle(canvas, ctx);
    const drawCanvas = canvas.getCanvas();
    document.body.appendChild(drawCanvas);
    inputElement.dataset.prevValue = inputElement.value;
    inputGesture.clear();
    drawCanvasGuide(canvas, option, drawCanvas, ctx);

    abortEvents();
    canvasEventAbortController = new AbortController();
    bindCanvasGestureEvents({
      canvas,
      close,
      drawCanvas,
      inputGesture,
      onComplete,
      signal: canvasEventAbortController.signal,
    });
  };

  return {
    close,
    dispose: abortEvents,
    open,
  };
};
