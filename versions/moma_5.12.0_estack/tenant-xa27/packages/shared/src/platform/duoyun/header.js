/**
 * 【底座公共头部·duoyun(ECSC) 实现】ECSC consoleHeader 脚本/样式的动态加载与卸载。
 * 资源路径为 ECSC 接入标准 §3 约定：/ecsc/web/ecscheader/consoleHeader/*（公共 Nginx 同域）；
 * 本地联调经 vite 代理（/ecsc/web/ecscheader/ → 平台静态服务，见 .env.duoyun）。
 * 加载条件判断（iframe/无头页面/防重复）由调用方（App.vue）负责，本模块只做注入与清理。
 */

const HEADER_BASE = '/ecsc/web/ecscheader'
const HEADER_JS = `${HEADER_BASE}/consoleHeader/consoleHeader.js`
const HEADER_CSS = `${HEADER_BASE}/consoleHeader/consoleHeader.css`
// 底座脚本新增 DOM 的标记属性，卸载时按此识别清理
const HEADER_FLAG = 'data-ecsc-header'

export function loadEcscHeader({ onLoaded } = {}) {
  // 防御性清理：如果 DOM 中已存在该脚本，说明加载过或被卡住了，先清理再加载
  document.querySelector('script[src*="consoleHeader/consoleHeader"]')?.remove()
  document.querySelector('link[href*="consoleHeader/consoleHeader"]')?.remove()
  // 记录加载前的 body 子元素，用于识别底座脚本新增的 DOM
  const beforeChildren = new Set(Array.from(document.body.children))

  const decHeaderScript = document.createElement('script')
  const decHeaderCss = document.createElement('link')
  decHeaderScript.src = HEADER_JS
  decHeaderCss.href = HEADER_CSS
  decHeaderScript.type = 'text/javascript'
  decHeaderCss.rel = 'stylesheet'
  decHeaderCss.type = 'text/css'
  decHeaderScript.onload = function () {
    // 底座脚本暴露的全局初始化函数（ECSC 接入标准 §3.2）
    if (window.$DecloudHeader) window.$DecloudHeader()
    Array.from(document.body.children)
      .filter((child) => !beforeChildren.has(child))
      .forEach((child) => child.setAttribute(HEADER_FLAG, ''))
    onLoaded?.()
  }
  document.head.appendChild(decHeaderCss)
  document.body.appendChild(decHeaderScript)
}

export function unloadEcscHeader() {
  // 移除头部脚本创建的 DOM 元素
  document.querySelectorAll(`[${HEADER_FLAG}]`).forEach((el) => el.remove())
  // 移除头部脚本和样式标签
  document.querySelectorAll('script[src*="consoleHeader"]').forEach((el) => el.remove())
  document.querySelectorAll('link[href*="consoleHeader"]').forEach((el) => el.remove())
  // 清除全局变量
  if (window.$DecloudHeader) {
    delete window.$DecloudHeader
  }
}
