/**
 * 【底座环境地址·estack 实现】3 个地址原语（origin / 页面基底 / 接口基底）。
 * 消费方：platform/estack/url.js 的 originUrl/pageUrl/apiUrl；init.js 等直接读原语值的场景。
 * 已删历史键（OP_URL/CONSOLE_URL/CONSOLE_DEPLOY/ORDER_DEPLOY/PUBLIC_URL/orderPoolIds/textExperience）：
 * 页面跳转统一走 url.js 三函数，textExperience 移至 config.json。
 * API_BASE 与应用 axios 的 VITE_APP_BASE_URL 同前缀（/estack/api/moma，产品段统一见 env/platform/estack.env），
 * 保持单一前缀事实源。
 */
export default function getPublicConfigs() {
  const origin = window.location.origin
  return {
    ORIGIN: origin,
    PAGE_BASE: `${origin}/estack/web/moma/`,
    API_BASE: `${origin}/estack/api/moma/`
  }
}
