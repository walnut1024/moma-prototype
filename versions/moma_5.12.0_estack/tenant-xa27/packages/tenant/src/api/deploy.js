import { axiosInstance } from './request'
import { BASE_DEPLOY_URL, BASE_MODEL_URL } from '@/utils/common'

// 查询用户已创建模型部署任务
export function queryDeployList(data) {
  return axiosInstance.post(`${BASE_DEPLOY_URL}/deploys/task-list`, data)
}

// 操作（下线、上线、重试、删除）模型部署任务
export function editDeployOperate(data) {
  return axiosInstance.post(`${BASE_DEPLOY_URL}/deploys/operate`, data)
}

// 创建模型部署任务
export function createDeploy(data) {
  return axiosInstance.post(`${BASE_DEPLOY_URL}/deploys/create`, data)
}

// 检查模型部署任务名称是否已经存在（创建时）
export function checkDeployName(taskName, pooId) {
  return axiosInstance.get(`${BASE_DEPLOY_URL}/deploys/name-exists?taskName=${taskName}&poolId=${pooId}`)
}

// 查询部署资源配置列表
export function queryDeployResourceList(poolId) {
  return axiosInstance.get(`${BASE_DEPLOY_URL}/dependencies/inference-deploy-resource-list?poolId=${poolId}`)
}

// 获取节点规格列表
export function queryNodeResource(data) {
  const params = { ...data }
  return axiosInstance.get(`${BASE_DEPLOY_URL}/dependencies/${data.resourceId}/resource-spec-available`, { params })
}

// 查询可部署的基础模型信息
export function queryModelsBaseDeployable(poolId) {
  return axiosInstance.get(`${BASE_MODEL_URL}/models/base/deployable?poolId=${poolId}`)
}

// 查询可部署的微调后模型信息
export function queryModelsTunedDeployable(poolId) {
  return axiosInstance.get(`${BASE_MODEL_URL}/models/tuned/deployable?poolId=${poolId}`)
}
