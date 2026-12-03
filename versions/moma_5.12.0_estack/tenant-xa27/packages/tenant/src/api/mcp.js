import { axiosInstance } from './request'
import { BASE_WORKS_URL } from '@/utils/common'

// mcp列表
export function queryMcpList(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/mcp/list`, data)
}

// mcp浏览
export function viewMcp(mcpId) {
  return axiosInstance.post(`${BASE_WORKS_URL}/mcp/view/${mcpId}`)
}

// 查询mcp服务详情
export function queryMcpDetail(mcpId) {
  return axiosInstance.get(`${BASE_WORKS_URL}/mcp/detail/${mcpId}`)
}

// 查询mcp工具列表
export function queryMcpTools(serverName) {
  return axiosInstance.get(`${BASE_WORKS_URL}/mcp/tools/${serverName}`)
}

// mcp开通
export function openMcp(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/mcp/open`, data)
}

// mcp取消开通
export function closeMcp(mcpId) {
  return axiosInstance.delete(`${BASE_WORKS_URL}/mcp/cancel/${mcpId}`)
}

// 插件列表
export function queryToolList(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/works-tools/plug/list`, data)
}

// 插件浏览
export function viewTool(toolId) {
  return axiosInstance.get(`${BASE_WORKS_URL}/works-tools/click/${toolId}`)
}

// 插件详情
export function queryToolDetail(toolId) {
  return axiosInstance.get(`${BASE_WORKS_URL}/works-tools/system-tool/${toolId}`)
}

// 插件工具详情
export function queryPluginTools(toolId) {
  return axiosInstance.get(`${BASE_WORKS_URL}/works-tools/api/system-tool/${toolId}`)
}

// 官方mcp试运行
export function runMcp(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/mcp/run`, data)
}
