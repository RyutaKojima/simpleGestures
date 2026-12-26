import typescriptEslint from '@typescript-eslint/eslint-plugin';
import tsParser from '@typescript-eslint/parser';
import simpleImportSort from 'eslint-plugin-simple-import-sort';
import sortDestructureKeys from 'eslint-plugin-sort-destructure-keys';
import sortKeysFix from 'eslint-plugin-sort-keys-fix';
import typescriptSortKeys from 'eslint-plugin-typescript-sort-keys';
import globals from 'globals';

const commonPlugins = {
  'simple-import-sort': simpleImportSort,
  'sort-destructure-keys': sortDestructureKeys,
  'sort-keys-fix': sortKeysFix,
};

const commonRules = {
  eqeqeq: ['error', 'always'],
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
