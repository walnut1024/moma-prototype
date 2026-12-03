/**
 * @moma/shared — 两包共享层
 * 阶段规划：appConfig/store（P1，已就位）→ platform 底座适配器（P2-P4 逐步迁入）
 */
import { getPlatform } from './platform/index.js'

export { default, default as useConfigStore } from './store/config.js'
// 本模块 default 出口唯一（= config store）；orderLoading 仅具名导出——
// 裸 default 再导出会与上一行冲突（Duplicate export 'default'，两包构建全挂）
export { default as useLoadingStore } from './store/orderLoading.js'
export { useAppConfig } from './utils/appConfig.js'
export { MOMA_PRODUCT_NAME, ADMIN_CONSOLE_TITLE } from './utils/branding.js'
// 模型领域类型注册表与文案/选项 helper（值→shared 公共域 modelDomain.* 键）
export { MODEL_DOMAIN, MODEL_DOMAIN_TYPES, getDomainTypeLabel, buildDomainTypeOptions } from './utils/modelDomain.js'
export { default as logger } from './utils/logger.js'
export { default as EncryptUtil } from './utils/encryptUtil.js'
export { useProxy, useRouter, useRoute } from './utils/vueApis.js'
// 语言工具层（零 vue-i18n 依赖，双版本安全）：cookie 键经底座契约、初始语言读取链、applyLocale；
// createI18nKit 为各包实例生成同构工具集（t/getCurrentLocale/setLocale/useLocale，消除两包样板）；
// 共享 locale 资源与 LangSwitch/EPage 组件按既有深路径模式引入（@moma/shared/src/i18n|components/...）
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
  syncLocaleToDocument,
  applyLocale
} from './i18n/localeUtils.js'
export { createI18nKit } from './i18n/i18nKit.js'
// 实例工厂（vue-i18n 统一 10.x 后上收）：createI18n + 初始语言 + haloe 运行时合并 + html lang 同步，
// 各包只 compose 自己的 messages 传入；shared 经 peerDependencies 声明 vue-i18n（>=10 <11）
export { createAppI18n } from './i18n/instance.js'
export { deepMerge } from './utils/deepMerge.js'
export { getPlatform }
// 跳转/接口地址三函数（内部按 VITE_PLATFORM 分发到对应底座实现）：
// originUrl=底座源拼接（跨产品页面/外链）、pageUrl=本产品页面拼接、apiUrl=接口基底拼接；
// 三者 http(s) 完整地址与空值均原样返回
export const originUrl = (link) => getPlatform().url.originUrl(link)
export const pageUrl = (link) => getPlatform().url.pageUrl(link)
export const apiUrl = (link) => getPlatform().url.apiUrl(link)
// estack 直连出口为历史兼容保留（utils/cookie.js 等 re-export）；新代码统一走 getPlatform()
export * as authApi from './platform/estack/authApi.js'
export * as session from './platform/estack/session.js'
