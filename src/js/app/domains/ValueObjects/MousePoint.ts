import {GestureDirection} from '../../types/common';

/**
 * 差分ベクトルから方向を判定する（Math.atan2 の 4 象限・境界判定と同値）。
 */
export const getDirectionFromDelta = (dx: number, dy: number): GestureDirection => {
  if (dx === 0 && dy === 0) {
    return 'R';
  }
  if (dy >= -dx && dy < dx) {
    return 'R';
  }
  if (dy >= dx && dy > -dx) {
    return 'D';
  }
  if (dy <= dx && dy < -dx) {
    return 'U';
  }
  return 'L';
};

/**
 * マウス座標を表す値オブジェクト
 */
export default class MousePoint {
  public readonly x: number;
  public readonly y: number;

  /**
     *
     * @param {number} x
     * @param {number} y
     */
  constructor(x: number, y:number) {
    this.x = x;
    this.y = y;
  }

  /**
     * 二点間の距離の二乗を返す（閾値比較で Math.sqrt を回避する用途向け）
     *
     * @param {MousePoint} newPoint
     * @return {number}
     */
  public squaredDistance(newPoint: MousePoint): number {
    // Avoid Math.pow for squared difference calculation on hot mousemove path
    const dx = newPoint.x - this.x;
    const dy = newPoint.y - this.y;
    return dx * dx + dy * dy;
  }

  /**
     *
     * @param {MousePoint} newPoint
     * @return {number}
     */
  public euclideanDistance(newPoint: MousePoint): number {
    return Math.sqrt(this.squaredDistance(newPoint));
  }

  /**
     *
     * @param {MousePoint} newPoint
     * @return {GestureDirection}
     */
  public direction(newPoint: MousePoint): GestureDirection {
    return getDirectionFromDelta(newPoint.x - this.x, newPoint.y - this.y);
  }
}
