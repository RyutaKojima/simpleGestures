import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const SEMVER_PATTERN = /^\d+\.\d+\.\d+$/;
const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const readJsonVersion = (relativePath) => {
  const fullPath = path.join(rootDir, relativePath);
  const parsed = JSON.parse(fs.readFileSync(fullPath, 'utf-8'));
  return parsed.version;
};

const parseTagArg = (argv) => {
  const tagIndex = argv.indexOf('--tag');
  if (tagIndex !== -1 && argv[tagIndex + 1]) {
    return argv[tagIndex + 1];
  }
  const inlineArg = argv.find((arg) => arg.startsWith('--tag='));
  return inlineArg ? inlineArg.slice('--tag='.length) : null;
};

const run = () => {
  const packageVersion = readJsonVersion('package.json');
  const manifestVersion = readJsonVersion('src/manifest.json');
  const tag = parseTagArg(process.argv.slice(2));
  const errors = [];

  if (typeof packageVersion !== 'string' || !SEMVER_PATTERN.test(packageVersion)) {
    errors.push(`package.json の version 形式が不正です: ${String(packageVersion)}`);
  }
  if (typeof manifestVersion !== 'string' || !SEMVER_PATTERN.test(manifestVersion)) {
    errors.push(`src/manifest.json の version 形式が不正です: ${String(manifestVersion)}`);
  }
  if (packageVersion !== manifestVersion) {
    errors.push(
      `version 不一致: package.json=${String(packageVersion)}, `
      + `src/manifest.json=${String(manifestVersion)}`,
    );
  }
  if (tag !== null && tag !== `v${String(manifestVersion)}`) {
    errors.push(`タグと version が不一致です: tag=${tag}, expected=v${String(manifestVersion)}`);
  }

  if (errors.length > 0) {
    for (const message of errors) {
      console.error(`[check-version-sync] ${message}`);
    }
    process.exit(1);
  }

  const tagInfo = tag !== null ? ` (tag: ${tag})` : '';
  console.log(`[check-version-sync] OK: version=${manifestVersion}${tagInfo}`);
};

run();
