import {isHostnameDisabled} from '../domain_matcher';
import InputGesture from '../domains/Entities/InputGesture';
import MousePoint from '../domains/ValueObjects/MousePoint';
import Keyboard from '../keyboard';
import Mouse from '../mouse';
import {isMacOrLinuxPlatform} from '../platform';
import {BackgroundResponse} from '../types/backgroundResponse';
import {LineParameter, SendMessageParameter} from '../types/common';
import ContentScripts from './content_scripts';
import TrailCanvas from './trail_canvas';

export interface ContentHandlerInstance {
  dispose: () => void;
}

export interface ContentHandlerOptions {
  reloadPage?: () => void;
}

interface VersionUpNotifier {
  confirmText: string;
  isAlreadyConfirmed: boolean;
  updateCheckAndNotify: (error: Error) => boolean;
}

interface ContentHandlerState {
  contentScripts: ContentScripts;
  inputGesture: InputGesture;
  inputKeyboard: Keyboard;
  nextMenuSkip: boolean;
  sendMessageToBackground: (param: SendMessageParameter) => Promise<BackgroundResponse>;
  startTarget: Element | null;
  trailCanvas: TrailCanvas;
  versionUp: VersionUpNotifier;
}

const RIGHT_MOUSE_BUTTON = 2;

const scrollTop = (): number =>
  document.documentElement?.scrollTop || document.body?.scrollTop || 0;

const scrollLeft = (): number =>
  document.documentElement?.scrollLeft || document.body?.scrollLeft || 0;

const getViewportMousePoint = (event: MouseEvent): MousePoint =>
  new MousePoint(event.pageX - scrollLeft(), event.pageY - scrollTop());

const createVersionUpNotifier = (reloadPage: () => void): VersionUpNotifier => {
  const versionUp: VersionUpNotifier = {
    confirmText: [
      'simpleGesturesが更新されました。',
      '画面をリロードするまで一時的に機能がOFFになります。',
      '',
      '画面をリロードしますか？',
    ].join('\n'),
    isAlreadyConfirmed: false,
    updateCheckAndNotify: (error: Error): boolean => {
      if (error.message !== 'Extension context invalidated.') {
        return false;
      }

      if (!versionUp.isAlreadyConfirmed) {
        if (window.confirm(versionUp.confirmText)) {
          reloadPage();
        }

        versionUp.isAlreadyConfirmed = true;
      }

      return true;
    },
  };

  return versionUp;
};

const isExtensionDisabled = (state: ContentHandlerState): boolean =>
  !state.contentScripts.option.getEnabled()
  || state.versionUp.isAlreadyConfirmed
  || isHostnameDisabled(
    window.location.hostname,
    state.contentScripts.option.getDisabledDomains(),
  );

// Ctrlが押された状態だと、マウスジェスチャ無効な仕様
const canHandleGestureMouseEvent = (
  state: ContentHandlerState,
  event: MouseEvent,
): boolean =>
  event.isTrusted && !isExtensionDisabled(state) && !state.inputKeyboard.isOn(Keyboard.KEY_CTRL);

/**
 * content_scripts->backgroundへのデータ送信関数を生成する
 * @param {VersionUpNotifier} versionUp
 * @return {Function}
 */
const createMessageSender = (
  versionUp: VersionUpNotifier,
): ((param: SendMessageParameter) => Promise<BackgroundResponse>) => {
  return (param: SendMessageParameter): Promise<BackgroundResponse> =>
    new Promise((resolve) => {
      try {
        chrome.runtime.sendMessage(param, (response: BackgroundResponse) => {
          const lastError = chrome.runtime?.lastError;
          if (lastError) {
            const error = new Error(lastError.message ?? 'Unknown runtime error');
            if (!versionUp.updateCheckAndNotify(error)) {
              console.error(error);
            }
            resolve(undefined);
            return;
          }
          resolve(response);
        });
      } catch (e) {
        if (!versionUp.updateCheckAndNotify(e as Error)) {
          console.error(e);
        }
        resolve(undefined);
      }
    });
};

