export const setElementDisplay = (element: HTMLElement | null, display: string): void => {
  if (element) {
    element.style.display = display;
  }
};

export const addTrustedEventListener = <K extends keyof HTMLElementEventMap>(
  target: EventTarget,
  type: K,
  listener: (event: HTMLElementEventMap[K]) => void,
  signal: AbortSignal,
): void => {
  target.addEventListener(type, (event) => {
    if (event.isTrusted) {
      listener(event as HTMLElementEventMap[K]);
    }
  }, {signal});
};
