/**
 * 【底座公共头部·estack 实现】consoleHeader 脚本/样式的动态加载与卸载。
 * 加载条件判断（iframe/无头页面/防重复）由调用方（App.vue）负责，本模块只做注入与清理。
 */

const HEADER_BASE = '/estack/web/estackheader'
const HEADER_JS = `${HEADER_BASE}/consoleHeader/consoleHeader.js`
const HEADER_CSS = `${HEADER_BASE}/consoleHeader/consoleHeader.css`
// dev 走验证环境网关取头部资源（与 vite 代理同源）
const DEV_HOST = 'http://10.151.68.253'

export function loadEstackHeader({ onLoaded } = {}) {
  // 防御性清理：如果 DOM 中已存在该脚本，说明加载过或被卡住了，先清理再加载
  document.querySelector('script[src*="consoleHeader/consoleHeader"]')?.remove()
  document.querySelector('link[href*="consoleHeader/consoleHeader"]')?.remove()
  // 记录加载前的 body 子元素，用于识别底座脚本新增的 DOM
  const beforeChildren = new Set(Array.from(document.body.children))

  const decHeaderScript = document.createElement('script')
  const decHeaderCss = document.createElement('link')
  if (import.meta.env.DEV) {
    decHeaderScript.src = DEV_HOST + HEADER_JS
    decHeaderCss.href = DEV_HOST + HEADER_CSS
  } else {
    decHeaderScript.src = HEADER_JS
    decHeaderCss.href = HEADER_CSS
  }
  decHeaderScript.type = 'text/javascript'
  decHeaderCss.rel = 'stylesheet'
  decHeaderCss.type = 'text/css'
  decHeaderScript.onload = function () {
    // 底座脚本暴露的全局初始化函数
    if (window.$DecloudHeader) window.$DecloudHeader()
    // 给底座脚本新增的 body 子元素打标记（卸载时按此清理）
    Array.from(document.body.children)
      .filter((child) => !beforeChildren.has(child))
      .forEach((child) => child.setAttribute('data-estack-header', ''))
    onLoaded?.()
  }
  document.head.appendChild(decHeaderCss)
  document.body.appendChild(decHeaderScript)
}

export function unloadEstackHeader() {
  // 移除头部脚本创建的 DOM 元素
  document.querySelectorAll('[data-estack-header]').forEach((el) => el.remove())
  // 移除头部脚本和样式标签
  document.querySelectorAll('script[src*="consoleHeader"]').forEach((el) => el.remove())
  document.querySelectorAll('link[href*="consoleHeader"]').forEach((el) => el.remove())
  // 清除全局变量
  if (window.$DecloudHeader) {
    delete window.$DecloudHeader
  }
}
