import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';

import { type BrowserContext, chromium, type Page, test as base } from '@playwright/test';

const EXTENSION_DIR = path.resolve(__dirname, '../dist');

const PAGE_A_HTML = `<!doctype html>
<html lang="ja">
<head>
  <meta charset="utf-8" />
  <title>Page A</title>
  <style>
    body { margin: 0; font-family: sans-serif; min-height: 3000px; padding: 24px; }
    #target-link { display: inline-block; padding: 12px 20px; background: #e8f0fe; }
    #gesture-area { width: 600px; height: 400px; margin-top: 24px; background: #f8f9fa; }
  </style>
</head>
<body>
  <h1>Page A</h1>
  <a id="target-link" href="/page-b">Go to Page B</a>
  <div id="gesture-area">Right-drag gesture area</div>
</body>
</html>`;

const PAGE_B_HTML = `<!doctype html>
<html lang="ja">
<head>
  <meta charset="utf-8" />
  <title>Page B</title>
  <style>
    body { margin: 0; font-family: sans-serif; min-height: 1500px; padding: 24px; }
  </style>
</head>
<body>
  <h1>Page B</h1>
</body>
</html>`;

const startTestServer = async (): Promise<{ baseUrl: string; close: () => Promise<void> }> => {
  const server = http.createServer((req, res) => {
    const reqPath = (req.url ?? '/').split('?')[0];
    if (reqPath === '/page-b') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(PAGE_B_HTML);
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(PAGE_A_HTML);
  });

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const address = server.address() as AddressInfo;
  return {
    baseUrl: `http://127.0.0.1:${address.port}`,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      }),
  };
};

export interface ExtensionFixtures {
  baseUrl: string;
  context: BrowserContext;
  extensionId: string;
}

export const test = base.extend<ExtensionFixtures>({
  // eslint-disable-next-line no-empty-pattern
  baseUrl: async ({}, use) => {
    const server = await startTestServer();
    try {
      await use(server.baseUrl);
    } finally {
      await server.close();
    }
  },
  // eslint-disable-next-line no-empty-pattern
  context: async ({}, use) => {
    if (!fs.existsSync(path.join(EXTENSION_DIR, 'manifest.json'))) {
      throw new Error(
        `ビルド成果物が見つかりません: ${EXTENSION_DIR}\n先に pnpm build --mode production を実行してください。`,
      );
    }

    const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'simple-gestures-e2e-'));
    const context = await chromium.launchPersistentContext(userDataDir, {
      args: [
        `--disable-extensions-except=${EXTENSION_DIR}`,
        `--load-extension=${EXTENSION_DIR}`,
        '--no-sandbox',
      ],
      channel: 'chromium',
      headless: true,
    });

    try {
      await use(context);
    } finally {
      await context.close();
      fs.rmSync(userDataDir, { force: true, recursive: true });
    }
  },
  extensionId: async ({ context }, use) => {
    let [serviceWorker] = context.serviceWorkers();
    if (!serviceWorker) {
      serviceWorker = await context.waitForEvent('serviceworker');
    }
    const extensionId = serviceWorker.url().split('/')[2];
    await use(extensionId);
  },
});

export { expect } from '@playwright/test';

export interface GesturePoint {
  x: number;
  y: number;
}

export const drawRightGesture = async (
  page: Page,
  points: GesturePoint[],
  holdBeforeUp?: () => Promise<void>,
): Promise<void> => {
  if (points.length < 2) {
    throw new Error('points には 2 点以上の座標を指定してください。');
  }
  const [start, ...rest] = points;
  await page.mouse.move(start.x, start.y);
  await page.mouse.down({ button: 'right' });
  for (const point of rest) {
    await page.mouse.move(point.x, point.y, { steps: 10 });
  }
  if (holdBeforeUp) {
    await holdBeforeUp();
  }
  await page.mouse.up({ button: 'right' });
};

export const waitForContentScriptReady = async (page: Page): Promise<void> => {
  await page.waitForLoadState('load');
  await page.waitForTimeout(250);
};

export const attachErrorCollector = (page: Page): string[] => {
  const errors: string[] = [];
  page.on('pageerror', (error) => {
    errors.push(`pageerror: ${error.message}`);
  });
  page.on('console', (message) => {
    if (message.type() === 'error') {
      errors.push(`console.error: ${message.text()}`);
    }
  });
  return errors;
};
