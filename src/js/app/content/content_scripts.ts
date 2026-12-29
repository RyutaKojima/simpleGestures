import {renderCommandArrows} from '../command_arrow';
import {ContentActionCode} from '../gestures';
import LibOption from '../lib_option';
import {isMacPlatform} from '../platform';
import {LineParameter} from '../types/common';
import {isSafeUrl} from '../url';
import TrailCanvas from './trail_canvas';

/**
 * 元のページ・フレームのコンテキストを保ったまま新規タブでリンクを開く。
 * Chrome の :visited トリプルキー・パーティショニングで既読状態を反映させるため、
 * Background の chrome.tabs.create() ではなく Content Script 側で detached <a> を操作する。
 */
const openLinkInNewTab = (url: string, active: boolean): void => {
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.rel = 'noopener';
  anchor.target = '_blank';

  const eventInit: MouseEventInit = active
    ? {bubbles: false, cancelable: true}
    : (() => {
        const isMac = isMacPlatform();
        return {
          bubbles: false,
          cancelable: true,
          ctrlKey: !isMac,
          metaKey: isMac,
          shiftKey: false,
        };
      })();

  anchor.dispatchEvent(new MouseEvent('click', eventInit));
};

const scrollAncestors = (
  startTarget: Element | null,
  scrollElement: (element: Element) => void,
): void => {
  let current = startTarget;
  while (current) {
    scrollElement(current);
    current = current.parentElement;
  }
};

const OPTION_LOAD_THROTTLE_MS = 1000;
export const OVERLAY_HOST_ID = 'simpleGesturesOverlayHost';

const CONTENT_ACTION_HANDLERS: Readonly<
  Record<ContentActionCode, (scripts: ContentScripts, target: Element | null) => void>
> = {
  back: () => window.history.back(),
  forward: () => window.history.forward(),
  scroll_bottom: (scripts, target) => scripts.scrollToBottom(target),
  scroll_top: (scripts, target) => scripts.scrollToTop(target),
  stop: () => window.stop(),
};

/**
 * コンテンツスクリプト側のジェスチャ表示・オプション管理・アクション実行を管理する
 */
class ContentScripts {
  infoDiv: null | HTMLDivElement;
  commandDiv: null | HTMLDivElement;
  actionNameDiv: null | HTMLDivElement;
  overlayHost: null | HTMLDivElement;
  overlayRoot: null | ShadowRoot;
  trailCanvas: TrailCanvas;
  option: LibOption;
  latestOptionLoadedAt: number;

  /**
   * @constructor
   * @param {TrailCanvas} trailCanvas
   */
  constructor(trailCanvas: TrailCanvas) {
    this.infoDiv = null;
    this.commandDiv = null;
    this.actionNameDiv = null;
    this.overlayHost = null;
    this.overlayRoot = null;
    this.trailCanvas = trailCanvas;
    this.option = new LibOption();
    this.latestOptionLoadedAt = 0;
  }

  /**
   * Open Shadow DOM ホスト要素を初期化して返す
   */
  private ensureOverlayHost(): ShadowRoot {
    if (!this.overlayHost) {
      this.overlayHost = document.createElement('div');
      this.overlayHost.id = OVERLAY_HOST_ID;
      Object.assign(this.overlayHost.style, {
        all: 'initial',
        inset: '0px',
        pointerEvents: 'none',
        position: 'fixed',
        zIndex: '2147483647',
      });
      this.overlayRoot = this.overlayHost.attachShadow({mode: 'open'});
    }
    return this.overlayRoot!;
  }

  /**
   * Shadow DOM 内（または互換のため document 内）から要素を検索する
   */
  private findOverlayElement(id: string): HTMLElement | null {
    return this.overlayRoot?.getElementById(id) ?? document.getElementById(id);
  }

  /**
   * 生のストレージ JSON を即時反映してスタイル・HUD を更新する
   */
  applyRawOption(rawStorageData: string | null): void {
    this.option.setRawStorageData(rawStorageData);
    this.setCanvasStyle();
    this.createInfoDiv();
  }

