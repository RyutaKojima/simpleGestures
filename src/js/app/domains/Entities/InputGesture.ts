import {toGestureId} from '../../gestures';
import lang from '../../lang';
import LibOption from '../../lib_option';
import MousePoint from '../ValueObjects/MousePoint';
import Command from './Gestures/Command';

/**
 *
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
    this.gestureCommands = new Command();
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

    const distance = this.latestConfirmedPoint.euclideanDistance(point);
    if (distance > minDistance) {
      const newCommand = this.latestConfirmedPoint.direction(point);

      this.isUpdateLine = true;
      this.latestConfirmedPoint = point;
      this.trackingPoints.push(point);

      this.gestureCommands.add(newCommand);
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
    return lang.gesture[toGestureId(this.gestureActionCode)]?.[option.getLanguage()] ?? '';
  }
}
