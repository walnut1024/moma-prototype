import { computed } from 'vue'
import { applyLocale, localeOptions, normalizeLocale, DEFAULT_LOCALE } from './localeUtils.js'

/**
 * i18n 工具箱工厂：为任意 vue-i18n 版本（tenant 10.x / admin 11.x 双轨约束）的实例生成同构工具集，
 * 消除两包 translate/useLocale/setLocale 的样板重复。闭包持有传入实例，版本无关。
 * 各包在 i18n/index.js 创建实例后导出所需的工具。
 * @param {object} i18n - 各包 createI18n 返回的实例
 * @param {Function} loadDictionary 加载目标语言文案
 * @returns {{ t: Function, getCurrentLocale: Function, setLocale: Function, useLocale: Function }}
 */
export const createI18nKit = (i18n, loadDictionary) => {
  // 普通 .js 工具文件可用的 t（useI18n 依赖 Vue 组件上下文，工具文件中不可用）
  const t = (...args) => i18n.global.t(...args)

  const getCurrentLocale = () => i18n.global.locale.value

  // setLocale：applyLocale 负责设值 + html lang 同步 + 写底座 cookie（estack_lang/pubdut_lang）
  let request = 0
  const setLocale = async (locale, options = {}) => {
    const next = normalizeLocale(locale) || DEFAULT_LOCALE
    const id = ++request
    await loadDictionary(next)
    if (id === request) return applyLocale(i18n, next, options)
  }

  // 组合式语言切换（组件 setup 内使用；与 vue-i18n 版本无关，经 getCurrentLocale/setLocale 间接读写实例）
  const useLocale = () => {
    const locale = computed({
      get: () => getCurrentLocale(),
      set: (value) => setLocale(value)
    })

    return {
      locale,
      localeOptions,
      setLocale
    }
  }

  return { t, getCurrentLocale, setLocale, useLocale }
}
