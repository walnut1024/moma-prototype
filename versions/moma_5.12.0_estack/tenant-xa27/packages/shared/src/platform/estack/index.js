import * as authApi from './authApi.js'
import * as session from './session.js'
import * as header from './header.js'
import env from './env.js'
import { originUrl, pageUrl, apiUrl } from './url.js'
import { setupOrderEventBus } from './eventBus.js'
import { locale } from './locale.js'

/** estack 底座聚合实现（契约见 platform/contract.js） */
export default {
  id: 'estack',
  authApi,
  session,
  locale,
  header: {
    load: header.loadEstackHeader,
    unload: header.unloadEstackHeader
  },
  env,
  url: { originUrl, pageUrl, apiUrl },
  eventBus: { setupOrderEventBus },
  // estack 无全局请求头约定（draco 的 SID 仅在 authApi 登录链路单独携带）
  requestHeaders: {}
}
