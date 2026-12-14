import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['node_modules/', 'dist/', 'test-results/', 'playwright-report/'] },
  js.configs.recommended,
  {
    // the game: ES modules
    files: ['src/**/*.js'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      // THREE is imported from src/lib/three.js, not a global, so a missing import is an error
      globals: globals.browser,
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
    // the view boundary (see src/views/index.js): gameplay uses a model's root, sockets and methods only,
    // never its internal parts, so the procedural models can be swapped for imported assets
    files: ['src/**/*.js'],
    ignores: ['src/views/**'],
    rules: {
      'no-restricted-syntax': ['error',
        { selector: "MemberExpression[object.property.name='m'][property.name=/^(legs|arms|torso|hips|head|armorM|barrel|beacon|flame|turret|core|coreG|cape|capeLow|muzzles|limbs|fist)$/]", message: 'Model internals belong to src/views/. Use the view contract (sockets, update, glow, part/detach, ...).' },
        { selector: "MemberExpression[object.name='m'][property.name=/^(legs|arms|torso|hips|head|armorM|barrel|beacon|flame|turret|core|coreG|cape|capeLow|muzzles|limbs|fist)$/]", message: 'Model internals belong to src/views/. Use the view contract (sockets, update, glow, part/detach, ...).' },
        { selector: "MemberExpression[object.name='hero'][property.name=/^(legs|arms|torso|hips|head|armorM|barrel|beacon|flame|turret|core|coreG|cape|capeLow|muzzles|limbs|fist|M|em)$/]", message: 'Hero model internals belong to src/views/hero.js. Use hero.sockets / hero.root.' },
      ],
    },
  },
  {
    files: ['tools/**/*.cjs'],
    languageOptions: { ecmaVersion: 2022, sourceType: 'commonjs', globals: globals.node },
  },
  {
    files: ['eslint.config.js', 'playwright.config.js', 'tests/**/*.js'],
    languageOptions: { ecmaVersion: 2022, sourceType: 'module', globals: { ...globals.node, ...globals.browser } },
  },
];
