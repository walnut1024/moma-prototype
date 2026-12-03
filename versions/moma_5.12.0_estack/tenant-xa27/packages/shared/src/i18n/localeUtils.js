/**
 * 底座/框架无关的语言工具层（零 vue-i18n 依赖，tenant v10 / admin v11 双版本均可安全使用）。
 * 语言 cookie 键由底座契约决定（getPlatform().locale.cookieKey：estack→estack_lang / duoyun→pubdut_lang），
 * 与底座公共头部及平台其他产品共享语言状态。
 * 实例绑定的 setLocale/getCurrentLocale 留在各包 i18n/index.js（闭包持有自己的 vue-i18n 实例）。
 */
import { getPlatform } from '../platform/index.js'

export const DEFAULT_LOCALE = 'zh-CN'
export const SUPPORTED_LOCALES = ['zh-CN', 'zh-HK', 'en-US']

export const localeOptions = [
  { label: '简体中文', value: 'zh-CN' },
  { label: '繁體中文', value: 'zh-HK' },
  { label: 'English', value: 'en-US' }
]

export const normalizeLocale = (locale) => {
  if (!locale) {
    return ''
  }

  const normalizedLocale = String(locale).replace(/_/g, '-').toLowerCase()

  if (['zh', 'zh-cn', 'zh-sg'].includes(normalizedLocale) || normalizedLocale.startsWith('zh-hans')) {
    return 'zh-CN'
  }

  if (['zh-tw', 'zh-hk', 'zh-mo'].includes(normalizedLocale) || normalizedLocale.startsWith('zh-hant')) {
    return 'zh-HK'
  }

  if (normalizedLocale.startsWith('en')) {
    return 'en-US'
  }

  return ''
}

export const isSupportedLocale = (locale) => SUPPORTED_LOCALES.includes(locale)

export const getQueryLocale = () => {
  if (typeof window === 'undefined') {
    return ''
  }

  return new URLSearchParams(window.location.search).get('lang') || ''
}

const getCookieValue = (key) => {
  if (typeof window === 'undefined') {
    return ''
  }

  return (
    document.cookie
      .split(';')
      .map((item) => item.trim())
      .find((item) => item.startsWith(`${key}=`))
      ?.split('=')
      .slice(1)
      .join('=') || ''
  )
}

export const getCookieLocale = () => {
  const cookieValue = getCookieValue(getPlatform().locale.cookieKey)
  try {
    return decodeURIComponent(cookieValue).trim()
  } catch (error) {
    return cookieValue.trim()
  }
}

export const getBrowserLocale = () => {
  if (typeof navigator === 'undefined') {
    return ''
  }

  const browserLocales = navigator.languages?.length ? navigator.languages : [navigator.language]
  return browserLocales.map((locale) => normalizeLocale(locale)).find(Boolean) || ''
}

// 初始语言读取链：URL ?lang= 参数（最高优先，测试/深链直达）> 底座 cookie > 默认中文
export const getInitialLocale = () => {
  return normalizeLocale(getQueryLocale()) || normalizeLocale(getCookieLocale()) || DEFAULT_LOCALE
}

export const syncLocaleToDocument = (locale) => {
  if (typeof document !== 'undefined') {
    document.documentElement.lang = locale
  }
}

/**
 * 将语言应用到任意 vue-i18n 版本的实例（v10/v11 的 global.locale 均为 ref），
 * 并写底座 cookie 持久化（与底座公共头部/平台其他产品共享）
 * @param {object} i18n - 各包 createI18n 返回的实例
 * @param {string} locale - 目标语言
 * @param {object} [options] - { persist: boolean }，默认 true
 * @returns {string} 归一化后的语言
 */
export const applyLocale = (i18n, locale, options = {}) => {
  const { persist = true } = options
  const normalizedLocale = normalizeLocale(locale) || DEFAULT_LOCALE

  i18n.global.locale.value = normalizedLocale
  syncLocaleToDocument(normalizedLocale)

  if (persist && typeof window !== 'undefined') {
    document.cookie = `${getPlatform().locale.cookieKey}=${encodeURIComponent(normalizedLocale)}; path=/; max-age=31536000`
  }

  return normalizedLocale
}
