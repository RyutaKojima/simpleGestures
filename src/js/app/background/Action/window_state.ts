export const updateCurrentWindowState = async (
  state: 'maximized' | 'minimized' | 'normal',
): Promise<void> => {
  const currentWindow = await chrome.windows.getCurrent();
  if (currentWindow.id === undefined) {
    return;
  }

  await chrome.windows.update(currentWindow.id, {state});
};
