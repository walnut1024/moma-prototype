import { axiosInstance } from './request'
import { BASE_WORKS_URL } from '@/utils/common'

// 浏览智能体
export function viewAgent(agentId) {
  return axiosInstance.post(`${BASE_WORKS_URL}/agent-store/${agentId}/view`)
}

// 上架智能体
export function onShelfAgent(agentId, data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/agent-store/${agentId}/on`, data)
}

// 上架三方智能体
export function onShelfThirdAgent(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/agent-store/third-on`, data)
}

// 下架智能体
export function offShelfAgent(agentId) {
  return axiosInstance.post(`${BASE_WORKS_URL}/agent-store/${agentId}/off`)
}

// 复制智能体
export function copyAgent(agentId) {
  return axiosInstance.post(`${BASE_WORKS_URL}/agent-store/${agentId}/copy`)
}

// 智能体列表分页
export function queryAgentList(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/agent-store/query`, data)
}

// 获取智能体详情
export function queryAgentDetails(agentId) {
  return axiosInstance.get(`${BASE_WORKS_URL}/agent-store/${agentId}`)
}

// 获取待上架的智能体
export function queryShelfAgent() {
  return axiosInstance.get(`${BASE_WORKS_URL}/agent-store/shelf/agents`)
}

// 获取智能体用量
export function queryAgentUsage(agentId) {
  return axiosInstance.get(`${BASE_WORKS_URL}/agent-store/${agentId}/usage`)
}

// 查询置顶智能体列表
export function queryTopAgents(agentSource) {
  return axiosInstance.get(`${BASE_WORKS_URL}/agent-store/top-agents?agentSource=${agentSource}`)
}

// 查询审批单详情
export function queryAgentReviewsDetails(agentId) {
  return axiosInstance.get(`${BASE_WORKS_URL}/reviews/agent/${agentId}`)
}

// 审批单列表
export function queryAgentReviewsList(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/reviews`, data)
}

// 查看上下文限制
export function queryStoreContentSize(chatId, data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/agent-store/context/size/chat/${chatId}`, data)
}

// 初始化chatId
export function queryInitChatId(agentId) {
  return axiosInstance.post(`${BASE_WORKS_URL}/agent-store/init/agent/${agentId}`)
}

// 删除文件
export function deleteAgentFile(fileId, chatId, agentId) {
  return axiosInstance.post(`${BASE_WORKS_URL}/agent-store/delete/file/${fileId}/chat/${chatId}/agent/${agentId}`)
}

// 上架记录
export function onShelfRecord(params) {
  return axiosInstance.post(`${BASE_WORKS_URL}/reviews`, params)
}

// 批量删除
export function batchDeleteRecord(params) {
  return axiosInstance.post(`${BASE_WORKS_URL}/reviews/batch-delete`, params)
}

// 下架智能体列表
export function offShelfRecord(params) {
  return axiosInstance.post(`${BASE_WORKS_URL}/agent-store/self/force-offline-agents`, params)
}

// 获取精选的智能体列表
export function getFeaturedAgentList(params) {
  return axiosInstance.post(`${BASE_WORKS_URL}/agent-store/feature/query`, params)
}

// 获取官方的智能体列表
export function getOfficalAgentList(params) {
  return axiosInstance.post(`${BASE_WORKS_URL}/agent-store/official/query`, params)
}

// 更新智能体资源配置
export function updateAgentResource(agentId, isResourceUser) {
  return axiosInstance.post(`${BASE_WORKS_URL}/agent-store/${agentId}/resource?isResourceUser=${isResourceUser}`)
}

// 审批撤回
export function postRollBack(reviewId, agentId) {
  return axiosInstance.put(`${BASE_WORKS_URL}/reviews/rollback/${reviewId}?agentId=${agentId}`)
}

// 用户是否配置了通用智能体白名单
export function isWhiteListUser() {
  return axiosInstance.get(`${BASE_WORKS_URL}/sys-acls/COMMON_AI_AGENT_WHITELIST/inspect`)
}
