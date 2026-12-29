import { type BrowserContext, type Page } from '@playwright/test';

import {
  attachErrorCollector,
  drawRightGesture,
  expect,
  test,
  waitForContentScriptReady,
} from './fixtures';

const getOptionsUrl = (extensionId: string): string =>
  `chrome-extension://${extensionId}/options_page/options_page.html`;

const findOrWaitForOptionsPage = async (
  context: BrowserContext,
  extensionId: string,
): Promise<Page> => {
  const optionsUrl = getOptionsUrl(extensionId);
  let matchedPage: Page | undefined;
  await expect
    .poll(() => {
      matchedPage = context.pages().find((p) => p.url() === optionsUrl);
      return Boolean(matchedPage);
    })
    .toBe(true);
  return matchedPage!;
};

const registerUpGestureForInput = async (optionsPage: Page, inputId: string): Promise<void> => {
  const row = optionsPage.locator(`input#${inputId}`).locator('..');
  await row.locator('.views-gesture').click();
  const canvas = optionsPage.locator('#gestureOptionCanvas');
  await expect(canvas).toBeVisible();

  const box = await canvas.boundingBox();
  if (!box) {
    throw new Error('gestureOptionCanvas の boundingBox が取得できませんでした。');
  }
  const startX = box.x + box.width / 2;
  const startY = box.y + box.height / 2 + 40;
  await optionsPage.mouse.move(startX, startY);
  await optionsPage.mouse.down({ button: 'left' });
  await optionsPage.mouse.move(startX, startY - 120, { steps: 10 });
  await optionsPage.mouse.up({ button: 'left' });

  await expect(optionsPage.locator(`#${inputId}`)).toHaveValue('U');
  await optionsPage.waitForTimeout(200);
};

