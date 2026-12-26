import {updateCurrentWindowState} from './window_state';

export default async (): Promise<void> => {
  await updateCurrentWindowState('maximized');
};
