/**
 * 静态订购页面 Demo — 公共跳转工具
 * 参考模型广场静态页面的跳转逻辑。
 */
import { pageUrl } from '@moma/shared'
import { useAppConfig } from '@/utils/appConfig'
import { isLoggedIn, getLoginUrl } from '../modelSquare/utils'

/**
 * 获取订购页面 URL（从 config.demo?.serviceOrder.ORDER_URL 读取）
 */
export const getOrderUrl = () => {
  const demoConfig = useAppConfig()?.demo?.serviceOrder
  return pageUrl(demoConfig?.ORDER_URL || '/order/serviceOrder?serviceType=presetModelService')
}

/**
 * 获取登录页 URL（复用模型广场的 getLoginUrl）
 */
export { getLoginUrl }

/**
 * 跳转：已登录 → 真实订购页面；未登录 → 登录页（新窗口打开）
 */
export const navigateFromOrderPage = () => {
  if (isLoggedIn()) {
    window.open(getOrderUrl(), '_blank')
  } else {
    window.open(getLoginUrl(), '_blank')
  }
}
