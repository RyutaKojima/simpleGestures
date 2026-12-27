import {GestureOptions} from '../../types/common';
import {openTabInActiveRight} from './open_tab';

export default async (options?: GestureOptions): Promise<void> => {
  await openTabInActiveRight(options, false);
};
