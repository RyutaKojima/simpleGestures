import {switchAdjacentTab} from './switch_adjacent_tab';

export default async (): Promise<void> => {
  await switchAdjacentTab('prev');
};
