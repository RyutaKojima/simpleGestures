import {isHostnameDisabled} from '../domain_matcher';
import InputGesture from '../domains/Entities/InputGesture';
import Keyboard from '../keyboard';
import Mouse from '../mouse';
import {isMacOrLinuxPlatform} from '../platform';
import {BackgroundResponse} from '../types/backgroundResponse';
import {SendMessageParameter} from '../types/common';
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
  activeAbortController: AbortController | null;
  contentScripts: ContentScripts;
  hasSyncedNextMenuSkip: boolean;
  inputGesture: InputGesture;
  inputKeyboard: Keyboard;
  isDisabled: boolean;
  isDisplayAttached: boolean;
  isScrollOffsetDirty: boolean;
  nextMenuSkip: boolean;
  onContextMenu: (event: MouseEvent) => boolean | void;
  scrollOffsetX: number;
  scrollOffsetY: number;
  sendMessageToBackground: (
    param: SendMessageParameter,
    onResponse?: (response: BackgroundResponse) => void,
  ) => void;
  shouldSuppressEarlyContextMenu: boolean;
  startTarget: Element | null;
  trackingAbortController: AbortController | null;
  trailCanvas: TrailCanvas;
  versionUp: VersionUpNotifier;
}

const RIGHT_MOUSE_BUTTON = 2;

const scrollTop = (): number =>
  document.documentElement?.scrollTop || document.body?.scrollTop || 0;

const scrollLeft = (): number =>
  document.documentElement?.scrollLeft || document.body?.scrollLeft || 0;

const updateScrollOffsetCache = (state: ContentHandlerState): void => {
  state.scrollOffsetX = scrollLeft();
  state.scrollOffsetY = scrollTop();
  state.isScrollOffsetDirty = false;
};

const addGesturePointFromEvent = (state: ContentHandlerState, event: MouseEvent): void => {
  if (state.isScrollOffsetDirty) {
    updateScrollOffsetCache(state);
  }
  state.inputGesture.addCoordinates(
    event.pageX - state.scrollOffsetX,
    event.pageY - state.scrollOffsetY,
    state.contentScripts.option.getGestureDistance(),
  );
};

const createVersionUpNotifier = (
  reloadPage: () => void,
  onInvalidated: () => void,
): VersionUpNotifier => {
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
        onInvalidated();
      }

      return true;
    },
  };

  return versionUp;
};

const computeExtensionDisabled = (state: ContentHandlerState): boolean =>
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
  event.isTrusted && !state.isDisabled && !state.inputKeyboard.isOn(Keyboard.KEY_CTRL);

/**
 * content_scripts->backgroundへのデータ送信関数を生成する
 * @param {VersionUpNotifier} versionUp
 * @return {Function}
 */
const createMessageSender = (
  versionUp: VersionUpNotifier,
): ((
  param: SendMessageParameter,
  onResponse?: (response: BackgroundResponse) => void,
) => void) => {
  return (
    param: SendMessageParameter,
    onResponse?: (response: BackgroundResponse) => void,
  ): void => {
    try {
      chrome.runtime.sendMessage(param, (response: BackgroundResponse) => {
        const lastError = chrome.runtime?.lastError;
        if (lastError) {
          const error = new Error(lastError.message ?? 'Unknown runtime error');
          if (!versionUp.updateCheckAndNotify(error)) {
            console.error(error);
          }
          onResponse?.(undefined);
          return;
        }
        onResponse?.(response);
      });
    } catch (e) {
      if (!versionUp.updateCheckAndNotify(e as Error)) {
        console.error(e);
      }
      onResponse?.(undefined);
    }
  };
};

const stopGestureTracking = (state: ContentHandlerState): void => {
  if (state.trackingAbortController) {
    state.trackingAbortController.abort();
    state.trackingAbortController = null;
  }
};

const resetActiveGesture = (state: ContentHandlerState): void => {
  stopGestureTracking(state);
  state.startTarget = null;
  state.isDisplayAttached = false;
  state.inputGesture.clear();
  state.contentScripts.clearDisplay();
};

