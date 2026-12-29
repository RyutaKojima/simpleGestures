import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const BUNDLE_LIMITS_BYTES = {
  'dist/background.js': 20 * 1024,
  'dist/handler.js': 50 * 1024,
  'dist/options_page/index.js': 50 * 1024,
  'dist/popup/index.js': 30 * 1024,
};

const formatKb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;

const run = () => {
  let hasError = false;

  for (const [relativePath, limitBytes] of Object.entries(BUNDLE_LIMITS_BYTES)) {
    const fullPath = path.join(rootDir, relativePath);
    if (!fs.existsSync(fullPath)) {
      console.error(`[check-bundle-size] ファイルが見つかりません: ${relativePath}`);
      hasError = true;
      continue;
    }

    const actualBytes = fs.statSync(fullPath).size;
    const status = actualBytes > limitBytes ? 'NG' : 'OK';
    const summary =
      `[check-bundle-size] ${status}: ${relativePath} `
      + `${formatKb(actualBytes)} / ${formatKb(limitBytes)}`;
    if (actualBytes > limitBytes) {
      console.error(summary);
      hasError = true;
    } else {
      console.log(summary);
    }
  }

  if (hasError) {
    process.exit(1);
  }
};

run();
