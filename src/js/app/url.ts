const HTTP_PROTOCOLS = new Set(['http:', 'https:']);
const TAB_PROTOCOLS = new Set([
  'chrome-extension:',
  'chrome:',
  'http:',
  'https:',
]);

/**
 * URL 文字列を検証し、安全な http/https URL であれば正規化済みの href を返す。
 * 不正な入力や非許可スキームの場合は null を返す。
 */
export const normalizeSafeHttpUrl = (
  url: unknown,
  baseUrl?: string,
): string | null => {
  if (typeof url !== 'string' || !url) {
    return null;
  }

  try {
    const parsedUrl = baseUrl ? new URL(url, baseUrl) : new URL(url);
    if (HTTP_PROTOCOLS.has(parsedUrl.protocol)) {
      return parsedUrl.href;
    }
  } catch {
    // Invalid URL
  }

  return null;
};

/**
 * 外部リンクとして開いてよい安全な URL（http:/https:）か判定する。
 */
export const isSafeUrl = (url: null | string): boolean =>
  normalizeSafeHttpUrl(url) !== null;

/**
 * タブ生成に渡してよい安全な URL（http:/https:/chrome:/chrome-extension:）か判定する。
 */
export const isSafeTabUrl = (url: null | string): boolean => {
  if (typeof url !== 'string' || !url) {
    return false;
  }

  try {
    const parsedUrl = new URL(url, 'chrome-extension://dummy/');
    return TAB_PROTOCOLS.has(parsedUrl.protocol);
  } catch {
    return false;
  }
};
