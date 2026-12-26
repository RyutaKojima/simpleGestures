import {chromeTabs} from '../chrome-wrapper/chromeTabs';

export default async (): Promise<void> => {
  // 現在のバージョンでは動かなくなった
  await chromeTabs.createLast('chrome://restart');
};
