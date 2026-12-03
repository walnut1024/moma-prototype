import { axiosInstance } from './request'
import { BASE_WORKS_URL } from '@/utils/common'

// 查询自定义MCP列表
export function queryCustomMcpList(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/mcp/custom/page`, data)
}

// 创建自定义MCP服务
export function postCreateCustomMcp(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/mcp/custom/create`, data)
}

// 编辑自定义MCP服务
export function postEditCustomMcp(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/mcp/custom/update`, data)
}

// 发布自定义MCP服务
export function postPublishMcp(mcpId) {
  return axiosInstance.post(`${BASE_WORKS_URL}/mcp/custom/publish/${mcpId}`)
}

// 取消发布自定义MCP服务
export function postCancelPublishMcp(mcpId) {
  return axiosInstance.post(`${BASE_WORKS_URL}/mcp/custom/cancel/${mcpId}`)
}

// 查询自定义MCP工具列表
export function getCustomMcpTools(mcpId) {
  return axiosInstance.get(`${BASE_WORKS_URL}/mcp/custom/tools/${mcpId}`)
}

// 校验mcp名称是否已存在
export function getCustomMcpNameExists(mcpName, mcpId) {
  return axiosInstance.get(`${BASE_WORKS_URL}/mcp/custom/name-exists?mcpName=${mcpName}${mcpId ? `&mcpId=${mcpId}` : ''}`)
}

// 删除自定义MCP服务
export function deleteCustomMcp(mcpId) {
  return axiosInstance.delete(`${BASE_WORKS_URL}/mcp/custom/delete/${mcpId}`)
}

// 查询自定义MCP详情
export function postCustomMcpDetails(mcpId) {
  return axiosInstance.get(`${BASE_WORKS_URL}/mcp/custom/detail/${mcpId}`)
}

// 自定义MCP工具试运行
export function postUseCustomMcp(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/mcp/custom/run`, data)
}

// 查询自定义MCP关联的智能体和工作流
export function getCustomMcpRelated(mcpId) {
  return axiosInstance.get(`${BASE_WORKS_URL}/mcp/custom/agentAndWorkflow/${mcpId}`)
}

// 智能体查询自定义MCP列表
export function postCustomMcpList(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/mcp/custom/list`, data)
}