const handleMouseMove = (state: ContentHandlerState, event: MouseEvent): void => {
  if (!event.isTrusted) {
    return;
  }

  if (
    state.isDisabled
    || state.inputKeyboard.isOn(Keyboard.KEY_CTRL)
    || (event.buttons & 2) !== 2
  ) {
    resetActiveGesture(state);
    return;
  }

  const prevCommand = state.inputGesture.gestureCommands.rawString;
  addGesturePointFromEvent(state, event);

  if (!state.inputGesture.isUpdateLine) {
    return;
  }

  const isCommandChanged = state.inputGesture.gestureCommands.rawString !== prevCommand;
  const isInitialDisplay = !state.isDisplayAttached;
  if (isCommandChanged) {
    state.inputGesture.updateAction(state.contentScripts.option);
  }
  if (isInitialDisplay) {
    state.contentScripts.attachDisplay();
    state.isDisplayAttached = true;
  }

  const from = state.inputGesture.newLineFrom;
  const to = state.inputGesture.newLineTo;
  state.contentScripts.drawTrailSegment(from.x, from.y, to.x, to.y);
  if (isCommandChanged || isInitialDisplay) {
    state.contentScripts.drawText(
      state.inputGesture.gestureCommands.displayString,
      state.inputGesture.gestureActionName(state.contentScripts.option),
    );
  }
};

const handleMouseUp = (state: ContentHandlerState, event: MouseEvent): void => {
  if (!event.isTrusted) {
    return;
  }

  if (!state.isDisabled && state.inputGesture.gestureCommands.rawString) {
    if (!state.shouldSuppressEarlyContextMenu) {
      state.nextMenuSkip = true;
      state.sendMessageToBackground({msg: 'nextMenuSkipOn'});
    }

    if (state.inputGesture.gestureActionCode) {
      const executed = state.contentScripts.exeAction(
        state.inputGesture.gestureActionCode,
        state.startTarget,
        state.inputGesture.linkUrl,
      );
      if (!executed) {
        state.sendMessageToBackground({
          event: state.inputGesture.gestureActionCode,
          href: state.inputGesture.linkUrl,
          msg: 'executeAction',
        });
      }
    }
  }

  resetActiveGesture(state);
};

const startGestureTracking = (state: ContentHandlerState): void => {
  if (state.trackingAbortController) {
    return;
  }
  const trackingAbortController = new AbortController();
  const {signal} = trackingAbortController;
  state.trackingAbortController = trackingAbortController;

  document.addEventListener('mousemove', (event: MouseEvent) => {
    handleMouseMove(state, event);
  }, {passive: true, signal});
  document.addEventListener('mouseup', (event: MouseEvent) => {
    handleMouseUp(state, event);
  }, {passive: true, signal});
  window.addEventListener('scroll', () => {
    state.isScrollOffsetDirty = true;
  }, {passive: true, signal});
};

const handleMouseDown = (
  state: ContentHandlerState,
  event: MouseEvent,
): void => {
  if (!canHandleGestureMouseEvent(state, event) || event.button !== RIGHT_MOUSE_BUTTON) {
    return;
  }

  updateScrollOffsetCache(state);
  state.startTarget = event.target as Element | null;
  state.inputGesture.setLinkUrl(Mouse.getHref(event));
  addGesturePointFromEvent(state, event);

  if (state.inputGesture.isUpdateLine) {
    state.inputGesture.updateAction(state.contentScripts.option);
  }

  if (state.trailCanvas.isConnected()) {
    state.trailCanvas.clearCanvas();
  }
  startGestureTracking(state);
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
    if (!event.isTrusted || state.isDisabled) {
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
      return;
    }

    if (state.nextMenuSkip) {
      event.preventDefault();
      state.nextMenuSkip = false;
      state.sendMessageToBackground({msg: 'nextMenuSkipOff'});
    }
  };

  return {clearTimer, onContextMenu};
};

const syncNextMenuSkipIfNeeded = (state: ContentHandlerState): void => {
  if (state.shouldSuppressEarlyContextMenu || state.hasSyncedNextMenuSkip) {
    return;
  }
  state.hasSyncedNextMenuSkip = true;
  state.sendMessageToBackground({msg: 'nextMenuSkipGet'}, (response) => {
    if (response && 'nextMenuSkip' in response && response.nextMenuSkip) {
      state.nextMenuSkip = true;
    }
  });
};

