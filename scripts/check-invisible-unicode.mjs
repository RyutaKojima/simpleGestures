import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const BINARY_SAMPLE_BYTES = 8192;
const ALLOWED_CONTROL_CODE_POINTS = new Set([0x09, 0x0a, 0x0d]);
const ALLOWED_SPACE_CODE_POINTS = new Set([0x20, 0x3000]);

const EXACT_LABELS = new Map([
  [0x00ad, 'Soft Hyphen'],
  [0x034f, 'Combining Grapheme Joiner'],
  [0x061c, 'Arabic Letter Mark'],
  [0x115f, 'Hangul Filler'],
  [0x1160, 'Hangul Filler'],
  [0x180e, 'Mongolian Vowel Separator'],
  [0x2028, 'Line/Paragraph Separator'],
  [0x2029, 'Line/Paragraph Separator'],
  [0x2800, 'Braille Pattern Blank'],
  [0x3164, 'Hangul Filler'],
  [0xfeff, 'BOM / ZWNBSP'],
  [0xffa0, 'Hangul Filler'],
]);

const RANGE_LABELS = [
  [0x200b, 0x200f, 'Zero-Width / Bidi Mark'],
  [0x202a, 0x202e, 'Bidi Override/Embedding'],
  [0x2060, 0x2064, 'Invisible Format/Math'],
  [0x2066, 0x2069, 'Bidi Isolate'],
  [0xfe00, 0xfe0f, 'Variation Selector'],
  [0xe0000, 0xe007f, 'Unicode Tag'],
  [0xe0100, 0xe01ef, 'Variation Selector Supplement'],
];

const FORMAT_REGEX = /^\p{Cf}$/u;
const CONTROL_REGEX = /^\p{Cc}$/u;
const PRIVATE_USE_REGEX = /^\p{Co}$/u;
const SURROGATE_REGEX = /^\p{Cs}$/u;
const SPACE_SEPARATOR_REGEX = /^\p{Zs}$/u;
const LINE_PARAGRAPH_SEPARATOR_REGEX = /^[\p{Zl}\p{Zp}]$/u;

const utf8Decoder = new TextDecoder('utf-8', {fatal: true});

const formatCodePoint = (codePoint) => (
  `U+${codePoint.toString(16).toUpperCase().padStart(4, '0')}`
);

const classifyUnicodeCategory = (ch, codePoint) => {
  if (FORMAT_REGEX.test(ch)) {
    return 'Format Character (Cf)';
  }
  if (CONTROL_REGEX.test(ch) && !ALLOWED_CONTROL_CODE_POINTS.has(codePoint)) {
    return 'Control Character (Cc)';
  }
  if (PRIVATE_USE_REGEX.test(ch)) {
    return 'Private Use (Co)';
  }
  if (SURROGATE_REGEX.test(ch)) {
    return 'Surrogate (Cs)';
  }
  if (SPACE_SEPARATOR_REGEX.test(ch) && !ALLOWED_SPACE_CODE_POINTS.has(codePoint)) {
    return 'Unusual Space (Zs)';
  }
  if (LINE_PARAGRAPH_SEPARATOR_REGEX.test(ch)) {
    return 'Line/Paragraph Separator';
  }
  return null;
};

const classifyInvisibleCodePoint = (ch, codePoint) => {
  const exactLabel = EXACT_LABELS.get(codePoint);
  if (exactLabel !== undefined) {
    return exactLabel;
  }
  for (const [start, end, label] of RANGE_LABELS) {
    if (codePoint >= start && codePoint <= end) {
      return label;
    }
  }
  return classifyUnicodeCategory(ch, codePoint);
};

const findInvisibleUnicode = (text) => {
  const findings = [];
  const lines = text.split(/\r?\n/);

  for (let lineIndex = 0; lineIndex < lines.length; lineIndex += 1) {
    const lineText = lines[lineIndex];
    let column = 1;

    for (const ch of lineText) {
      const codePoint = ch.codePointAt(0);
      const label = classifyInvisibleCodePoint(ch, codePoint);
      if (label !== null) {
        findings.push({
          codePoint,
          column,
          label,
          length: ch.length,
          line: lineIndex + 1,
        });
      }
      column += ch.length;
    }
  }

  return findings;
};

const isBinaryBuffer = (buffer) => {
  const sampleLength = Math.min(buffer.length, BINARY_SAMPLE_BYTES);
  return buffer.subarray(0, sampleLength).includes(0);
};

const scanFile = (filePath) => {
  const buffer = fs.readFileSync(filePath);
  if (isBinaryBuffer(buffer)) {
    return [];
  }
  let text;
  try {
    text = utf8Decoder.decode(buffer);
  } catch {
    return [];
  }
  return findInvisibleUnicode(text);
};

const listGitFiles = (rootDir, args) => {
  const output = execFileSync('git', args, {cwd: rootDir, encoding: 'utf-8'});
  return output.split('\0').filter((entry) => entry.length > 0);
};

const isRegularFile = (filePath) => {
  try {
    return fs.statSync(filePath).isFile();
  } catch {
    return false;
  }
};

const getTargetFiles = (rootDir, cliArgs) => {
  if (cliArgs.length > 0) {
    return cliArgs.map((arg) => path.resolve(rootDir, arg));
  }
  const tracked = listGitFiles(rootDir, ['ls-files', '-z']);
  const untracked = listGitFiles(rootDir, ['ls-files', '--others', '--exclude-standard', '-z']);
  const uniquePaths = Array.from(new Set([...tracked, ...untracked])).sort();
  return uniquePaths
    .map((relativePath) => path.resolve(rootDir, relativePath))
    .filter(isRegularFile);
};

const reportFinding = (relPath, finding, isGitHubActions) => {
  const {codePoint, column, label, line} = finding;
  const formattedCode = formatCodePoint(codePoint);
  console.error(
    `[check-invisible-unicode] ${relPath}:${line}:${column} ${label} (${formattedCode})`,
  );
  if (isGitHubActions) {
    const message = `Invisible Unicode character detected: ${label} (${formattedCode})`;
    console.error(`::error file=${relPath},line=${line},col=${column}::${message}`);
  }
};

const run = () => {
  const rootDir = process.cwd();
  const cliArgs = process.argv.slice(2);
  const targetFiles = getTargetFiles(rootDir, cliArgs);
  const isGitHubActions = process.env.GITHUB_ACTIONS === 'true';
  let totalFindings = 0;

  for (const filePath of targetFiles) {
    const findings = scanFile(filePath);
    if (findings.length === 0) {
      continue;
    }
    const relPath = path.relative(rootDir, filePath) || path.basename(filePath);
    for (const finding of findings) {
      reportFinding(relPath, finding, isGitHubActions);
      totalFindings += 1;
    }
  }

  if (totalFindings > 0) {
    process.exit(1);
  }

  console.log(`[check-invisible-unicode] OK: ${targetFiles.length} files checked.`);
};

const isDirectExecution = Boolean(
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url),
);

if (isDirectExecution) {
  run();
}

export {
  classifyInvisibleCodePoint,
  findInvisibleUnicode,
  formatCodePoint,
  getTargetFiles,
  scanFile,
};
