import { axiosInstance } from './request'
import { APIKEY_BASE } from '@/utils/common'

// API Key 管理 v2（apikey-manager 契约，JIUTIAN-16067）：APIKEY_BASE（@/utils/common）
// 经网关两路由族 → tenant /web/apikey-manager/apikey；响应 UserApiKeyDTO 与老契约（/web/apikey）同字段，双轨期老链路保留

// apiKey列表查询
export function queryApiKeyList(onlyMainUser) {
  return axiosInstance.get(`${APIKEY_BASE}?onlyMainUser=${onlyMainUser}`)
}

// 创建apiKey
export function createApiKey(data) {
  return axiosInstance.post(APIKEY_BASE, data)
}

// 删除apiKey
export function deleteApiKey(id) {
  return axiosInstance.delete(`${APIKEY_BASE}/${id}`)
}
