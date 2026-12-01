import js from '@eslint/js'
import prettier from 'eslint-config-prettier'
import vueI18n from '@intlify/eslint-plugin-vue-i18n'
import pluginVue from 'eslint-plugin-vue'
import simpleImportSort from 'eslint-plugin-simple-import-sort'
import globals from 'globals'
import tseslint from 'typescript-eslint'

import viewBoundaries from './scripts/eslint-view-boundaries.mjs'

// ESLint 9 flat config：统一从仓库根运行（eslint web / lint-staged 均如此）
export default tseslint.config(
  {
    ignores: ['**/dist/**', 'node_modules/**', '**/*.d.ts', 'web/vite.config.ts', 'demo/**'],
  },
  {
    files: ['web/**/*.{js,mjs,ts,tsx,vue}'],
    extends: [
      js.configs.recommended,
      ...tseslint.configs.recommended,
      ...pluginVue.configs['flat/recommended'],
    ],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: { ...globals.browser, ...globals.node },
      parserOptions: { parser: tseslint.parser },
    },
    plugins: { 'simple-import-sort': simpleImportSort },
    rules: {
      'no-var': 'error',
      'prefer-const': 'error',
      eqeqeq: ['error', 'smart'],
      'no-console': ['warn', { allow: ['warn', 'error'] }],
      'no-debugger': 'warn',
      'object-shorthand': ['error', 'always'],
      'prefer-template': 'error',
      'simple-import-sort/imports': 'error',
      'simple-import-sort/exports': 'error',
      '@typescript-eslint/consistent-type-imports': ['error', { prefer: 'type-imports' }],
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none' },
      ],
      'vue/attributes-order': 'warn',
      'vue/no-v-html': 'error',
      'vue/require-default-prop': 'off',
      'vue/multi-word-component-names': 'off',
    },
  },
  {
    files: ['web/**/*.vue'],
    languageOptions: { parserOptions: { parser: tseslint.parser } },
    extends: [...vueI18n.configs['flat/recommended']],
    settings: {
      'vue-i18n': {
        localeDir: './web/src/locales/*.{json,json5,yaml,yml}',
        messageSyntaxVersion: '^9.0.0',
      },
    },
    rules: {
      // 文案必须走 vue-i18n：禁止在模板里写裸文本
      '@intlify/vue-i18n/no-raw-text': [
        'error',
        { ignoreText: ['&nbsp;', '-', '·', ':', '|', '/'] },
      ],
    },
  },
  {
    files: ['web/prototypes/**/*.vue'],
    settings: {
      'vue-i18n': {
        localeDir: [
          './web/src/locales/*.{json,json5,yaml,yml}',
          './web/prototypes/atlas-studio/locales/*.{json,json5,yaml,yml}',
        ],
        messageSyntaxVersion: '^9.0.0',
      },
    },
  },
  {
    files: ['web/src/api/**/*.{ts,js,mjs}'],
    ignores: ['**/__tests__/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '**/views/**',
                '**/components/**',
                '**/composables/**',
                '**/layout/**',
                '**/stores',
                '**/stores/**',
                '**/router',
                '**/router/**',
                'pinia',
                'vue-router',
                'vue-i18n',
              ],
              message: 'API modules must not depend on views, application state, or UI frameworks.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['web/src/{views,components,composables,layout,stores,router}/**/*.{ts,js,mjs,vue}'],
    ignores: ['**/__tests__/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [{ name: 'axios', message: 'Use the domain API module for HTTP requests.' }],
          patterns: [
            {
              group: ['**/api/client', '**/api/client.ts'],
              importNames: ['http'],
              message: 'Use the domain API module; keep HTTP requests in api/.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['web/src/views/**/*.{ts,js,mjs,vue}'],
    ignores: ['**/__tests__/**'],
    plugins: { 'view-boundaries': viewBoundaries },
    rules: { 'view-boundaries/no-cross-area-imports': 'error' },
  },
  prettier,
)
