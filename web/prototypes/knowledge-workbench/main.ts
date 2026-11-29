import './workbench.css'

import { createApp } from 'vue'
import { createI18n } from 'vue-i18n'

import enUS from './locales/en-US.json'
import zhCN from './locales/zh-CN.json'
import App from './Workbench.vue'

createApp(App)
  .use(
    createI18n({
      legacy: false,
      locale: 'zh-CN',
      fallbackLocale: 'en-US',
      messages: { 'zh-CN': zhCN, 'en-US': enUS },
    }),
  )
  .mount('#app')
