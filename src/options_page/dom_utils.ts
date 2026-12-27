export const setElementDisplay = (element: HTMLElement | null, display: string): void => {
  if (element) {
    element.style.display = display;
  }
};
