import { computed } from 'vue'
import { applyLocale, localeOptions } from './localeUtils.js'

/**
 * i18n 工具箱工厂：为任意 vue-i18n 版本（tenant 10.x / admin 11.x 双轨约束）的实例生成同构工具集，
 * 消除两包 translate/useLocale/setLocale 的样板重复。闭包持有传入实例，版本无关。
 * 各包 i18n/index.js 创建实例后调用本工厂并 re-export，消费方 import 路径不变
 * （@/i18n 的 default/getCurrentLocale/setLocale，@/i18n/translate 的 t，@/i18n/useLocale 的 useLocale）。
 * @param {object} i18n - 各包 createI18n 返回的实例
 * @returns {{ t: Function, getCurrentLocale: Function, setLocale: Function, useLocale: Function }}
 */
export const createI18nKit = (i18n) => {
  // 普通 .js 工具文件可用的 t（useI18n 依赖 Vue 组件上下文，工具文件中不可用）
  const t = (...args) => i18n.global.t(...args)

  const getCurrentLocale = () => i18n.global.locale.value

  // setLocale：applyLocale 负责设值 + html lang 同步 + 写底座 cookie（estack_lang/pubdut_lang）
  const setLocale = (locale, options = {}) => applyLocale(i18n, locale, options)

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
