import {GESTURE_LABEL_MAP, GestureId, toGestureId} from '../../gestures';
import LibOption from '../../lib_option';
import MousePoint, {getDirectionFromDelta} from '../ValueObjects/MousePoint';
import Command from './Gestures/Command';

/**
 * 入力中のマウスジェスチャ状態とコマンド判定を管理する
 */
export default class InputGesture {
  public isUpdateLine = false;

  public linkUrl: string | null = null;

  public latestConfirmedPoint: MousePoint | null = null;
  public trackingPoints: MousePoint[] = [];

  public gestureCommands: Command = new Command();

  public gestureActionCode: string | null = null;

  /**
     * @return {number}
     */
  static get GESTURE_START_DISTANCE(): number {
    return 10;
  }

  /**
     *
     */
  constructor() {
    this.clear();
  }

  /**
     *
     */
  public clear(): void {
    this.isUpdateLine = false;
    this.linkUrl = null;
    this.latestConfirmedPoint = null;
    this.trackingPoints = [];
    this.gestureCommands.clear();
    this.gestureActionCode = null;
  }

  /**
     *
     * @param {string|null} linkUrl
     * @return {this}
     */
  public setLinkUrl(linkUrl: string | null): this {
    this.linkUrl = linkUrl;

    return this;
  }

  /**
     * 座標を追加する（閾値未満の移動時は MousePoint を生成しない）
     */
  public addCoordinates(
    x: number,
    y: number,
    minDistance: number = InputGesture.GESTURE_START_DISTANCE,
  ): this {
    this.isUpdateLine = false;

    if (this.latestConfirmedPoint === null) {
      const point = new MousePoint(x, y);
      this.latestConfirmedPoint = point;
      this.trackingPoints = [point];
      return this;
    }

    const dx = x - this.latestConfirmedPoint.x;
    const dy = y - this.latestConfirmedPoint.y;
    if (dx * dx + dy * dy > minDistance * minDistance) {
      const point = new MousePoint(x, y);
      this.isUpdateLine = true;
      this.latestConfirmedPoint = point;
      this.trackingPoints.push(point);
      this.gestureCommands.add(getDirectionFromDelta(dx, dy));
    }

    return this;
  }

  /**
     *
     * @param {MousePoint} point
     * @param {number} minDistance
     * @return {this}
     */
  public addPoint(
    point: MousePoint,
    minDistance: number = InputGesture.GESTURE_START_DISTANCE,
  ): this {
    this.isUpdateLine = false;

    if (this.latestConfirmedPoint === null) {
      this.latestConfirmedPoint = point;
      this.trackingPoints = [point];
      return this;
    }

    const dx = point.x - this.latestConfirmedPoint.x;
    const dy = point.y - this.latestConfirmedPoint.y;
    if (dx * dx + dy * dy > minDistance * minDistance) {
      this.isUpdateLine = true;
      this.latestConfirmedPoint = point;
      this.trackingPoints.push(point);
      this.gestureCommands.add(getDirectionFromDelta(dx, dy));
    }

    return this;
  }

  /**
     *
     * @param {LibOption} option
     * @return {this}
     */
  public updateAction(option: LibOption): this {
    this.gestureActionCode = option.getGestureActionName(this.gestureCommands.rawString);
    return this;
  }

  /**
     * @return {MousePoint}
     */
  public get newLineFrom(): MousePoint {
    if (this.trackingPoints.length >= 2) {
      return this.trackingPoints[this.trackingPoints.length - 2];
    }
    return new MousePoint(0, 0);
  }

  /**
     * @return {MousePoint}
     */
  public get newLineTo(): MousePoint {
    if (this.trackingPoints.length >= 1) {
      return this.trackingPoints[this.trackingPoints.length - 1];
    }
    return new MousePoint(0, 0);
  }

  /**
     *
     * @param {LibOption} option
     * @return {string}
     */
  public gestureActionName(option: LibOption): string {
    if (!this.gestureActionCode) {
      return '';
    }
    const gestureId = toGestureId(this.gestureActionCode);
    if (!Object.prototype.hasOwnProperty.call(GESTURE_LABEL_MAP, gestureId)) {
      return '';
    }
    return GESTURE_LABEL_MAP[gestureId as GestureId][option.getLanguage()];
  }
}
