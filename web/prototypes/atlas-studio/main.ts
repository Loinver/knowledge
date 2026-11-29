import './studio.css'

import { createApp } from 'vue'
import { createI18n } from 'vue-i18n'

import en from '@/locales/en-US.json'
import zh from '@/locales/zh-CN.json'

import App from './App.vue'
import { router } from './routes'

const i18n = createI18n({
  legacy: false,
  locale: 'zh-CN',
  fallbackLocale: false,
  messages: { 'zh-CN': zh, 'en-US': en },
})
createApp(App).use(router).use(i18n).mount('#app')
