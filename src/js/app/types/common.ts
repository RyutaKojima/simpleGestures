export interface GestureOptions {
  href: string | null;
}

export interface ExecuteActionMessage {
  event: string;
  href?: string | null;
  msg: 'executeAction';
}

export interface NextMenuSkipMessage {
  msg: 'nextMenuSkipGet' | 'nextMenuSkipOff' | 'nextMenuSkipOn';
}

export type BackgroundMessage = ExecuteActionMessage | NextMenuSkipMessage;
export type SendMessageParameter = BackgroundMessage;

export interface LineParameter {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
}
