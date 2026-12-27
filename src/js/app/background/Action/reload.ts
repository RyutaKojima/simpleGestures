import {reloadActiveTab} from './reload_active_tab';

export default async (): Promise<void> => {
  await reloadActiveTab(false);
};