  /**
   * Load option values.
   */
  async loadOption(): Promise<void> {
    const now = Date.now();
    const elapseMillisecond = now - this.latestOptionLoadedAt;

    if (elapseMillisecond < OPTION_LOAD_THROTTLE_MS) {
      return;
    }

    this.latestOptionLoadedAt = now;

    await this.option.load();

    // reload setting for canvas.
    this.setCanvasStyle();
    this.createInfoDiv();
  }

  /**
   * キャンバスの描画スタイルを設定
   */
  setCanvasStyle(): void {
    this.trailCanvas.setLineStyle(
        this.option.getColorCode(),
        this.option.getLineWidth(),
    );
  }

  /**
   * create information div & update style.
   */
  createInfoDiv(): void {
    this.createInfoDivElements();
    this.setStyleForInfoDiv();
  }

  /**
   * アクション名表示用のDIV要素を作る
   */
  createInfoDivElements(): void {
    const createDivElement = (id: string): HTMLDivElement => {
      const divElement: HTMLDivElement = document.createElement('div');
      divElement.id = id;
      return divElement;
    };

    if (!this.commandDiv) {
      this.commandDiv = createDivElement('gestureCommandDiv');
      Object.assign(this.commandDiv.style, {
        alignItems: 'center',
        display: 'inline-flex',
        gap: '4px',
        justifyContent: 'center',
        minHeight: '1em',
      });
    }
    if (!this.actionNameDiv) {
      this.actionNameDiv = createDivElement('gestureActionNameDiv');
    }
    if (!this.infoDiv) {
      this.infoDiv = createDivElement('infoDiv');
      this.infoDiv.appendChild(this.commandDiv);
      this.infoDiv.appendChild(this.actionNameDiv);
    }
  }

  /**
   * アクション名表示用の要素にスタイルを設定する
   */
  setStyleForInfoDiv(): void {
    if (!this.infoDiv) {
      return;
    }
    const textShadow =
      '0 0 6px rgba(255, 255, 255, 0.9), 0 1px 3px rgba(0, 0, 0, 0.45)';
    Object.assign(this.infoDiv.style, {
      alignItems: 'center',
      background: 'transparent',
      color: this.option.getColorCode(),
      display: 'flex',
      flexDirection: 'column',
      fontFamily: 'Arial',
      fontSize: '30px',
      fontWeight: 'bold',
      justifyContent: 'center',
      left: '50%',
      maxWidth: '80vw',
      padding: '8px 16px',
      pointerEvents: 'none',
      position: 'fixed',
      textAlign: 'center',
      textShadow,
      top: '50%',
      transform: 'translate(-50%, -50%)',
      zIndex: '1000001',
    });
  }

  /**
   *
   * @param {LineParameter} lineParam
   * @param {string} commandName
   * @param {string} actionName
   */
  draw(lineParam: LineParameter, commandName: string, actionName: string): void {
    this.drawTrail(lineParam);
    this.drawText(commandName, actionName);
  }

  /**
   * ラインを描画する
   *
   * @param {LineParameter} lineParam
   */
  drawTrail(lineParam: LineParameter): void {
    if (!this.option.isTrailOn()) {
      return;
    }

    const canvasId: null | string = this.trailCanvas.getCanvasId();

    if (!this.elementExists(canvasId)) {
      return;
    }

    this.trailCanvas.drawLine(
        lineParam.fromX, lineParam.fromY,
        lineParam.toX, lineParam.toY,
    );
  }

  /**
   * @param {null|string} id
   * @return {boolean}
   */
  elementExists(id: null | string): boolean {
    if (id === null) {
      return false;
    }

    return this.findOverlayElement(id) !== null;
  }

