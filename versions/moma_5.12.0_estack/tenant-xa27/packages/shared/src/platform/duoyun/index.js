import * as authApi from './authApi.js'
import * as session from './session.js'
import { loadEcscHeader, unloadEcscHeader } from './header.js'
import env from './env.js'
import { originUrl, pageUrl, apiUrl } from './url.js'
import { setupOrderEventBus } from './eventBus.js'
import { DUOYUN_REQUEST_HEADERS } from './requestHeaders.js'
import { locale } from './locale.js'

/** duoyun(ECSC 公共算力服务平台) 底座聚合实现（契约见 platform/contract.js） */
export default {
  id: 'duoyun',
  authApi,
  session,
  locale,
  header: {
    load: loadEcscHeader,
    unload: unloadEcscHeader
  },
  env,
  url: { originUrl, pageUrl, apiUrl },
  eventBus: { setupOrderEventBus },
  // 所有后端请求需携带的全局请求头（如 sid），由 request 拦截器/SSE 调用点统一注入
  requestHeaders: DUOYUN_REQUEST_HEADERS
}
