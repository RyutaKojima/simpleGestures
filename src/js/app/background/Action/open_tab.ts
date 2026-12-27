import {GestureOptions} from '../../types/common';
import {isSafeUrl} from '../../url';
import {chromeTabs} from '../chrome-wrapper/chromeTabs';

export const openTabInActiveRight = async (
  options: GestureOptions | undefined,
  active: boolean,
): Promise<void> => {
  const rawUrl: string | null = (options && options.href) || null;
  const newUrl: string | null = isSafeUrl(rawUrl) ? rawUrl : null;
  await chromeTabs.createActiveRight(newUrl, active);
};
