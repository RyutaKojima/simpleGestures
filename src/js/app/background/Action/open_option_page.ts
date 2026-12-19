export default async (): Promise<void> => {
  await chrome.runtime.openOptionsPage();
};
