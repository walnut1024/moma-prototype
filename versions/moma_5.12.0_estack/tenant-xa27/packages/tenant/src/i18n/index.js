import zhCN from './locales/zh-CN'
// 共享和租户文案按语言合并，叶子键不可重复。
import sharedZhCN from '@moma/shared/src/i18n/locales/zh-CN'
import sharedZhHK from '@moma/shared/src/i18n/locales/zh-HK'
import sharedEnUS from '@moma/shared/src/i18n/locales/en-US'
// haloe 组件内置 locale（运行时 mergeLocaleMessage 到 vue-i18n，见 shared createAppI18n；
// 不合并会导致 haloe 内部 this.t('i.datepicker.*') 走 $t 找不到 key，DatePicker 解析报错）
import haloeZhCN from '@cmss-bfs/haloe/src/locale/lang/zh-CN'
import haloeZhTW from '@cmss-bfs/haloe/src/locale/lang/zh-TW'
import haloeEnUS from '@cmss-bfs/haloe/src/locale/lang/en-US'
import { deepMerge, createAppI18n, createI18nKit } from '@moma/shared'

// 语言工具层与实例工厂已上收 shared（零包内差异逻辑）；re-export 维持既有 import 路径（@/i18n）兼容
export {
  DEFAULT_LOCALE,
  SUPPORTED_LOCALES,
  localeOptions,
  normalizeLocale,
  isSupportedLocale,
  getInitialLocale,
  getCookieLocale,
  getBrowserLocale,
  getQueryLocale,
  syncLocaleToDocument
} from '@moma/shared'

export const FALLBACK_LOCALE = 'zh-CN'

const messages = {
  'zh-CN': deepMerge(sharedZhCN, zhCN),
  'zh-HK': sharedZhHK,
  'en-US': sharedEnUS
}

export const i18n = createAppI18n(messages, {
  haloeLocales: { 'zh-CN': haloeZhCN, 'zh-HK': haloeZhTW, 'en-US': haloeEnUS }
})

// Keep the fallback ready and load the other dictionaries before activating them.
const dictionaries = {
  'zh-HK': () => import('./locales/zh-HK.js'),
  'en-US': () => import('./locales/en-US.js')
}

export async function loadDictionary(locale) {
  const load = dictionaries[locale]
  if (!load) return
  const messages = await load()
  i18n.global.mergeLocaleMessage(locale, messages.default)
  delete dictionaries[locale]
}

export const { t, getCurrentLocale, setLocale, useLocale } = createI18nKit(i18n, loadDictionary)

export default i18n
