import Window = chrome.windows.Window;

export default async (): Promise<void> => {
  const currentWindow: Window = await chrome.windows.getCurrent();
  if (typeof currentWindow.id !== 'number') {
    return;
  }

  await chrome.windows.update(
    currentWindow.id,
    {
      state: 'minimized',
    },
  );
};
