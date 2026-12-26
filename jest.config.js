module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'jsdom',
  testMatch: ['**/*.test.ts'],
  transform: {
    '^.+\\.(ts|tsx|js|jsx)$': ['ts-jest', { tsconfig: { allowJs: true } }],
  },
  collectCoverageFrom: [
    'src/js/app/**/*.ts',
    'src/options_page/**/*.ts',
    '!src/**/*.d.ts',
    '!src/**/*.test.ts',
  ],
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'lcov', 'html', 'text-summary', 'json-summary'],
  coverageThreshold: {
    global: {
      branches: 82,
      functions: 97,
      lines: 95,
      statements: 95,
    },
  },
};
