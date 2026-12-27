export type GestureDirection = 'R' | 'D' | 'U' | 'L';

export interface GestureOptions {
    href: string | null;
}

export type SendMessageParameter =
  | { event: string; href: string | null; msg: 'executeAction' }
  | { msg: 'nextMenuSkipGet' }
  | { msg: 'nextMenuSkipOff' }
  | { msg: 'nextMenuSkipOn' };

export interface LineParameter {
    fromX: number;
    fromY: number;
    toX: number;
    toY: number;
}