const syncActiveListeners = (state: ContentHandlerState): void => {
  const disabled = computeExtensionDisabled(state);
  state.isDisabled = disabled;

  if (disabled) {
    state.inputKeyboard.reset();
    resetActiveGesture(state);
    if (state.activeAbortController) {
      state.activeAbortController.abort();
      state.activeAbortController = null;
    }
    return;
  }

  syncNextMenuSkipIfNeeded(state);
  if (state.isDisabled || state.activeAbortController) {
    return;
  }

  const activeAbortController = new AbortController();
  const {signal} = activeAbortController;
  state.activeAbortController = activeAbortController;

  document.addEventListener('keydown', (event: KeyboardEvent): void => {
    if (event.isTrusted && !event.repeat && event.key === Keyboard.KEY_CTRL) {
      state.inputKeyboard.setOn(event.key);
    }
  }, {passive: true, signal});

  document.addEventListener('keyup', (event: KeyboardEvent): void => {
    if (event.isTrusted && event.key === Keyboard.KEY_CTRL) {
      state.inputKeyboard.setOff(event.key);
    }
  }, {passive: true, signal});

  document.addEventListener('mousedown', (event: MouseEvent) => {
    handleMouseDown(state, event);
  }, {passive: true, signal});

  document.addEventListener('contextmenu', state.onContextMenu, {signal});
};

const syncOptionsAndListeners = (
  state: ContentHandlerState,
  signal: AbortSignal,
): void => {
  void state.contentScripts.loadOption()
    .then(() => {
      if (!signal.aborted) {
        syncActiveListeners(state);
      }
    })
    .catch(console.error);
};

const registerFocusListener = (
  state: ContentHandlerState,
  signal: AbortSignal,
): void => {
  /**
   * ジェスチャ中にキーボードショートカットでタブ切り替えされると、
   * 'mouseup' が取れずに停止してしまうのでフォーカス戻ってきたときにいったんクリアする。
   */
  window.addEventListener('focus', (event: FocusEvent) => {
    if (!event.isTrusted) {
      return;
    }
    state.inputKeyboard.reset();
    resetActiveGesture(state);
    syncOptionsAndListeners(state, signal);
  }, {passive: true, signal});
};

const createHandlerState = (
  reloadPage: () => void,
): { clearTimer: () => void; state: ContentHandlerState } => {
  const trailCanvas = new TrailCanvas('gestureTrailCanvas', '1000000');
  const contentScripts = new ContentScripts(trailCanvas);
  const state = {} as ContentHandlerState;
  const versionUp = createVersionUpNotifier(reloadPage, () => syncActiveListeners(state));
  // Cache user agent OS check to avoid re-parsing on every contextmenu event
  const shouldSuppressEarlyContextMenu = isMacOrLinuxPlatform(window.navigator);
  const {clearTimer, onContextMenu} = createContextMenuHandler(
    state,
    shouldSuppressEarlyContextMenu,
  );
  Object.assign(state, {
    activeAbortController: null,
    contentScripts,
    hasSyncedNextMenuSkip: false,
    inputGesture: new InputGesture(),
    inputKeyboard: new Keyboard(),
    isDisabled: true,
    isDisplayAttached: false,
    isScrollOffsetDirty: false,
    nextMenuSkip: false,
    onContextMenu,
    scrollOffsetX: 0,
    scrollOffsetY: 0,
    sendMessageToBackground: createMessageSender(versionUp),
    shouldSuppressEarlyContextMenu,
    startTarget: null,
    trackingAbortController: null,
    trailCanvas,
    versionUp,
  });
  return {clearTimer, state};
};

export const initContentHandler = (
  options: ContentHandlerOptions = {},
): ContentHandlerInstance => {
  const reloadPage = options.reloadPage ?? location.reload.bind(location);
  const baseAbortController = new AbortController();
  const {clearTimer, state} = createHandlerState(reloadPage);

  syncOptionsAndListeners(state, baseAbortController.signal);
  registerFocusListener(state, baseAbortController.signal);

  const onStorageChanged = (
    changes: { [key: string]: chrome.storage.StorageChange },
    areaName: string,
  ): void => {
    if (areaName !== 'local' || !Object.prototype.hasOwnProperty.call(changes, 'options')) {
      return;
    }
    const nextValue = changes.options.newValue;
    state.contentScripts.applyRawOption(typeof nextValue === 'string' ? nextValue : null);
    syncActiveListeners(state);
  };
  chrome.storage?.onChanged?.addListener(onStorageChanged);

  return {
    dispose: () => {
      baseAbortController.abort();
      state.activeAbortController?.abort();
      state.activeAbortController = null;
      resetActiveGesture(state);
      clearTimer();
      chrome.storage?.onChanged?.removeListener(onStorageChanged);
    },
  };
};
