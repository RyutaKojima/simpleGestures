import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import * as esbuild from 'esbuild';

const args = process.argv.slice(2);
const modeIndex = args.indexOf('--mode');
const isClean = args.includes('--clean');
const isWatch = args.includes('--watch') || args.includes('-w');
const isProduction =
  args.includes('--production') ||
  args.includes('--mode=production') ||
  (modeIndex !== -1 && args[modeIndex + 1] === 'production');

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = path.join(rootDir, 'src');
const distDir = path.join(rootDir, 'dist');

const copyStaticAssets = () => {
  fs.mkdirSync(path.join(distDir, 'img'), { recursive: true });
  fs.mkdirSync(path.join(distDir, 'options_page'), { recursive: true });
  fs.mkdirSync(path.join(distDir, 'popup'), { recursive: true });

  fs.copyFileSync(
    path.join(srcDir, 'manifest.json'),
    path.join(distDir, 'manifest.json'),
  );

  fs.cpSync(path.join(srcDir, 'img'), path.join(distDir, 'img'), {
    filter: (src) => fs.statSync(src).isDirectory() || src.endsWith('.png'),
    recursive: true,
  });

  const copyNonTsFiles = (dirName) => {
    fs.cpSync(
      path.join(srcDir, dirName),
      path.join(distDir, dirName),
      {
        filter: (src) => {
          if (fs.statSync(src).isDirectory()) {
            return true;
          }
          return !path.basename(src).endsWith('.ts');
        },
        recursive: true,
      },
    );
  };

  copyNonTsFiles('options_page');
  copyNonTsFiles('popup');
};

const copyAssetsPlugin = {
  name: 'copy-static-assets',
  setup(build) {
    build.onEnd((result) => {
      if (result.errors.length === 0) {
        copyStaticAssets();
      }
    });
  },
};

const buildOptions = {
  bundle: true,
  drop: isProduction ? ['console'] : [],
  entryPoints: {
    background: path.join(srcDir, 'js/app/background/background.ts'),
    handler: path.join(srcDir, 'js/app/content/handler.ts'),
    'options_page/index': path.join(srcDir, 'options_page/options_page.ts'),
    'popup/index': path.join(srcDir, 'popup/popup.ts'),
  },
  format: 'iife',
  legalComments: 'none',
  logLevel: 'info',
  minify: isProduction,
  outdir: distDir,
  platform: 'browser',
  plugins: [copyAssetsPlugin],
  sourcemap: isProduction ? false : 'inline',
  target: ['es2020'],
};

const run = async () => {
  if (isClean) {
    fs.rmSync(distDir, { force: true, recursive: true });
  }

  if (isWatch) {
    const ctx = await esbuild.context(buildOptions);
    await ctx.watch();

    const shutdown = async () => {
      await ctx.dispose();
      process.exit(0);
    };
    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
    return;
  }

  await esbuild.build(buildOptions);
};

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
