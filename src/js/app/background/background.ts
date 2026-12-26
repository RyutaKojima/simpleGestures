import {BackgroundResponse} from '../types/backgroundResponse';
import actionOpenOptionPage from './Action/open_option_page';
import {backgroundActions} from './backgroundActions';

let nextMenuSkip = false;

/**
 * フロントからのメッセージリクエストに対する処理
 */
const handleMessage = (request: unknown): BackgroundResponse => {
  if (!request || typeof request !== 'object') {
    return {message: 'unknown command'};
  }

  const message = request as Record<string, unknown>;
  switch (message.msg) {
    case 'executeAction': {
      const eventName = typeof message.event === 'string' ? message.event : '';
      const href = typeof message.href === 'string' ? message.href : null;
      const wasExecuted = backgroundActions(eventName, href);
      return {wasExecuted};
    }
    case 'nextMenuSkipGet':
      return {nextMenuSkip};
    case 'nextMenuSkipOff':
      nextMenuSkip = false;
      return;
    case 'nextMenuSkipOn':
      nextMenuSkip = true;
      return;
    default:
      return {message: 'unknown command'};
  }
};

/**
 * フロントサイドからのメッセージ受信した時に発生するイベント
 */
chrome.runtime.onMessage.addListener((
    request: unknown,
    _sender,
    sendResponse,
) => {
  sendResponse(handleMessage(request));
});

/**
 * 拡張機能がインストール/アップデートされたときに発生するイベント
 */
chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    actionOpenOptionPage().then();
  }
});
