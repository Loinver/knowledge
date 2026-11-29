import base from '../../../eslint.config.js'

export default [
  ...base,
  {
    files: ['web/prototypes/knowledge-workbench/**/*.vue'],
    settings: {
      'vue-i18n': {
        localeDir: './web/prototypes/knowledge-workbench/locales/*.json',
        messageSyntaxVersion: '^9.0.0',
      },
    },
  },
]
