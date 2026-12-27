import {normalizeSafeHttpUrl} from './url';

/**
 * マウス関連のユーティリティ
 */
class Mouse {
  /**
   * @return {number}
   */
  static get RIGHT_BUTTON(): number {
    return 3;
  }

  /**
   * マウスイベントから、リンクURLを取得して返す
   *
   * @param {Object} mouseevent
   * @return {*}
   */
  static getHref(mouseevent: MouseEvent): null | string {
    const target = mouseevent.target as (Element & { href?: unknown }) | null;
    const parentLinkElement =
      target && typeof target.closest === 'function' ? target.closest('a') : null;

    let rawHref: unknown = null;
    if (target && target.href) {
      rawHref = target.href;
    } else if (parentLinkElement && parentLinkElement.href) {
      rawHref = parentLinkElement.href;
    }

    const baseUrl =
      typeof window !== 'undefined' && window.location
        ? window.location.href
        : undefined;
    return normalizeSafeHttpUrl(rawHref, baseUrl);
  }
}

export default Mouse;
