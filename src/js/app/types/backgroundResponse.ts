export type BackgroundResponse =
  { wasExecuted: boolean }
  | { nextMenuSkip: boolean }
  | { message: 'unknown command' }
  | void
