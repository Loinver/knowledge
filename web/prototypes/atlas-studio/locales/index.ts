import productionEn from '@/locales/en-US.json'
import productionZh from '@/locales/zh-CN.json'

import prototypeEn from './en-US.json'
import prototypeZh from './zh-CN.json'

export const messages = {
  'zh-CN': { ...productionZh, ...prototypeZh },
  'en-US': { ...productionEn, ...prototypeEn },
}
