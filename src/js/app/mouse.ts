import {normalizeSafeHttpUrl} from './url';

/**
 * マウス関連のユーティリティ
 */
class Mouse {
  /**
   * マウスイベントから、リンクURLを取得して返す
   *
   * @param {Object} mouseevent
   * @return {*}
   */
  static getHref(mouseevent: MouseEvent): null | string {
    const target = mouseevent.target as (Element & { href?: unknown }) | null;
    if (!target) {
      return null;
    }

    let rawHref: unknown = target.href || null;
    if (!rawHref && typeof target.closest === 'function') {
      rawHref = target.closest('a')?.href || null;
    }
    if (!rawHref) {
      return null;
    }

    const baseUrl =
      typeof window !== 'undefined' && window.location
        ? window.location.href
        : undefined;
    return normalizeSafeHttpUrl(rawHref, baseUrl);
  }
}

export default Mouse;