const handleMouseDown = (
  state: ContentHandlerState,
  event: MouseEvent,
): void => {
  if (!event.isTrusted || isExtensionDisabled(state)) {
    return;
  }

  if (state.inputKeyboard.isOn(Keyboard.KEY_CTRL)) {
    return;
  }

  if (event.button !== RIGHT_MOUSE_BUTTON) {
    return;
  }

  state.startTarget = event.target as Element | null;
  state.inputGesture
    .setLinkUrl(Mouse.getHref(event))
    .addPoint(getViewportMousePoint(event), state.contentScripts.option.getGestureDistance());

  if (state.inputGesture.isUpdateLine) {
    state.inputGesture.updateAction(state.contentScripts.option);
  }

  state.trailCanvas.clearCanvas();
};

const handleMouseMove = (state: ContentHandlerState, event: MouseEvent): void => {
  if (!canHandleGestureMouseEvent(state, event)) {
    return;
  }

  if ((event.buttons & 2) !== 2) {
    return;
  }

  state.inputGesture.addPoint(
    getViewportMousePoint(event),
    state.contentScripts.option.getGestureDistance(),
  );

  if (state.inputGesture.isUpdateLine) {
    state.inputGesture.updateAction(state.contentScripts.option);
    state.contentScripts.attachDisplay();

    const listParam: LineParameter = {
      fromX: state.inputGesture.newLineFrom.x,
      fromY: state.inputGesture.newLineFrom.y,
      toX: state.inputGesture.newLineTo.x,
      toY: state.inputGesture.newLineTo.y,
    };
    state.contentScripts.draw(
      listParam,
      state.inputGesture.gestureCommands.displayString,
      state.inputGesture.gestureActionName(state.contentScripts.option),
    );
  }
};

const handleMouseUp = (state: ContentHandlerState, event: MouseEvent): void => {
  if (!event.isTrusted || isExtensionDisabled(state)) {
    return;
  }

  if (state.inputGesture.gestureCommands.rawString) {
    state.nextMenuSkip = true;
    void state.sendMessageToBackground({msg: 'nextMenuSkipOn'});

    if (state.inputGesture.gestureActionCode) {
      const executed = state.contentScripts.exeAction(
        state.inputGesture.gestureActionCode,
        state.startTarget,
        state.inputGesture.linkUrl,
      );
      if (!executed) {
        void state.sendMessageToBackground({
          event: state.inputGesture.gestureActionCode,
          href: state.inputGesture.linkUrl,
          msg: 'executeAction',
        });
      }
    }
  }

  state.startTarget = null;
  state.inputGesture.clear();
  state.contentScripts.clearDisplay();
};

/**
 * コンテキストメニューの呼び出しをされたときに実行されるイベントを生成する。
 * falseを返すと、コンテキストメニューを無効にする。
 */
const createContextMenuHandler = (
  state: ContentHandlerState,
  shouldSuppressEarlyContextMenu: boolean,
): { clearTimer: () => void; onContextMenu: (event: MouseEvent) => boolean | void } => {
  let timerId: ReturnType<typeof setTimeout> | null = null;

  const clearTimer = (): void => {
    if (timerId) {
      clearTimeout(timerId);
      timerId = null;
    }
  };

  const onContextMenu = (event: MouseEvent): boolean | void => {
    if (!event.isTrusted || isExtensionDisabled(state)) {
      return;
    }

    // NOTE: Chrome/ChromiumではmacOS/Linuxのcontextmenuがmouse-down側で処理され、
    //       ジェスチャ操作と衝突するので
    //       ダブルクリック時にメニューイベントとして扱う
    if (shouldSuppressEarlyContextMenu) {
      if (timerId) {
        clearTimer();
        return true;
      }

      timerId = setTimeout(() => {
        timerId = null;
      }, 500);

      event.preventDefault();
    }

    if (state.nextMenuSkip) {
      event.preventDefault();
    }

    state.nextMenuSkip = false;
    void state.sendMessageToBackground({msg: 'nextMenuSkipOff'});
  };

  return {clearTimer, onContextMenu};
};

