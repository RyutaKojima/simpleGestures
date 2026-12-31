/** @jest-environment node */

import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const REPO_ROOT = path.resolve(__dirname, '..');
const SCRIPT_PATH = path.join(REPO_ROOT, 'scripts', 'check-invisible-unicode.mjs');
const ESLINT_BIN = path.join(REPO_ROOT, 'node_modules', 'eslint', 'bin', 'eslint.js');

const runCli = (args: string[], envOverrides: NodeJS.ProcessEnv = {}) => (
  spawnSync(process.execPath, [SCRIPT_PATH, ...args], {
    cwd: REPO_ROOT,
    encoding: 'utf-8',
    env: {
      ...process.env,
      GITHUB_ACTIONS: 'false',
      ...envOverrides,
    },
  })
);

const runEslintStdin = (code: string, filename = 'src/js/app/lang.ts') => (
  spawnSync(
    process.execPath,
    [ESLINT_BIN, '--stdin', '--stdin-filename', filename],
    {
      cwd: REPO_ROOT,
      encoding: 'utf-8',
      input: code,
    },
  )
);

describe('check-invisible-unicode', () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'unicode-check-'));
  });

  afterEach(() => {
    fs.rmSync(tempDir, {force: true, recursive: true});
  });

  const writeTempFile = (name: string, content: string | Buffer): string => {
    const filePath = path.join(tempDir, name);
    fs.writeFileSync(filePath, content);
    return filePath;
  };

  it('allows normal ASCII, Japanese, fullwidth space, tabs, and LF/CRLF', () => {
    const fullwidthSpace = String.fromCodePoint(0x3000);
    const filePath = writeTempFile(
      'clean.txt',
      `const msg = 'hello';\r\n\t// 日本語コメント${fullwidthSpace}テスト\n`,
    );

    const result = runCli([filePath]);

    expect(result.status).toBe(0);
    expect(result.stdout).toContain('OK: 1 files checked.');
    expect(result.stderr).toBe('');
  });

  it.each([
    {codePoint: 0x202e, expectedLabel: 'Bidi Override/Embedding', hex: 'U+202E'},
    {codePoint: 0x2066, expectedLabel: 'Bidi Isolate', hex: 'U+2066'},
    {codePoint: 0xfe00, expectedLabel: 'Variation Selector', hex: 'U+FE00'},
    {codePoint: 0xe0100, expectedLabel: 'Variation Selector Supplement', hex: 'U+E0100'},
    {codePoint: 0xe0041, expectedLabel: 'Unicode Tag', hex: 'U+E0041'},
    {codePoint: 0x200b, expectedLabel: 'Zero-Width / Bidi Mark', hex: 'U+200B'},
    {codePoint: 0xfeff, expectedLabel: 'BOM / ZWNBSP', hex: 'U+FEFF'},
    {codePoint: 0x00a0, expectedLabel: 'Unusual Space (Zs)', hex: 'U+00A0'},
    {codePoint: 0x3164, expectedLabel: 'Hangul Filler', hex: 'U+3164'},
    {codePoint: 0x0007, expectedLabel: 'Control Character (Cc)', hex: 'U+0007'},
  ])('detects $hex ($expectedLabel) and reports line and column', ({
    codePoint,
    expectedLabel,
    hex,
  }) => {
    const hiddenChar = String.fromCodePoint(codePoint);
    const filePath = writeTempFile('bad.txt', `line1\nab${hiddenChar}cd\n`);

    const result = runCli([filePath]);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain(':2:3 ');
    expect(result.stderr).toContain(expectedLabel);
    expect(result.stderr).toContain(`(${hex})`);
  });

  it('outputs GitHub Actions error annotations when GITHUB_ACTIONS=true', () => {
    const bidiChar = String.fromCodePoint(0x202e);
    const filePath = writeTempFile('action.txt', `x${bidiChar}y`);

    const result = runCli([filePath], {GITHUB_ACTIONS: 'true'});

    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(
      /::error file=.*action\.txt,line=1,col=2::Invisible Unicode character detected:/,
    );
    expect(result.stderr).toContain('Bidi Override/Embedding (U+202E)');
  });

  it('skips binary files containing NUL bytes and invalid UTF-8 sequences', () => {
    const binaryPath = writeTempFile('image.bin', Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x00, 0x01]));
    const invalidUtf8Path = writeTempFile('invalid.bin', Buffer.from([0xff, 0xfe, 0xfd]));

    const result = runCli([binaryPath, invalidUtf8Path]);

    expect(result.status).toBe(0);
    expect(result.stdout).toContain('OK: 2 files checked.');
    expect(result.stderr).toBe('');
  });

  it('reports local/no-invisible-unicode via ESLint for Bidi and Variation Selectors', () => {
    const bidiChar = String.fromCodePoint(0x202e);
    const variationSelector = String.fromCodePoint(0xfe0f);
    const badCode = [
      `export const a = 'ok${bidiChar}';`,
      `export const b = 'vs${variationSelector}';`,
      '',
    ].join('\n');

    const badResult = runEslintStdin(badCode);
    const badOutput = `${badResult.stdout}\n${badResult.stderr}`;

    expect(badResult.status).toBe(1);
    expect(badOutput).toContain('local/no-invisible-unicode');
    expect(badOutput).toContain('U+202E');
    expect(badOutput).toContain('U+FE0F');

    const cleanResult = runEslintStdin("export const clean = 'hello';\n");
    expect(cleanResult.status).toBe(0);
  });
});
