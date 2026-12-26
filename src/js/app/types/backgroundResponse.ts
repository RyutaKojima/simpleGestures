export type BackgroundResponse =
  | { message: 'unknown command' }
  | { nextMenuSkip: boolean }
  | { wasExecuted: boolean }
  | void;
