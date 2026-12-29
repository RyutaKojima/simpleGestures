export interface NavigatorWithUserAgentData {
  userAgent?: string;
  userAgentData?: {
    platform?: string;
  };
}

const MOBILE_UA_PATTERN = /android|iphone|ipad|ipod/i;
const MAC_UA_PATTERN = /macintosh|mac os x/i;
const MAC_OR_LINUX_UA_PATTERN = /macintosh|mac os x|linux/i;

/**
 * macOS 環境かを判定する。
 * Chrome/Chromium では Client Hints（userAgentData.platform）を優先し、
 * 未対応環境（jsdom 等）では userAgent にフォールバックする。
 */
export const isMacPlatform = (
  nav: NavigatorWithUserAgentData = window.navigator,
): boolean => {
  const clientHintPlatform = nav.userAgentData?.platform;
  if (typeof clientHintPlatform === 'string' && clientHintPlatform.length > 0) {
    return clientHintPlatform.toLowerCase() === 'macos';
  }

  const userAgent = nav.userAgent ?? '';
  if (MOBILE_UA_PATTERN.test(userAgent)) {
    return false;
  }

  return MAC_UA_PATTERN.test(userAgent);
};

/**
 * macOS または Linux 環境かを判定する。
 * Chrome/Chromium では Client Hints（userAgentData.platform）を優先し、
 * 未対応環境（jsdom 等）では userAgent にフォールバックする。
 */
export const isMacOrLinuxPlatform = (
  nav: NavigatorWithUserAgentData = window.navigator,
): boolean => {
  const clientHintPlatform = nav.userAgentData?.platform;
  if (typeof clientHintPlatform === 'string' && clientHintPlatform.length > 0) {
    const normalized = clientHintPlatform.toLowerCase();
    return normalized === 'macos' || normalized === 'linux';
  }

  const userAgent = nav.userAgent ?? '';
  if (MOBILE_UA_PATTERN.test(userAgent)) {
    return false;
  }

  return MAC_OR_LINUX_UA_PATTERN.test(userAgent);
};
