import TrailCanvas from '../content/trail_canvas';
import InputGesture from '../domains/Entities/InputGesture';
import MousePoint from '../domains/ValueObjects/MousePoint';
import Keyboard from '../keyboard';
import Mouse, {HTMLChildElement, HTMLElementEvent} from '../mouse';
import {isMacOrLinuxPlatform} from '../platform';
import {backgroundResponse} from '../types/backgroundResponse';
import {LineParameter, SendMessageParameter} from '../types/common';
import ContentScripts from './content_scripts';

const scrollTop = (): number =>
  (document.documentElement && document.documentElement.scrollTop) ||
  (document.body && document.body.scrollTop);

const scrollLeft = (): number =>
  (document.documentElement && document.documentElement.scrollLeft) ||
  (document.body && document.body.scrollLeft);

(function() {
  const inputMouse: Mouse = new Mouse();
  const inputKeyboard: Keyboard = new Keyboard();
  const inputGesture: InputGesture = new InputGesture();
  const trailCanvas: TrailCanvas = new TrailCanvas('gestureTrailCanvas', '1000000');
  const contentScripts: ContentScripts = new ContentScripts(trailCanvas);
  let nextMenuSkip = false;
  let startTarget: Element | null = null;
  // Map event.button to event.which format
  const buttonMap: { [key: number]: number } = {0: 1, 1: 2, 2: 3, 3: 8, 4: 9};

  const versionUp = {
    confirmText: [
      'simpleGesturesが更新されました。',
      '画面をリロードするまで一時的に機能がOFFになります。',
      '',
      '画面をリロードしますか？',
    ].join('\n'),
    isAlreadyConfirmed: false,
    isUpdated: false,
    updateCheckAndNotify: (error: Error): boolean => {
      if (error.message !== 'Extension context invalidated.') {
        return false;
      }

      versionUp.isUpdated = true;

      if (!versionUp.isAlreadyConfirmed) {
        if (window.confirm(versionUp.confirmText)) {
          location.reload();
        }

        versionUp.isAlreadyConfirmed = true;
      }

      return true;
    },
  };

  const isExtensionDisabled = (): boolean => {
    if (!contentScripts.option.getEnabled()) {
      return true;
    }
    if (versionUp.isAlreadyConfirmed) {
      return true;
    }

    return false;
  };

  /**
   * content_scripts->backgroundへのデータ送信
   * @param {SendMessageParameter} param
   * @return {Promise}
   */
  const sendMessageToBackground =
    (param: SendMessageParameter): Promise<backgroundResponse> => {
      return new Promise((resolve) => {
        try {
          chrome.runtime.sendMessage(param, (response) => {
            resolve(response);
          });
        } catch (e) {
          if (!versionUp.updateCheckAndNotify(e)) {
            console.error(e);
          }
        }
      });
    };

  /**
   * 画面表示をすべてクリア
   */
  const clearAllDisplay = (): void => {
    if (trailCanvas) {
      const canvasElementId = document.getElementById(trailCanvas.getCanvasId());
      if (canvasElementId) {
        trailCanvas.clearCanvas();
        document.body.removeChild(canvasElementId);
      }
    }

    if (contentScripts.infoDiv) {
      const infoElementId = document.getElementById(contentScripts.infoDiv.id);
      if (infoElementId) {
        contentScripts.clearText();
        document.body.removeChild(infoElementId);
      }
    }
  };

  contentScripts.loadOption().then(null);

  (async () => {
    const initialNextMenuSkip =
      await sendMessageToBackground({
        msg: 'nextMenuSkipGet',
      }) as { nextMenuSkip: boolean };

    if (initialNextMenuSkip?.nextMenuSkip) {
      nextMenuSkip = true;
    }
  })();

  // ------------------------------------------------------------------------
  // Event Handler
  // ------------------------------------------------------------------------
  /**
   * ジェスチャ中にキーボードショートカットでタブ切り替えされると、'mouseup' が取れずに停止してしまうのでフォーカス戻ってきたときにいったんクリアする。
   */
  window.addEventListener('focus', async (event: FocusEvent) => {
    if (!event.isTrusted) {
      return;
    }
    inputKeyboard.reset();
    inputGesture.clear();

    await contentScripts.loadOption();
  });

  document.addEventListener('keydown', (event: KeyboardEvent): void => {
    if (!event.isTrusted) {
      return;
    }
    if (!event.repeat) {
      inputKeyboard.setOn(event.key);
    }
  });

  document.addEventListener('keyup', (event: KeyboardEvent): void => {
    if (!event.isTrusted) {
      return;
    }
    inputKeyboard.setOff(event.key);
  });

  document.addEventListener('mousedown', async (event: HTMLElementEvent<HTMLChildElement>) => {
    if (!event.isTrusted) {
      return;
    }
    if (isExtensionDisabled()) {
      return;
    }

    contentScripts.loadOption().then();

    // Ctrlが押された状態だと、マウスジェスチャ無効な仕様
    if (inputKeyboard.isOn(Keyboard.KEY_CTRL)) {
      return;
    }

    const buttonId = buttonMap[event.button] || event.button;
    inputMouse.setOn(buttonId);

    if (buttonId !== Mouse.RIGHT_BUTTON) {
      return;
    }

    startTarget = event.target;

    inputGesture
      .setLinkUrl(Mouse.getHref(event))
      .addPoint(new MousePoint(event.pageX - scrollLeft(), event.pageY - scrollTop()));

    if (inputGesture.isUpdateLine) {
      inputGesture.updateAction(contentScripts.option);
    }

    trailCanvas.clearCanvas();
  });

  document.addEventListener('mousemove', async (event: MouseEvent) => {
    if (!event.isTrusted) {
      return;
    }
    if (isExtensionDisabled()) {
      return;
    }

    // Ctrlが押された状態だと、マウスジェスチャ無効な仕様
    if (inputKeyboard.isOn(Keyboard.KEY_CTRL)) {
      return;
    }

    if ((event.buttons & 2) !== 2) {
      return;
    }

    inputGesture
      .addPoint(new MousePoint(event.pageX - scrollLeft(), event.pageY - scrollTop()));

    if (inputGesture.isUpdateLine) {
      inputGesture.updateAction(contentScripts.option);

      if (trailCanvas.getCanvasId() && contentScripts.option.isTrailOn()) {
        const canvasElementId = document.getElementById(trailCanvas.getCanvasId());
        if (!canvasElementId) {
          document.body.appendChild(trailCanvas.getCanvas());
          trailCanvas.setCanvasSize(window.innerWidth, window.innerHeight);
          contentScripts.setCanvasStyle();
        }
      }

      if (
        contentScripts.infoDiv &&
        !contentScripts.infoDiv.isConnected &&
        (contentScripts.option.isActionTextOn() || contentScripts.option.isCommandTextOn())
      ) {
        document.body.appendChild(contentScripts.infoDiv);
      }

      const listParam: LineParameter = {
        fromX: inputGesture.newLineFrom.x,
        fromY: inputGesture.newLineFrom.y,
        toX: inputGesture.newLineTo.x,
        toY: inputGesture.newLineTo.y,
      };
      contentScripts.draw(
        listParam,
        inputGesture.gestureCommands.displayString,
        inputGesture.gestureActionName(contentScripts.option),
      );
    }
  });

  document.addEventListener('mouseup', (event: MouseEvent) => {
    if (!event.isTrusted) {
      return;
    }
    const buttonId = buttonMap[event.button] || event.button;
    inputMouse.setOff(buttonId);

    if (isExtensionDisabled()) {
      return;
    }

    if (inputGesture.gestureCommands.rawString) {
      nextMenuSkip = true;
      sendMessageToBackground({msg: 'nextMenuSkipOn'}).then();

      if (inputGesture.gestureActionCode) {
        if (!contentScripts.exeAction(inputGesture.gestureActionCode, startTarget)) {
          sendMessageToBackground({
            event: inputGesture.gestureActionCode,
            href: inputGesture.linkUrl,
            msg: 'executeAction',
          }).then();
        }
      }
    }

    startTarget = null;
    inputGesture.clear();
    clearAllDisplay();
  });

  let timerId: ReturnType<typeof setTimeout> | null = null;
  // Cache user agent OS check to avoid re-parsing on every contextmenu event
  const shouldSuppressEarlyContextMenu = isMacOrLinuxPlatform(window.navigator);

  /**
   * コンテキストメニューの呼び出しをされたときに実行されるイベント。
   * falseを返すと、コンテキストメニューを無効にする。
   */
  document.addEventListener('contextmenu', (event: MouseEvent) => {
    if (!event.isTrusted) {
      return;
    }
    if (isExtensionDisabled()) {
      return;
    }

    // NOTE: Chrome/ChromiumではmacOS/Linuxのcontextmenuがmouse-down側で処理され、
    //       ジェスチャ操作と衝突するので
    //       ダブルクリック時にメニューイベントとして扱う
    if (shouldSuppressEarlyContextMenu) {
      if (timerId) {
        clearTimeout(timerId);
        timerId = null;
        return true;
      }

      timerId = setTimeout(() => {
        timerId = null;
      }, 500);

      event.preventDefault();
    }

    if (nextMenuSkip) {
      event.preventDefault();
    }

    nextMenuSkip = false;
    sendMessageToBackground({msg: 'nextMenuSkipOff'}).then();
  });
})();
