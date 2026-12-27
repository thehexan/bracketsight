import js from '@eslint/js';
import astro from 'eslint-plugin-astro';
import { defineConfig } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig(
  { ignores: ['dist', '.astro', 'node_modules', 'playwright-report', 'test-results'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...astro.configs.recommended,
  {
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    rules: {
      'one-var': ['error', 'never'],
      'prefer-const': 'error',
      eqeqeq: 'error',
      // `!` is used where the markup and the script are written together. A test covers each page.
      '@typescript-eslint/no-non-null-assertion': 'off',
    },
  },
  // Plain scripts that also run in old browsers before anything else.
  { files: ['public/*.js'], rules: { 'no-var': 'off', 'no-empty': 'off', '@typescript-eslint/no-unused-vars': 'off' } },
);
