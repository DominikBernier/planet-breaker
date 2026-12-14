import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['node_modules/', 'dist/', 'test-results/', 'playwright-report/'] },
  js.configs.recommended,
  {
    // the game: a classic script for now (becomes modules during the split)
    files: ['game.js'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'script',
      globals: { ...globals.browser, THREE: 'readonly' },
    },
    rules: {
      // errors: things that break (undefined names = missed imports during the split, duplicate keys, ...)
      // warnings: worth a look, but legal
      'no-unused-vars': ['warn', { caughtErrors: 'none' }],
      'no-useless-assignment': 'warn',
      'no-empty': ['warn', { allowEmptyCatch: true }],
    },
  },
  {
    files: ['eslint.config.js', 'playwright.config.js', 'tests/**/*.js'],
    languageOptions: { ecmaVersion: 2022, sourceType: 'module', globals: { ...globals.node, ...globals.browser } },
  },
];
