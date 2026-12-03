import { useAppConfig } from '@/utils/appConfig'
import { axiosInstance } from './request'
import { BASE_WORKS_URL } from '@/utils/common'
import useConfigStore from '@/store/modules/config'
import useUserStore from '@/store/modules/user'

// 工作流列表（分页查询）
export function queryWorkflowList(data) {
  const isEisEnvAdmin = useAppConfig().platform?.eisEnv && useUserStore().userInfo.hasPrivilege
  return axiosInstance.post(`${BASE_WORKS_URL}/workflows/query?privileged=${!!isEisEnvAdmin}`, data)
}

// 获取工作流详情
export function queryWorkflowDetails(workflowId) {
  return axiosInstance.get(`${BASE_WORKS_URL}/workflows/${workflowId}`)
}

// 编辑工作流
export function editWorkflow(workflowId, data) {
  return axiosInstance.put(`${BASE_WORKS_URL}/workflows/${workflowId}`, data)
}

// 删除工作流
export function deleteWorkflow(workflowId) {
  return axiosInstance.delete(`${BASE_WORKS_URL}/workflows/${workflowId}`)
}

// 创建工作流
export function createWorkflow(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/workflows`, data)
}

// 创建模板工作流
export function createWorkflowByTemplate(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/workflows/template`, data)
}

// 步调工作流
export function testStepWorkflow(workflowId, data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/workflows/${workflowId}/step`, data)
}

// 运行工作流
export function runWorkflow(workflowId, data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/workflows/${workflowId}/run`, data)
}

// 发布工作流
export function publishWorkflow(workflowId, data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/workflows/${workflowId}/publish`, data)
}

// 保存工作流
export function saveWorkflow(workflowId, data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/workflows/${workflowId}/draft`, data)
}

// 列出已发布的工作流选项
export function getPublishedWorkflow(workflowId) {
  return axiosInstance.get(`${BASE_WORKS_URL}/workflows/published`)
}

// 检查工作流名称是否已经存在（创建时）
export function checkCreateWorkflowName(workflowName) {
  return axiosInstance.get(`${BASE_WORKS_URL}/workflows/name-exists?workflowName=${workflowName}`)
}

// 检查工作流名称是否已经存在（编辑时）
export function checkEditWorkflowName(workflowId, workflowName) {
  return axiosInstance.get(`${BASE_WORKS_URL}/workflows/${workflowId}/name-exists?workflowName=${workflowName}`)
}

// 查询工具下可用自定义API列表
export function getAvailableApis(doAs, params) {
  return axiosInstance.get(`${BASE_WORKS_URL}/works-tools/available-apis${doAs ? `?doAs=${doAs}` : ''}`, { params })
}

// 复原工作流（恢复到最后一次发布的状态）
export function restoreWorkflow(workflowId, data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/workflows/${workflowId}/restore`, data)
}

// 取消发布工作流
export function unpublishWorkflow(workflowId, data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/workflows/${workflowId}/unpublish`, data)
}

// 列出已发布的工作流选项
export function getWorkflowPublished() {
  return axiosInstance.get(`${BASE_WORKS_URL}/workflows/published`)
}

// 查询工作流模板
export function queryWorkflowTemplates() {
  return axiosInstance.get(`${BASE_WORKS_URL}/workflows/query/templates`)
}

// 工作流特性配置
export function updateFeatureConfig(workflowId, data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/workflows/feature/${workflowId}`, data)
}

// 工作流特性配置
export function queryFeatureConfig(workflowId, data) {
  return axiosInstance.get(`${BASE_WORKS_URL}/workflows/feature/${workflowId}`)
}

// 工作流导出
export function exportWorkflowConfig(workflowId, projectId) {
  return axiosInstance.get(`${BASE_WORKS_URL}/workflows/${workflowId}/export?exposeSecret=false&projectId=${projectId}`, {
    responseType: 'blob',
    timeout: 5 * 60 * 1000
  })
}

// 调试时间列表
export function queryWorkflowTraceList(params) {
  return axiosInstance.get(`${BASE_WORKS_URL}/workflow-traces/list`, { params })
}

// 调试详情
export function queryWorkflowTraceInfo(traceId) {
  return axiosInstance.get(`${BASE_WORKS_URL}/workflow-traces/${traceId}`)
}

// 获取知识库元数据列表
export function queryMetadataList(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/dataset-metadata/queryMetadataList`, data)
}
