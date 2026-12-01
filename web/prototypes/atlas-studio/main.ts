import './studio.css'

import { createApp } from 'vue'
import { createI18n } from 'vue-i18n'

import App from './App.vue'
import { messages } from './locales'
import { router } from './routes'

const i18n = createI18n({
  legacy: false,
  locale: 'zh-CN',
  fallbackLocale: false,
  messages,
})
createApp(App).use(router).use(i18n).mount('#app')