test('初回インストール時に設定ページが自動起動し CSP/コンソールエラーが出ない', async ({
  context,
  extensionId,
}) => {
  const optionsPage = await findOrWaitForOptionsPage(context, extensionId);
  const errors = attachErrorCollector(optionsPage);
  await optionsPage.reload();
  await optionsPage.waitForLoadState('load');

  await expect(optionsPage.locator('input.input_gesture')).toHaveCount(30);
  await expect(optionsPage.locator('#enabled')).toBeChecked();
  await expect(optionsPage.locator('#gesture_new_tab')).toHaveValue('D');
  const newTabCell = optionsPage.locator('input#gesture_new_tab').locator('..');
  await expect(newTabCell.locator('.views-gesture svg')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('設定ページでのタブ・言語切替、キャンバス登録、永続化、全リセットが動作する', async ({
  context,
  extensionId,
}) => {
  const optionsPage = await findOrWaitForOptionsPage(context, extensionId);
  await optionsPage.waitForLoadState('load');

  await optionsPage.locator('#tab_btn1').click();
  await expect(optionsPage.locator('#content_general')).toBeVisible();

  await optionsPage.locator('#languageEnglish').check();
  await expect(optionsPage.locator('#languageEnglish')).toBeChecked();
  await expect(optionsPage.locator('#content_general .class_English').first()).toBeVisible();

  await optionsPage.locator('#tab_btn2').click();
  await expect(optionsPage.locator('#content-gesture')).toBeVisible();

  await registerUpGestureForInput(optionsPage, 'gesture_scroll_bottom');
  const scrollBottomCell = optionsPage.locator('input#gesture_scroll_bottom').locator('..');
  await expect(scrollBottomCell.locator('.views-gesture svg')).toHaveCount(1);

  await optionsPage.reload();
  await optionsPage.waitForLoadState('load');
  await expect(optionsPage.locator('#languageEnglish')).toBeChecked();
  await expect(optionsPage.locator('#gesture_scroll_bottom')).toHaveValue('U');

  optionsPage.once('dialog', (dialog) => dialog.accept());
  await optionsPage.locator('#reset_all').click();
  await expect(optionsPage.locator('#languageJapanese')).toBeChecked();
  await expect(optionsPage.locator('#gesture_scroll_bottom')).toHaveValue('');
});

test('実 Web ページで軌跡 Canvas・SVG 矢印 HUD が描画され mouseup 後に消去される', async ({
  baseUrl,
  context,
  extensionId,
}) => {
  await findOrWaitForOptionsPage(context, extensionId);
  const page = await context.newPage();
  const errors = attachErrorCollector(page);
  await page.goto(`${baseUrl}/page-a`);
  await waitForContentScriptReady(page);

  await drawRightGesture(
    page,
    [
      { x: 200, y: 260 },
      { x: 360, y: 260 },
    ],
    async () => {
      const canvas = page.locator('#gestureTrailCanvas');
      await expect(canvas).toBeAttached();
      const size = await canvas.evaluate((el: HTMLCanvasElement) => ({
        height: el.height,
        width: el.width,
      }));
      expect(size.width).toBeGreaterThan(0);
      expect(size.height).toBeGreaterThan(0);
      await expect(page.locator('#infoDiv')).toBeVisible();
      await expect(page.locator('#gestureCommandDiv svg')).toHaveCount(1);
      await expect(page.locator('#gestureActionNameDiv')).toHaveText('進む');
    },
  );

  await expect(page.locator('#gestureTrailCanvas')).toHaveCount(0);
  await expect(page.locator('#infoDiv')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('Content アクション（戻る・進む）が実ブラウザ履歴上で動作する', async ({
  baseUrl,
  context,
  extensionId,
}) => {
  await findOrWaitForOptionsPage(context, extensionId);
  const page = await context.newPage();
  await page.goto(`${baseUrl}/page-a`);
  await page.locator('#target-link').click();
  await expect(page).toHaveURL(`${baseUrl}/page-b`);
  await waitForContentScriptReady(page);

  await drawRightGesture(page, [
    { x: 360, y: 260 },
    { x: 200, y: 260 },
  ]);
  await expect(page).toHaveURL(`${baseUrl}/page-a`);
  await waitForContentScriptReady(page);

  await drawRightGesture(page, [
    { x: 200, y: 260 },
    { x: 360, y: 260 },
  ]);
  await expect(page).toHaveURL(`${baseUrl}/page-b`);
});

test('Background アクション（リンクを新規タブで開く・タブを閉じる）が動作する', async ({
  baseUrl,
  context,
  extensionId,
}) => {
  await findOrWaitForOptionsPage(context, extensionId);
  const page = await context.newPage();
  await page.goto(`${baseUrl}/page-a`);
  await waitForContentScriptReady(page);

  const linkBox = await page.locator('#target-link').boundingBox();
  if (!linkBox) {
    throw new Error('target-link の boundingBox が取得できませんでした。');
  }
  const startX = linkBox.x + linkBox.width / 2;
  const startY = linkBox.y + linkBox.height / 2;

  const [newPage] = await Promise.all([
    context.waitForEvent('page'),
    drawRightGesture(page, [
      { x: startX, y: startY },
      { x: startX, y: startY + 120 },
    ]),
  ]);
  await newPage.waitForLoadState('load');
  await expect(newPage).toHaveURL(`${baseUrl}/page-b`);
  await waitForContentScriptReady(newPage);

  await Promise.all([
    newPage.waitForEvent('close'),
    drawRightGesture(newPage, [
      { x: 200, y: 200 },
      { x: 200, y: 320 },
      { x: 340, y: 320 },
    ]),
  ]);
});

test('設定変更（スクロール割り当て・拡張無効化）が実 Web ページへ反映される', async ({
  baseUrl,
  context,
  extensionId,
}) => {
  const optionsPage = await findOrWaitForOptionsPage(context, extensionId);
  await optionsPage.waitForLoadState('load');
  await registerUpGestureForInput(optionsPage, 'gesture_scroll_bottom');

  const page1 = await context.newPage();
  await page1.goto(`${baseUrl}/page-a`);
  await waitForContentScriptReady(page1);
  await drawRightGesture(page1, [
    { x: 260, y: 320 },
    { x: 260, y: 160 },
  ]);
  await expect.poll(() => page1.evaluate(() => window.scrollY)).toBeGreaterThan(500);

  await optionsPage.bringToFront();
  await optionsPage.locator('#tab_btn1').click();
  await optionsPage.locator('#enabled').uncheck();
  await optionsPage.waitForTimeout(200);

  const page2 = await context.newPage();
  await page2.goto(`${baseUrl}/page-a`);
  await waitForContentScriptReady(page2);
  await drawRightGesture(
    page2,
    [
      { x: 260, y: 320 },
      { x: 260, y: 160 },
    ],
    async () => {
      await expect(page2.locator('#gestureTrailCanvas')).toHaveCount(0);
    },
  );
  expect(await page2.evaluate(() => window.scrollY)).toBe(0);
});

interface RecordedPointerEvent {
  button: number;
  defaultPrevented: boolean;
  type: string;
}

const installEventRecorder = async (page: Page): Promise<void> => {
  await page.evaluate(() => {
    const win = window as unknown as {
      __recordedEvents?: RecordedPointerEvent[];
    };
    win.__recordedEvents = [];
    const record = (event: MouseEvent): void => {
      win.__recordedEvents?.push({
        button: event.button,
        defaultPrevented: event.defaultPrevented,
        type: event.type,
      });
    };
    window.addEventListener('mousedown', record);
    window.addEventListener('mouseup', record);
    window.addEventListener('contextmenu', record);
  });
};

const clearRecordedEvents = async (page: Page): Promise<void> => {
  await page.evaluate(() => {
    const win = window as unknown as { __recordedEvents?: RecordedPointerEvent[] };
    win.__recordedEvents = [];
  });
};

const getRecordedEvents = (page: Page): Promise<RecordedPointerEvent[]> =>
  page.evaluate(() => {
    const win = window as unknown as { __recordedEvents?: RecordedPointerEvent[] };
    return win.__recordedEvents ?? [];
  });

const verifyNavigatorPlatform = async (page: Page): Promise<void> => {
  const info = await page.evaluate(() => {
    const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
    return {
      platform: nav.userAgentData?.platform ?? '',
      userAgent: nav.userAgent,
    };
  });
  const combined = `${info.platform} ${info.userAgent}`.toLowerCase();
  if (process.platform === 'win32') {
    expect(combined).toMatch(/windows/);
  } else if (process.platform === 'darwin') {
    expect(combined).toMatch(/macos|mac os x|macintosh/);
  } else {
    expect(combined).toMatch(/linux/);
  }
};

const clickRightAndReadEvents = async (
  page: Page,
  x: number,
  y: number,
): Promise<RecordedPointerEvent[]> => {
  await clearRecordedEvents(page);
  await page.mouse.click(x, y, { button: 'right' });
  await page.waitForTimeout(100);
  return getRecordedEvents(page);
};

const assertWindowsRightClickBehavior = async (page: Page): Promise<void> => {
  const firstClick = await clickRightAndReadEvents(page, 260, 260);
  expect(firstClick.map((e) => e.type)).toEqual(['mousedown', 'mouseup', 'contextmenu']);
  expect(firstClick.find((e) => e.type === 'contextmenu')?.defaultPrevented).toBe(false);
  await page.keyboard.press('Escape');

  await clearRecordedEvents(page);
  await drawRightGesture(page, [
    { x: 200, y: 260 },
    { x: 360, y: 260 },
  ]);
  await page.waitForTimeout(100);
  const gestureEvents = await getRecordedEvents(page);
  expect(gestureEvents.map((e) => e.type)).toEqual(['mousedown', 'mouseup', 'contextmenu']);
  expect(gestureEvents.find((e) => e.type === 'contextmenu')?.defaultPrevented).toBe(true);

  const afterGesture = await clickRightAndReadEvents(page, 260, 260);
  expect(afterGesture.map((e) => e.type)).toEqual(['mousedown', 'mouseup', 'contextmenu']);
  expect(afterGesture.find((e) => e.type === 'contextmenu')?.defaultPrevented).toBe(false);
  await page.keyboard.press('Escape');
};

const assertUnixRightClickBehavior = async (page: Page, baseUrl: string): Promise<void> => {
  const firstClick = await clickRightAndReadEvents(page, 260, 260);
  expect(firstClick.map((e) => e.type)).toEqual(['mousedown', 'contextmenu', 'mouseup']);
  expect(firstClick.find((e) => e.type === 'contextmenu')?.defaultPrevented).toBe(true);

  const secondClick = await clickRightAndReadEvents(page, 260, 260);
  expect(secondClick.find((e) => e.type === 'contextmenu')?.defaultPrevented).toBe(false);
  await page.keyboard.press('Escape');

  await page.waitForTimeout(600);
  const afterExpire = await clickRightAndReadEvents(page, 260, 260);
  expect(afterExpire.find((e) => e.type === 'contextmenu')?.defaultPrevented).toBe(true);

  await page.locator('#target-link').click();
  await expect(page).toHaveURL(`${baseUrl}/page-b`);
  await waitForContentScriptReady(page);
  await installEventRecorder(page);
  await page.waitForTimeout(600);

  await clearRecordedEvents(page);
  await drawRightGesture(page, [
    { x: 360, y: 260 },
    { x: 200, y: 260 },
  ]);
  await expect(page).toHaveURL(`${baseUrl}/page-a`);
};

test('OS 別の右クリックイベント順序とコンテキストメニュー抑止・許可が正しく動作する', async ({
  baseUrl,
  context,
  extensionId,
}) => {
  await findOrWaitForOptionsPage(context, extensionId);
  const page = await context.newPage();
  await page.goto(`${baseUrl}/page-a`);
  await waitForContentScriptReady(page);
  await verifyNavigatorPlatform(page);
  await installEventRecorder(page);

  if (process.platform === 'win32') {
    await assertWindowsRightClickBehavior(page);
  } else {
    await assertUnixRightClickBehavior(page, baseUrl);
  }
});

test('直前に開いていたタブへ切り替えるアクションが複数タブ間で往復動作する', async ({
  baseUrl,
  context,
  extensionId,
}) => {
  const optionsPage = await findOrWaitForOptionsPage(context, extensionId);
  await optionsPage.waitForLoadState('load');
  await registerUpGestureForInput(optionsPage, 'gesture_last_active_tab');

  const [serviceWorker] = context.serviceWorkers();
  const getActiveTabId = (): Promise<number | undefined> =>
    serviceWorker.evaluate(async () => {
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      return tabs[0]?.id;
    });

  const tab1 = await context.newPage();
  await tab1.goto(`${baseUrl}/page-a`);
  await waitForContentScriptReady(tab1);
  const tab1Id = await getActiveTabId();

  const tab2 = await context.newPage();
  await tab2.goto(`${baseUrl}/page-b`);
  await waitForContentScriptReady(tab2);

  const tab3 = await context.newPage();
  await tab3.goto(`${baseUrl}/page-a`);
  await waitForContentScriptReady(tab3);
  const tab3Id = await getActiveTabId();

  await tab1.bringToFront();
  await tab1.waitForTimeout(100);
  await tab3.bringToFront();
  await tab3.waitForTimeout(100);
  await tab1.bringToFront();
  await tab1.waitForTimeout(100);
  expect(await getActiveTabId()).toBe(tab1Id);

  const upGesture: [{ x: number; y: number }, { x: number; y: number }] = [
    { x: 260, y: 320 },
    { x: 260, y: 160 },
  ];

  await drawRightGesture(tab1, upGesture);
  await expect.poll(getActiveTabId).toBe(tab3Id);

  await tab3.waitForTimeout(100);
  await drawRightGesture(tab3, upGesture);
  await expect.poll(getActiveTabId).toBe(tab1Id);
});

test('クロスオリジンリンクを別タブで開くと元リンクが既読状態(:visited)になる', async ({
  baseUrl,
  context,
  extensionId,
}) => {
  await findOrWaitForOptionsPage(context, extensionId);
  const page = await context.newPage();
  await page.goto(`${baseUrl}/page-a`);
  await waitForContentScriptReady(page);

  const externalLink = page.locator('#external-link');
  const expectedUrl = await externalLink.getAttribute('href');
  expect(expectedUrl).toBeTruthy();

  const beforeScreenshot = await externalLink.screenshot({ type: 'png' });
  const linkBox = await externalLink.boundingBox();
  if (!linkBox) {
    throw new Error('external-link の boundingBox が取得できませんでした。');
  }
  const startX = linkBox.x + linkBox.width / 2;
  const startY = linkBox.y + linkBox.height / 2;

  const [newPage] = await Promise.all([
    context.waitForEvent('page'),
    drawRightGesture(page, [
      { x: startX, y: startY },
      { x: startX, y: startY + 120 },
    ]),
  ]);
  await newPage.waitForLoadState('load');
  await expect(newPage).toHaveURL(expectedUrl!);
  await newPage.close();

  await page.bringToFront();
  await expect
    .poll(async () => {
      const afterScreenshot = await externalLink.screenshot({ type: 'png' });
      return afterScreenshot.equals(beforeScreenshot);
    })
    .toBe(false);
});

const drawHorizontalGestureForInput = async (
  optionsPage: Page,
  inputId: string,
): Promise<void> => {
  const row = optionsPage.locator(`input#${inputId}`).locator('..');
  await row.locator('.views-gesture').click();
  const canvas = optionsPage.locator('#gestureOptionCanvas');
  await expect(canvas).toBeVisible();

  const box = await canvas.boundingBox();
  if (!box) {
    throw new Error('gestureOptionCanvas の boundingBox が取得できませんでした。');
  }
  const startX = box.x + box.width / 2 - 60;
  const startY = box.y + box.height / 2;
  await optionsPage.mouse.move(startX, startY);
  await optionsPage.mouse.down({ button: 'left' });
  await optionsPage.mouse.move(startX + 120, startY, { steps: 10 });
  await optionsPage.mouse.up({ button: 'left' });
};

test('Ctrl キー押下中はマウスジェスチャが無効化される', async ({
  baseUrl,
  context,
  extensionId,
}) => {
  await findOrWaitForOptionsPage(context, extensionId);
  const page = await context.newPage();
  await page.goto(`${baseUrl}/page-a`);
  await page.locator('#target-link').click();
  await expect(page).toHaveURL(`${baseUrl}/page-b`);
  await waitForContentScriptReady(page);

  await page.keyboard.down('Control');
  try {
    await drawRightGesture(
      page,
      [
        { x: 360, y: 260 },
        { x: 200, y: 260 },
      ],
      async () => {
        await expect(page.locator('#gestureTrailCanvas')).toHaveCount(0);
      },
    );
  } finally {
    await page.keyboard.up('Control');
  }
  await expect(page).toHaveURL(`${baseUrl}/page-b`);
});

test('ジェスチャ重複時の確認ダイアログでキャンセルと上書きが動作する', async ({
  context,
  extensionId,
}) => {
  const optionsPage = await findOrWaitForOptionsPage(context, extensionId);
  await optionsPage.waitForLoadState('load');

  await expect(optionsPage.locator('#gesture_forward')).toHaveValue('R');
  await expect(optionsPage.locator('#gesture_scroll_top')).toHaveValue('');

  optionsPage.once('dialog', (dialog) => dialog.dismiss());
  await drawHorizontalGestureForInput(optionsPage, 'gesture_scroll_top');
  await expect(optionsPage.locator('#gesture_scroll_top')).toHaveValue('');
  await expect(optionsPage.locator('#gesture_forward')).toHaveValue('R');

  optionsPage.once('dialog', (dialog) => dialog.accept());
  await drawHorizontalGestureForInput(optionsPage, 'gesture_scroll_top');
  await expect(optionsPage.locator('#gesture_scroll_top')).toHaveValue('R');
  await expect(optionsPage.locator('#gesture_forward')).toHaveValue('');
});

test('ドメイン除外リストに現在サイトを追加すると即座にジェスチャが無効化される', async ({
  baseUrl,
  context,
  extensionId,
}) => {
  const optionsPage = await findOrWaitForOptionsPage(context, extensionId);
  await optionsPage.waitForLoadState('load');

  const page = await context.newPage();
  await page.goto(`${baseUrl}/page-a`);
  await waitForContentScriptReady(page);

  await optionsPage.bringToFront();
  await optionsPage.locator('#tab_btn1').click();
  const hostname = new URL(baseUrl).hostname;
  const textarea = optionsPage.locator('#disabled_domains');
  await textarea.fill(hostname);
  await textarea.blur();
  await optionsPage.waitForTimeout(200);

  await page.bringToFront();
  await drawRightGesture(
    page,
    [
      { x: 200, y: 260 },
      { x: 360, y: 260 },
    ],
    async () => {
      await expect(page.locator('#gestureTrailCanvas')).toHaveCount(0);
    },
  );
  await expect(page).toHaveURL(`${baseUrl}/page-a`);
});
