import { useAppConfig } from '@/utils/appConfig'
import { axiosInstance } from './request'
import { BASE_WORKS_URL } from '@/utils/common'
import useConfigStore from '@/store/modules/config'
import useUserStore from '@/store/modules/user'

// 查询插件
export function queryPluginList(data) {
  const isEisEnvAdmin = useAppConfig().platform?.eisEnv && useUserStore().userInfo.hasPrivilege
  return axiosInstance.post(`${BASE_WORKS_URL}/works-tools/list?privileged=${!!isEisEnvAdmin}`, data)
}

export function querySystemPluginList(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/works-tools/system-tool-list`, data)
}

// 创建插件
export function createPlugin(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/works-tools`, data)
}

// 编辑插件
export function editPlugin(toolId, data) {
  return axiosInstance.put(`${BASE_WORKS_URL}/works-tools/${toolId}`, data)
}

// 删除插件前获取智能体和工作流列表
export function queryAgentsAndWorkflowsByTool(toolId) {
  return axiosInstance.get(`${BASE_WORKS_URL}/works-tools/agents-and-workflows/${toolId}`)
}

// 删除插件
export function deletePlugin(toolId) {
  return axiosInstance.delete(`${BASE_WORKS_URL}/works-tools/${toolId}/delete`)
}

// 查询RSA公钥key
export function queryRsaPubkey() {
  return axiosInstance.get(`${BASE_WORKS_URL}/works-tools/rsa-pubkey`)
}

// 查询插件详情
export function queryPluginDetail(toolId) {
  return axiosInstance.get(`${BASE_WORKS_URL}/works-tools/${toolId}`)
}

// 检查插件名称是否存在
export function checkPluginName(toolName, toolId) {
  return axiosInstance.get(`${BASE_WORKS_URL}/works-tools/name-exists?toolName=${toolName}${toolId ? `&toolId=${toolId}` : ''}`)
}

// 更新插件状态
export function updatePluginStatus(toolId, data) {
  return axiosInstance.put(`${BASE_WORKS_URL}/works-tools/${toolId}/update-status`, data)
}

// 查询api列表
export function queryApiList(data) {
  const isEisEnvAdmin = useAppConfig().platform?.eisEnv && useUserStore().userInfo.hasPrivilege
  return axiosInstance.post(`${BASE_WORKS_URL}/works-tools/api/list?privileged=${!!isEisEnvAdmin}`, data)
}

// 保存api基本信息
export function saveApiInfo(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/works-tools/api`, data)
}

// 删除API
export function deleteApi(apiId) {
  return axiosInstance.delete(`${BASE_WORKS_URL}/works-tools/api/${apiId}`)
}

// 检查API名称是否存在
export function checkApiName(apiName, apiId) {
  return axiosInstance.get(`${BASE_WORKS_URL}/works-tools/api/name-exists?apiName=${apiName}${apiId ? `&apiId=${apiId}` : ''}`)
}

// 配置输入输出参数
export function editApi(apiId, data) {
  return axiosInstance.put(`${BASE_WORKS_URL}/works-tools/api/${apiId}`, data)
}

// 查询api详情
export function queryApiDetail(apiId) {
  return axiosInstance.get(`${BASE_WORKS_URL}/works-tools/api/${apiId}`)
}

// 更新api状态
export function updateApiStatus(apiId, data) {
  return axiosInstance.put(`${BASE_WORKS_URL}/works-tools/api/${apiId}/update-status`, data)
}

// api调试
export function executeApi(apiId, data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/works-tools/api/${apiId}/execute`, data)
}

// 查询可选的api列表
export function queryAvailableApiList(keywords) {
  return axiosInstance.get(`${BASE_WORKS_URL}/works-tools/api-list?keywords=${encodeURIComponent(keywords)}`)
}

// dify plugin
// 授权schema
export function fetchBuiltInToolCredentialSchema(keywords) {
  // return axiosInstance.get(`${BASE_WORKS_URL}/api/workspaces/current/tool-provider/builtin/langgenius/bing/bing/credentials_schema`)
  return Promise.resolve([])
}
export function fetchBuiltInToolCredential() {
  return Promise.resolve({})
}

export function updateAgentsToolCredential(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/works-tools/save-apikey`, data)
}
export function updateWorkflowsToolCredential(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/works-tools/save-apikey`, data)
}
export function fetchToolsCredential() {
  return Promise.resolve({
    Bing: false,
    Tavily: false
  })
}
export function fetchToolCredential(data) {
  return axiosInstance.get(`${BASE_WORKS_URL}/works-tools/query-apikey`, {
    params: data
  })
}

export function uploadApi(toolId) {
  return axiosInstance.post(`${BASE_WORKS_URL}/works-tools/${toolId}/import`)
}

// type: JSON, YAML
export function downloadTemplate(type) {
  return axiosInstance.get(`${BASE_WORKS_URL}/works-tools/download-openapi-template?format=${type}`)
}

export function apiCodeRegister(toolId, data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/works-tools/${toolId}/register`, data)
}