const registerEventListeners = (
  state: ContentHandlerState,
  abortController: AbortController,
  onContextMenu: (event: MouseEvent) => boolean | void,
): void => {
  const {signal} = abortController;

  /**
   * ジェスチャ中にキーボードショートカットでタブ切り替えされると、
   * 'mouseup' が取れずに停止してしまうのでフォーカス戻ってきたときにいったんクリアする。
   */
  window.addEventListener('focus', (event: FocusEvent) => {
    if (!event.isTrusted) {
      return;
    }
    state.inputKeyboard.reset();
    state.inputGesture.clear();
    void state.contentScripts.loadOption().catch(console.error);
  }, {signal});

  document.addEventListener('keydown', (event: KeyboardEvent): void => {
    if (!event.isTrusted) {
      return;
    }
    if (!event.repeat) {
      state.inputKeyboard.setOn(event.key);
    }
  }, {signal});

  document.addEventListener('keyup', (event: KeyboardEvent): void => {
    if (!event.isTrusted) {
      return;
    }
    state.inputKeyboard.setOff(event.key);
  }, {signal});

  document.addEventListener('mousedown', (event: MouseEvent) => {
    handleMouseDown(state, event);
  }, {signal});
  document.addEventListener('mousemove', (event: MouseEvent) => {
    handleMouseMove(state, event);
  }, {signal});
  document.addEventListener('mouseup', (event: MouseEvent) => {
    handleMouseUp(state, event);
  }, {signal});
  document.addEventListener('contextmenu', onContextMenu, {signal});
};

export const initContentHandler = (
  options: ContentHandlerOptions = {},
): ContentHandlerInstance => {
  const reloadPage = options.reloadPage ?? location.reload.bind(location);
  const versionUp = createVersionUpNotifier(reloadPage);
  const trailCanvas = new TrailCanvas('gestureTrailCanvas', '1000000');
  const contentScripts = new ContentScripts(trailCanvas);
  const state: ContentHandlerState = {
    contentScripts,
    inputGesture: new InputGesture(),
    inputKeyboard: new Keyboard(),
    nextMenuSkip: false,
    sendMessageToBackground: createMessageSender(versionUp),
    startTarget: null,
    trailCanvas,
    versionUp,
  };

  void contentScripts.loadOption().catch(console.error);

  const onStorageChanged = (
    changes: { [key: string]: chrome.storage.StorageChange },
    areaName: string,
  ): void => {
    if (areaName !== 'local' || !Object.prototype.hasOwnProperty.call(changes, 'options')) {
      return;
    }
    const nextValue = changes.options.newValue;
    state.contentScripts.applyRawOption(typeof nextValue === 'string' ? nextValue : null);
  };
  chrome.storage?.onChanged?.addListener(onStorageChanged);

  void state.sendMessageToBackground({msg: 'nextMenuSkipGet'}).then((response) => {
    if (response && 'nextMenuSkip' in response && response.nextMenuSkip) {
      state.nextMenuSkip = true;
    }
  });

  // Cache user agent OS check to avoid re-parsing on every contextmenu event
  const shouldSuppressEarlyContextMenu = isMacOrLinuxPlatform(window.navigator);
  const {clearTimer, onContextMenu} = createContextMenuHandler(
    state,
    shouldSuppressEarlyContextMenu,
  );
  const abortController = new AbortController();
  registerEventListeners(state, abortController, onContextMenu);

  return {
    dispose: () => {
      abortController.abort();
      clearTimer();
      chrome.storage?.onChanged?.removeListener(onStorageChanged);
    },
  };
};
