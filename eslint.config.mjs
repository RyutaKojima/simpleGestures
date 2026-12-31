import typescriptEslint from '@typescript-eslint/eslint-plugin';
import tsParser from '@typescript-eslint/parser';
import simpleImportSort from 'eslint-plugin-simple-import-sort';
import sortDestructureKeys from 'eslint-plugin-sort-destructure-keys';
import sortKeysFix from 'eslint-plugin-sort-keys-fix';
import typescriptSortKeys from 'eslint-plugin-typescript-sort-keys';
import globals from 'globals';

import {
  findInvisibleUnicode,
  formatCodePoint,
} from './scripts/check-invisible-unicode.mjs';

const noInvisibleUnicodeRule = {
  create(context) {
    return {
      Program() {
        const text = context.sourceCode.getText();
        const findings = findInvisibleUnicode(text);
        for (const finding of findings) {
          const {codePoint, column, label, length, line} = finding;
          const formattedCode = formatCodePoint(codePoint);
          context.report({
            loc: {
              end: {column: column - 1 + length, line},
              start: {column: column - 1, line},
            },
            message: `Invisible Unicode character detected: ${label} (${formattedCode})`,
          });
        }
      },
    };
  },
  meta: {
    docs: {
      description: 'Disallow invisible Unicode characters such as Bidi controls and selectors.',
    },
    schema: [],
    type: 'problem',
  },
};

const commonPlugins = {
  local: {
    rules: {
      'no-invisible-unicode': noInvisibleUnicodeRule,
    },
  },
  'simple-import-sort': simpleImportSort,
  'sort-destructure-keys': sortDestructureKeys,
  'sort-keys-fix': sortKeysFix,
};

const commonRules = {
  eqeqeq: ['error', 'always'],
  'local/no-invisible-unicode': 'error',
  'max-len': ['error', {code: 100}],
  'max-lines-per-function': ['error', {max: 60}],
  'simple-import-sort/exports': 'error',
  'simple-import-sort/imports': 'error',
  'sort-destructure-keys/sort-destructure-keys': 'error',
  'sort-keys-fix/sort-keys-fix': 'error',
};

const tsFiles = ['src/**/*.ts', 'e2e/**/*.ts', 'playwright.config.ts'];
const tsRecommended = typescriptEslint.configs['flat/recommended'].map((config) => ({
  ...config,
  files: tsFiles,
}));

export default [
  ...tsRecommended,
  {
    files: tsFiles,
    languageOptions: {
      ecmaVersion: 2020,
      globals: {
        ...globals.browser,
        ...globals.node,
      },
      parser: tsParser,
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
      sourceType: 'module',
    },
    plugins: {
      ...commonPlugins,
      'typescript-sort-keys': typescriptSortKeys,
    },
    rules: {
      ...commonRules,
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': 'error',
      'no-unused-vars': 'off',
      'typescript-sort-keys/interface': 'error',
      'typescript-sort-keys/string-enum': 'error',
    },
  },
  {
    files: ['scripts/**/*.mjs'],
    languageOptions: {
      ecmaVersion: 2022,
      globals: {
        ...globals.node,
      },
      sourceType: 'module',
    },
    plugins: commonPlugins,
    rules: commonRules,
  },
];
