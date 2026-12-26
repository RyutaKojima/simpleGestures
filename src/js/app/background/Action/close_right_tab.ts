import {closeDirectionalTabs} from './close_directional_tabs';

export default async (): Promise<void> => {
  await closeDirectionalTabs('right', false);
};
