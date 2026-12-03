/**
 * 静态模型广场 Demo 页 — 公共跳转工具
 * 统一处理登录/未登录的跳转逻辑，所有需要跳转的地方共用。
 */
import { originUrl, pageUrl } from '@moma/shared'
import { useAppConfig } from '@/utils/appConfig'
import { getCmecToken } from '@/utils/cookie'

/**
 * 判断是否已登录（用底座会话 cookie 是否有值判断，不调后端接口）
 */
export const isLoggedIn = () => {
  return !!getCmecToken()
}

/**
 * 获取登录页 URL（站点绝对路径或完整 URL，originUrl 解析）：
 * 回退顶层 config.login.url（底座层键，登录随平台）→ estack 登录页兜底；
 * 首段 demo 读取仅兼容线上 ConfigMap 仍配 demo.LOGIN_URL 的旧格式，仓库配置已收敛共用 login.url
 */
export const getLoginUrl = () => {
  const config = useAppConfig()
  return originUrl(config?.demo?.modelSquare?.LOGIN_URL || config?.login?.url || '/estack/web/estack/login')
}

/**
 * 获取模型广场页面 URL
 */
export const getModelSquareUrl = () => {
  const demoConfig = useAppConfig()?.demo?.modelSquare
  return pageUrl(demoConfig?.MODEL_SQUARE_URL || '/console/explore/modelSquare/modelSquareList')
}

/**
 * 跳转：已登录 → 模型广场；未登录 → 登录页（新窗口打开）
 */
export const navigateFromDemoCard = () => {
  if (isLoggedIn()) {
    window.open(getModelSquareUrl(), '_blank')
  } else {
    window.open(getLoginUrl(), '_blank')
  }
}
