import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['node_modules/', 'dist/', 'test-results/', 'playwright-report/'] },
  js.configs.recommended,
  {
    // the game: an ES module (split into src/ modules next)
    files: ['game.js'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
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