  /**
   * コマンド名、アクション名を描画する
   *
   * @param {string} commandName
   * @param {string} actionName
   */
  drawText(commandName: string, actionName: string): void {
    if (!this.infoDiv || !this.findOverlayElement(this.infoDiv.id)) {
      return;
    }

    const divAction = this.actionNameDiv ? this.findOverlayElement(this.actionNameDiv.id) : null;
    if (divAction) {
      divAction.textContent = this.option.isActionTextOn() && actionName ? actionName : '';
    }

    const divCommand = this.commandDiv ? this.findOverlayElement(this.commandDiv.id) : null;
    if (divCommand) {
      if (this.option.isCommandTextOn()) {
        renderCommandArrows(divCommand, commandName);
      } else {
        divCommand.replaceChildren();
      }
    }
  }

  /**
   * テキスト要素の描画を消す
   */
  clearText(): void {
    this.drawText('', '');
  }

  /**
   * ジェスチャ描画用のキャンバス・情報要素を Open Shadow DOM 内に追加する
   */
  attachDisplay(): void {
    const shouldAttachTrail =
      this.option.isTrailOn() && !this.elementExists(this.trailCanvas.getCanvasId());
    const shouldAttachInfo = Boolean(
      this.infoDiv &&
      !this.infoDiv.isConnected &&
      (this.option.isActionTextOn() || this.option.isCommandTextOn()),
    );
    if (!shouldAttachTrail && !shouldAttachInfo) {
      return;
    }

    const shadowRoot = this.ensureOverlayHost();
    if (this.overlayHost && !this.overlayHost.isConnected) {
      document.body.appendChild(this.overlayHost);
    }

    if (shouldAttachTrail) {
      shadowRoot.appendChild(this.trailCanvas.getCanvas());
      this.trailCanvas.setCanvasSize(window.innerWidth, window.innerHeight);
      this.setCanvasStyle();
    }

    if (shouldAttachInfo && this.infoDiv) {
      shadowRoot.appendChild(this.infoDiv);
    }
  }

  /**
   * ジェスチャ描画用のキャンバス・情報要素の内容をクリアし DOM から削除する
   */
  clearDisplay(): void {
    const canvasElement = this.findOverlayElement(this.trailCanvas.getCanvasId());
    if (canvasElement) {
      this.trailCanvas.clearCanvas();
      canvasElement.remove();
    }

    if (this.infoDiv) {
      const infoElement = this.findOverlayElement(this.infoDiv.id);
      if (infoElement) {
        this.clearText();
        infoElement.remove();
      }
    }

    if (this.overlayHost?.isConnected) {
      this.overlayHost.remove();
    }
  }

  /**
   * Run the selected action.
   *
   * @param {string} actionName
   * @param {Element|null} startTarget
   * @param {string|null} linkUrl
   * @return {boolean}
   */
  exeAction(
    actionName: string,
    startTarget: Element | null,
    linkUrl: null | string = null,
  ): boolean {
    if (actionName === 'new_tab' || actionName === 'new_tab_background') {
      if (linkUrl && isSafeUrl(linkUrl)) {
        openLinkInNewTab(linkUrl, actionName === 'new_tab');
        return true;
      }
      return false;
    }

    if (!Object.prototype.hasOwnProperty.call(CONTENT_ACTION_HANDLERS, actionName)) {
      return false;
    }

    CONTENT_ACTION_HANDLERS[actionName as ContentActionCode](this, startTarget);
    return true;
  }

  /**
   * @param {Element|null} startTarget
   */
  scrollToTop(startTarget: Element | null): void {
    window.scrollTo(0, 0);
    scrollAncestors(startTarget, (element) => element.scrollTo(0, 0));
  }

  /**
   * @param {Element | null} startTarget
   */
  scrollToBottom(startTarget: Element | null): void {
    const parsedHeight = parseInt(window.getComputedStyle(document.body).height, 10);
    const bodyHeight = Number.isFinite(parsedHeight) ? parsedHeight : 0;
    const bodyScrollHeight = document.body.scrollHeight;
    const height = Math.max(bodyHeight, bodyScrollHeight);
    window.scrollTo(0, height);
    scrollAncestors(startTarget, (element) => element.scrollTo(0, element.scrollHeight));
  }
}

export default ContentScripts;
