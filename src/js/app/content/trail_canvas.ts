/**
 * TrailCanvas
 */
class TrailCanvas {
  private canvasEl: HTMLCanvasElement | null = null;
  private readonly canvasId: string;
  private ctx: CanvasRenderingContext2D | null = null;
  private hasLineStyle = false;
  private logicalHeight = 0;
  private logicalWidth = 0;
  private readonly pointerEvents: 'auto' | 'none';
  private strokeColor = '';
  private strokeWidth = 0;
  private readonly zIndex: string;

  /**
   *
   * @param {string} id
   * @param {string} zIndex
   * @param {'auto' | 'none'} pointerEvents
   */
  constructor(id: string, zIndex: string, pointerEvents: 'auto' | 'none' = 'none') {
    this.canvasId = id;
    this.zIndex = zIndex;
    this.pointerEvents = pointerEvents;
  }

  /**
   * @return {HTMLCanvasElement}
   */
  getCanvas(): HTMLCanvasElement {
    if (!this.canvasEl) {
      const canvas = document.createElement('canvas');
      canvas.id = this.canvasId;
      canvas.width = 0;
      canvas.height = 0;
      Object.assign(canvas.style, {
        bottom: '0px',
        left: '0px',
        margin: 'auto',
        overflow: 'visible',
        pointerEvents: this.pointerEvents,
        position: 'fixed',
        right: '0px',
        top: '0px',
        zIndex: this.zIndex,
      });
      this.canvasEl = canvas;
    }
    return this.canvasEl;
  }

  /**
   * @return {string}
   */
  getCanvasId(): string {
    return this.canvasId;
  }

  /**
   * DOM 生成を伴わずに接続状態を返す
   * @return {boolean}
   */
  isConnected(): boolean {
    return Boolean(this.canvasEl?.isConnected);
  }

  /**
   * @return {null|CanvasRenderingContext2D}
   */
  getContext2d(): null|CanvasRenderingContext2D {
    if (!this.ctx) {
      this.ctx = this.getCanvas().getContext('2d');
    }
    return this.ctx;
  }

  /**
   * キャンバスのサイズを変更（devicePixelRatio を考慮して高 DPI 描画に対応）
   *
   * @param {number} width
   * @param {number} height
   */
  setCanvasSize(width: number, height: number): void {
    const canvas = this.getCanvas();
    const dpr = Math.max(window.devicePixelRatio || 1, 1);
    this.logicalWidth = width;
    this.logicalHeight = height;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    const ctx = this.getContext2d();
    if (ctx) {
      if (typeof ctx.setTransform === 'function') {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      if (this.hasLineStyle) {
        ctx.strokeStyle = this.strokeColor;
        ctx.lineWidth = this.strokeWidth;
      }
    }
  }

  /**
   * バッキングストアを 0x0 にして GPU/RAM メモリを解放する
   */
  releaseCanvas(): void {
    if (!this.canvasEl) {
      return;
    }
    this.logicalWidth = 0;
    this.logicalHeight = 0;
    this.canvasEl.width = 0;
    this.canvasEl.height = 0;
    this.canvasEl.style.width = '';
    this.canvasEl.style.height = '';
  }

  /**
   * 描画するラインのスタイルを設定する（未生成の 2D コンテキストはここでは生成しない）
   *
   * @param {string} color
   * @param {number} width
   */
  setLineStyle(color: string, width: number): void {
    this.hasLineStyle = true;
    this.strokeColor = color;
    this.strokeWidth = width;
    if (!this.ctx) {
      return;
    }

    this.ctx.strokeStyle = color;
    this.ctx.lineWidth = width;
  }

  /**
   * キャンバスをクリア
   */
  clearCanvas(): void {
    if (!this.canvasEl) {
      return;
    }
    const ctx: null|CanvasRenderingContext2D = this.getContext2d();
    if (!ctx) {
      return;
    }

    const width = this.logicalWidth || this.canvasEl.width;
    const height = this.logicalHeight || this.canvasEl.height;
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
