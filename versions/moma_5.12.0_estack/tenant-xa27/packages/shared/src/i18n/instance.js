import { createI18n } from 'vue-i18n'
import { DEFAULT_LOCALE, getInitialLocale, syncLocaleToDocument } from './localeUtils.js'

/**
 * 应用 i18n 实例工厂（vue-i18n 统一 10.x 后上收 shared，两包共用同一份创建逻辑）。
 * 职责：createI18n（legacy:false + globalInjection，供模板与共享组件的全局 $t）+ 初始语言读取
 * （?lang= > 底座 cookie > 默认）+ haloe 组件库文案运行时合并（mergeLocaleMessage，不合并会导致
 * haloe DatePicker 解析 i.datepicker.* 报错）+ html lang 同步。
 * 各包只负责 compose 自己的 messages（shared 公共域 + 包内自有域，deepMerge）并传入。
 * @param {object} messages - 各语言完整 messages（已含 shared 公共域与包内域）
 * @param {object} [options]
 * @param {string} [options.fallbackLocale] - 回退语言，默认 zh-CN
 * @param {Record<string, object>} [options.haloeLocales] - haloe 组件库 locale 对象表
 *   （key=语言码，value=locale 对象，如 { 'zh-CN': haloeZh, 'en-US': haloeEn }；运行时 mergeLocaleMessage）
 * @returns {object} vue-i18n 实例
 */
export const createAppI18n = (messages, options = {}) => {
  const { fallbackLocale = DEFAULT_LOCALE, haloeLocales } = options

  const i18n = createI18n({
    legacy: false,
    globalInjection: true,
    locale: getInitialLocale(),
    fallbackLocale,
    messages
  })

  if (haloeLocales) {
    for (const [lang, haloeLocale] of Object.entries(haloeLocales)) {
      i18n.global.mergeLocaleMessage(lang, haloeLocale)
    }
  }

  syncLocaleToDocument(i18n.global.locale.value)

  return i18n
}
