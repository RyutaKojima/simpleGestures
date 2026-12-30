import {isHostnameDisabled} from '../js/app/domain_matcher';
import {LanguageCode} from '../js/app/gestures';
import LibOption from '../js/app/lib_option';
import {normalizeSafeHttpUrl} from '../js/app/url';
import {addTrustedEventListener, setElementDisplay} from '../options_page/dom_utils';

export interface PopupController {
  dispose: () => void;
}

const onReady = (callback: () => void, signal: AbortSignal): void => {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', callback, {once: true, signal});
  } else {
    callback();
  }
};

const getCurrentTabHostname = (): Promise<string | null> => {
  if (!chrome.tabs?.query) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    chrome.tabs.query({active: true, currentWindow: true}, (tabs) => {
      const safeUrl = normalizeSafeHttpUrl(tabs?.[0]?.url);
      if (!safeUrl) {
        resolve(null);
        return;
      }
      resolve(new URL(safeUrl).hostname.toLowerCase());
    });
  });
};

const reflectLanguage = (language: LanguageCode): void => {
  const enDisplay = language === 'Japanese' ? 'none' : '';
  const jaDisplay = language === 'Japanese' ? '' : 'none';
  document.querySelectorAll<HTMLElement>('.class_English')
    .forEach((el) => setElementDisplay(el, enDisplay));
  document.querySelectorAll<HTMLElement>('.class_Japanese')
    .forEach((el) => setElementDisplay(el, jaDisplay));
};

const reflectState = (option: LibOption, hostname: string | null): void => {
  const enabledInput = document.getElementById('popup_enabled') as HTMLInputElement | null;
  if (enabledInput) {
    enabledInput.checked = option.getEnabled();
  }

  const siteSection = document.getElementById('popup_site_section');
  const hostElement = document.getElementById('popup_current_host');
  const disableSiteInput = document.getElementById('popup_disable_site') as HTMLInputElement | null;
  if (!hostname) {
    siteSection?.classList.add('is-hidden');
    return;
  }

  siteSection?.classList.remove('is-hidden');
  if (hostElement) {
    hostElement.textContent = hostname;
  }
  if (disableSiteInput) {
    disableSiteInput.checked = isHostnameDisabled(hostname, option.getDisabledDomains());
  }
};

const updateDisabledDomains = (
  option: LibOption,
  hostname: string,
  shouldDisable: boolean,
): void => {
  const current = option.getDisabledDomains();
  const next = shouldDisable
    ? [...current, hostname]
    : current.filter((pattern) => !isHostnameDisabled(hostname, [pattern]));
  option.setParam('disabled_domains', next);
  void option.save().catch(console.error);
};

const registerPopupEvents = (
  option: LibOption,
  hostname: string | null,
  signal: AbortSignal,
): void => {
  const enabledInput = document.getElementById('popup_enabled') as HTMLInputElement | null;
  if (enabledInput) {
    addTrustedEventListener(enabledInput, 'change', (event) => {
      const target = event.currentTarget as HTMLInputElement;
      option.setParam('enabled', target.checked);
      void option.save().catch(console.error);
    }, signal);
  }

  const disableSiteInput = document.getElementById('popup_disable_site') as HTMLInputElement | null;
  if (disableSiteInput && hostname) {
    addTrustedEventListener(disableSiteInput, 'change', (event) => {
      const target = event.currentTarget as HTMLInputElement;
      updateDisabledDomains(option, hostname, target.checked);
      reflectState(option, hostname);
    }, signal);
  }

  const openOptionsButton = document.getElementById('popup_open_options');
  if (openOptionsButton) {
    addTrustedEventListener(openOptionsButton, 'click', () => {
      void Promise.resolve(chrome.runtime.openOptionsPage()).catch(console.error);
    }, signal);
  }
};

/**
 * ツールバーポップアップを初期化する
 */
export const initPopup = async (): Promise<PopupController> => {
  const abortController = new AbortController();
  const option = new LibOption();
  const {signal} = abortController;

  const [, hostname] = await Promise.all([option.load(), getCurrentTabHostname()]);

  onReady(() => {
    reflectLanguage(option.getLanguage());
    reflectState(option, hostname);
    registerPopupEvents(option, hostname, signal);
  }, signal);

  return {
    dispose: () => {
      abortController.abort();
    },
  };
};
