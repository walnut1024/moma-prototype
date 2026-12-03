// 底座会话 Cookie 工具已抽离至 @moma/shared platform（P2），此处 re-export 保持调用方零改动；
// token 键名随底座（estack: accessToken/Authorization 双写；duoyun: pubdutToken），由构建期 VITE_PLATFORM 选择实现
import { getPlatform } from '@moma/shared'

const session = getPlatform().session
export const setCmecToken = session.setCmecToken
export const getCmecToken = session.getCmecToken
export const deleteCookie = session.deleteCookie
