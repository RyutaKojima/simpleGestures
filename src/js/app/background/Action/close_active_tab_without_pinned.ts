import {closeActiveTab} from './close_active_tab';

export default async (): Promise<void> => {
  await closeActiveTab(true);
};
