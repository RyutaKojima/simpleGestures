/**
 * TrailCanvas
 */
class TrailCanvas {
  myCanvas: HTMLCanvasElement;
  private logicalHeight = 0;
  private logicalWidth = 0;

  /**
   *
   * @param {string} id
   * @param {string} zIndex
   * @param {'auto' | 'none'} pointerEvents
   */
  constructor(id: string, zIndex: string, pointerEvents: 'auto' | 'none' = 'none') {
    this.myCanvas = document.createElement('canvas');
    this.myCanvas.id = id;

    // Style settings.
    Object.assign(this.myCanvas.style, {
      bottom: '0px',
      left: '0px',
      margin: 'auto',
      overflow: 'visible',
      pointerEvents,
      position: 'fixed',
      right: '0px',
      top: '0px',
      zIndex,
    });
  }

  /**
   * @return {HTMLCanvasElement}
   */
  getCanvas(): HTMLCanvasElement {
    return this.myCanvas;
  }

  /**
   * @return {string}
   */
  getCanvasId(): string {
    return this.myCanvas.id;
  }

  /**
   * @return {null|CanvasRenderingContext2D}
   */
  getContext2d(): null|CanvasRenderingContext2D {
    return this.myCanvas.getContext('2d');
  }

  /**
   * キャンバスのサイズを変更（devicePixelRatio を考慮して高 DPI 描画に対応）
   *
   * @param {number} width
   * @param {number} height
   */
  setCanvasSize(width: number, height: number): void {
    const dpr = Math.max(window.devicePixelRatio || 1, 1);
    this.logicalWidth = width;
    this.logicalHeight = height;
    this.myCanvas.width = Math.round(width * dpr);
    this.myCanvas.height = Math.round(height * dpr);
    this.myCanvas.style.width = `${width}px`;
    this.myCanvas.style.height = `${height}px`;

    const ctx = this.getContext2d();
    if (ctx && typeof ctx.setTransform === 'function') {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  /**
   * 描画するラインのスタイルを設定する
   *
   * @param {string} color
   * @param {number} width
   */
  setLineStyle(color: string, width: number): void {
    const ctx: null|CanvasRenderingContext2D = this.getContext2d();
    if (!ctx) {
      return;
    }

    ctx.strokeStyle = color;
    ctx.lineWidth = width;
  }

  /**
   * キャンバスをクリア
   */
  clearCanvas(): void {
    const ctx: null|CanvasRenderingContext2D = this.getContext2d();
    if (!ctx) {
      return;
    }

    const width = this.logicalWidth || this.myCanvas.width;
    const height = this.logicalHeight || this.myCanvas.height;
    ctx.clearRect(0, 0, width, height);
  }

  /**
   * テキストを描画
   *
   * @param {string} text
   * @param {number} drawX
   * @param {number} drawY
   * @param {string} textColor
   */
  drawText(text: string, drawX: number, drawY: number, textColor: string): void {
    const ctx: null|CanvasRenderingContext2D = this.getContext2d();
    if (!ctx) {
      return;
    }

    const prevFillStyle: string | CanvasGradient | CanvasPattern = ctx.fillStyle;

    if (textColor) {
      ctx.fillStyle = textColor;
    }

    ctx.fillText(text, drawX, drawY);

    if (textColor) {
      ctx.fillStyle = prevFillStyle;
    }
  }

  /**
   * 直線を描く
   *
   * @param {number} fromX
   * @param {number} fromY
   * @param {number} toX
   * @param {number} toY
   */
  drawLine(fromX: number, fromY: number, toX: number, toY: number): void {
    const ctx: null|CanvasRenderingContext2D = this.getContext2d();
    if (!ctx) {
      return;
    }

    ctx.beginPath();
    ctx.moveTo(fromX, fromY);
    ctx.lineTo(toX, toY);
    ctx.stroke();
  }
}

export default TrailCanvas;
