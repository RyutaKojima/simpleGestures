import {backgroundResponse} from '../types/backgroundResponse';
import {SendMessageParameter} from '../types/common';
import actionOpenOptionPage from './Action/open_option_page';
import {backgroundActions} from './backgroundActions';

const NEXT_MENU_SKIP_KEY = 'nextMenuSkip';
let nextMenuSkipFallback = false;

const getNextMenuSkip = (): Promise<boolean> => {
  const sessionStorage = chrome.storage?.session;
  if (!sessionStorage) {
    return Promise.resolve(nextMenuSkipFallback);
  }
  return new Promise((resolve) => {
    sessionStorage.get(NEXT_MENU_SKIP_KEY, (result) => {
      if (chrome.runtime?.lastError) {
        resolve(nextMenuSkipFallback);
        return;
      }
      const value = Boolean(result?.[NEXT_MENU_SKIP_KEY]);
      nextMenuSkipFallback = value;
      resolve(value);
    });
  });
};

const setNextMenuSkip = (value: boolean): Promise<void> => {
  nextMenuSkipFallback = value;
  const sessionStorage = chrome.storage?.session;
  if (!sessionStorage) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    sessionStorage.set({[NEXT_MENU_SKIP_KEY]: value}, () => {
      if (chrome.runtime?.lastError) {
        console.error(chrome.runtime.lastError.message);
      }
      resolve();
    });
  });
};

const handleMessage = (
  request: SendMessageParameter,
  sendResponse: (response?: backgroundResponse) => void,
): boolean | void => {
  switch (request.msg) {
    case 'executeAction': {
      const wasExecuted = backgroundActions(request.event, request.href);
      sendResponse({wasExecuted});
      return;
    }
    case 'nextMenuSkipGet':
      void getNextMenuSkip().then((nextMenuSkip) => sendResponse({nextMenuSkip}));
      return true;
    case 'nextMenuSkipOff':
      void setNextMenuSkip(false).then(() => sendResponse(undefined));
      return true;
    case 'nextMenuSkipOn':
      void setNextMenuSkip(true).then(() => sendResponse(undefined));
      return true;
    default:
      sendResponse({message: 'unknown command'});
      return;
  }
};

/**
 * フロントサイドからのメッセージ受信した時に発生するイベント
 */
chrome.runtime.onMessage.addListener((
  request: SendMessageParameter,
  _sender: chrome.runtime.MessageSender,
  sendResponse: (response?: backgroundResponse) => void,
) => {
  if (request && typeof request.msg === 'string') {
    return handleMessage(request, sendResponse);
  }
  sendResponse({message: 'unknown command'});
  return;
});

/**
 * 拡張機能がインストール/アップデートされたときに発生するイベント
 */
chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    void actionOpenOptionPage().catch(console.error);
  }
});
