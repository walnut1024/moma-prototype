import { axiosInstance } from './request'

// 配额管理 v2（apikey-manager 契约，JIUTIAN-16079）：/maas/model/apikey-manager/**
// 经网关两路由族 → tenant /web/apikey-manager/**；key 以业务 id 标识，身份由网关注入（前端不传 userId）
// 老链路（/maas/model/traffic/*，TrafficController → 老 manager 契约）已随 litellm 切换失效，双轨期后端保留未删
const QUOTA_BASE = '/maas/model/apikey-manager'

// apikey 列表（配额管理数据源；onlyMainUser 不传=当前用户可见全部）
export function queryQuotaApiKeyList(onlyMainUser) {
  return axiosInstance.get(`${QUOTA_BASE}/apikey`, { params: { onlyMainUser } })
}

// Token 配额策略列表（JIUTIAN-16110：仅返回已配置有效配额的 key，替代老 token_limit）
// 响应 { items: [{ id, apiKeyName, createdTime, quota: { tokensPerMinute/Day/Month } }], total }
export function queryQuotaPolicies() {
  return axiosInstance.get(`${QUOTA_BASE}/quota/policies`)
}

// 单个 apikey 配额详情（quota 为空对象/查询失败均按未配置处理）
export function getKeyRateLimits(id) {
  return axiosInstance.get(`${QUOTA_BASE}/quota/keys/${encodeURIComponent(id)}/rate-limits`)
}

// 写入/更新单个 apikey 配额（PATCH 语义：字段省略不修改、传 0 清除该窗口；创建与编辑统一 PUT）
export function updateKeyRateLimits(id, data) {
  return axiosInstance.put(`${QUOTA_BASE}/quota/keys/${encodeURIComponent(id)}/rate-limits`, data)
}

// 清空单个 apikey 的 token 窗口配额（删除规则）：契约即 PUT 全 0 = 清除该项
// （JIUTIAN-16092 定稿：0 映射 LiteLLM 显式 null，不新增独立 DELETE 端点；依赖 manager ≥ be5e950）
export function clearKeyRateLimits(id) {
  return updateKeyRateLimits(id, {
    tokensPerMinute: 0,
    tokensPerDay: 0,
    tokensPerMonth: 0
  })
}
