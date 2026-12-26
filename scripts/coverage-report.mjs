import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REPORT_MARKER = '<!-- coverage-report-comment -->';

const METRICS = [
  { key: 'statements', label: 'Statements' },
  { key: 'branches', label: 'Branches' },
  { key: 'functions', label: 'Functions' },
  { key: 'lines', label: 'Lines' },
];

const parseArgs = (argv) => {
  const options = {
    outPath: null,
    summaryFile: path.join(rootDir, 'coverage', 'coverage-summary.json'),
    writeSummary: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--summary-file' && argv[i + 1]) {
      options.summaryFile = path.resolve(argv[i + 1]);
      i += 1;
    } else if (arg === '--out' && argv[i + 1]) {
      options.outPath = path.resolve(argv[i + 1]);
      i += 1;
    } else if (arg === '--write-summary') {
      options.writeSummary = true;
    }
  }

  return options;
};

const formatPct = (metric) => {
  if (typeof metric?.pct !== 'number' || Number.isNaN(metric.pct)) {
    return '-';
  }
  return `${metric.pct.toFixed(2)}%`;
};

const formatCount = (metric) => {
  if (typeof metric?.covered !== 'number' || typeof metric?.total !== 'number') {
    return '-';
  }
  return `${metric.covered} / ${metric.total}`;
};

const formatStatus = (metric, threshold) => {
  if (typeof threshold !== 'number' || typeof metric?.pct !== 'number') {
    return '-';
  }
  return metric.pct >= threshold ? '✅' : '❌';
};

const toRelativePath = (filePath) => {
  const relative = path.relative(rootDir, filePath);
  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) {
    return filePath.split(path.sep).join('/');
  }
  return relative.split(path.sep).join('/');
};

const buildSummaryTable = (total, thresholds) => {
  const lines = [
    '| 指標 | カバレッジ | 対象数 | 閾値 | 判定 |',
    '|---|---:|---:|---:|:---:|',
  ];

  for (const { key, label } of METRICS) {
    const metric = total?.[key];
    const threshold = thresholds?.[key];
    const thresholdText = typeof threshold === 'number' ? `${threshold}%` : '-';
    const row = [
      label,
      formatPct(metric),
      formatCount(metric),
      thresholdText,
      formatStatus(metric, threshold),
    ];
    lines.push(`| ${row.join(' | ')} |`);
  }

  return lines.join('\n');
};

const getPctForSort = (metric) =>
  typeof metric?.pct === 'number' && !Number.isNaN(metric.pct) ? metric.pct : -1;

const buildIncompleteFilesSection = (summary) => {
  const files = Object.entries(summary)
    .filter(([filePath]) => filePath !== 'total')
    .map(([filePath, data]) => ({
      data,
      relativePath: toRelativePath(filePath),
    }))
    .filter(({ data }) =>
      METRICS.some(({ key }) => typeof data?.[key]?.pct === 'number' && data[key].pct < 100),
    )
    .sort((a, b) => {
      const branchDiff = getPctForSort(a.data?.branches) - getPctForSort(b.data?.branches);
      if (branchDiff !== 0) {
        return branchDiff;
      }
      const lineDiff = getPctForSort(a.data?.lines) - getPctForSort(b.data?.lines);
      if (lineDiff !== 0) {
        return lineDiff;
      }
      return a.relativePath.localeCompare(b.relativePath);
    });

  if (files.length === 0) {
    return '全対象ファイルで 100% を達成しています。';
  }

  const lines = [
    '<details>',
    `<summary>カバレッジ 100% 未満のファイル一覧（${files.length} 件・Branches 昇順）</summary>`,
    '',
    '| ファイル | Statements | Branches | Functions | Lines |',
    '|---|---:|---:|---:|---:|',
  ];

  for (const { data, relativePath } of files) {
    const row = [
      `\`${relativePath}\``,
      formatPct(data.statements),
      formatPct(data.branches),
      formatPct(data.functions),
      formatPct(data.lines),
    ];
    lines.push(`| ${row.join(' | ')} |`);
  }

  lines.push('', '</details>');
  return lines.join('\n');
};

const generateMarkdown = (summary, thresholds) => [
  REPORT_MARKER,
  '## テストカバレッジレポート',
  '',
  buildSummaryTable(summary.total, thresholds),
  '',
  buildIncompleteFilesSection(summary),
  '',
].join('\n');

const run = () => {
  const options = parseArgs(process.argv.slice(2));

  if (!fs.existsSync(options.summaryFile)) {
    console.error(
      `カバレッジサマリーファイルが見つかりません: ${options.summaryFile}\n先に pnpm test:coverage を実行してください。`,
    );
    process.exit(1);
  }

  const jestConfig = require(path.join(rootDir, 'jest.config.js'));
  const thresholds = jestConfig?.coverageThreshold?.global ?? {};
  const summary = JSON.parse(fs.readFileSync(options.summaryFile, 'utf8'));
  const markdown = generateMarkdown(summary, thresholds);

  if (options.outPath) {
    fs.mkdirSync(path.dirname(options.outPath), { recursive: true });
    fs.writeFileSync(options.outPath, markdown, 'utf8');
  }

  if (options.writeSummary && process.env.GITHUB_STEP_SUMMARY) {
    const content = markdown.endsWith('\n') ? markdown : `${markdown}\n`;
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, content, 'utf8');
  }

  if (!options.outPath && !options.writeSummary) {
    process.stdout.write(markdown);
  }
};

run();
