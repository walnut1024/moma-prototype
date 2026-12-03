import estack from './estack/index.js'
import duoyun from './duoyun/index.js'

const PLATFORMS = { estack, duoyun }

/**
 * 底座统一出口：按构建期 VITE_PLATFORM 返回底座实现（默认 estack）。
 * 底座决定部署形态（路由前缀 VITE_BASE_URL 同为构建期 env），同一产物不跨底座部署，故为构建期静态绑定。
 */
export function getPlatform() {
  const id = import.meta.env.VITE_PLATFORM || 'estack'
  return PLATFORMS[id] || PLATFORMS.estack
}
