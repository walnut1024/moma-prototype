import zhCN from './locales/zh-CN'
import zhHK from './locales/zh-HK'
import enUS from './locales/en-US'
// shared 公共域（request / language / common.page）为底，包内自有域 deepMerge 组合；
// 叶子键归属唯一（同一叶子路径不得出现在包内 locale，pnpm check 强校验）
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
  'zh-HK': deepMerge(sharedZhHK, zhHK),
  'en-US': deepMerge(sharedEnUS, enUS)
}

export const i18n = createAppI18n(messages, {
  haloeLocales: { 'zh-CN': haloeZhCN, 'zh-HK': haloeZhTW, 'en-US': haloeEnUS }
})

// 实例绑定工具集（t/getCurrentLocale/setLocale/useLocale）由 shared 工厂生成
export const { t, getCurrentLocale, setLocale, useLocale } = createI18nKit(i18n)

export default i18n
