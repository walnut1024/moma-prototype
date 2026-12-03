import { axiosInstance } from './request'
import { BASE_TRAIN_URL, BASE_MODEL_URL, BASE_DATA_URL } from '@/utils/common'

// 分页查询微调训练任务列表
export function queryTuneTaskList(data) {
  return axiosInstance.post(`${BASE_TRAIN_URL}/tune-task/list`, data)
}

// 创建微调训练任务
export function createTuneTask(data) {
  return axiosInstance.post(`${BASE_TRAIN_URL}/tune-task`, data)
}

// 检查微调任务名称是否已经存在（创建时）
export function checkTuneName(taskName, poolId) {
  return axiosInstance.get(`${BASE_TRAIN_URL}/tune-task/name-exists?taskName=${taskName}&poolId=${poolId}`)
}

// 查询微调训练任务配置
export function queryTuneTaskConfig(taskId) {
  return axiosInstance.get(`${BASE_TRAIN_URL}/tune-task/${taskId}/config`)
}

// 校验是否可删除训练任务
export function checkDeleteTune(taskId) {
  return axiosInstance.get(`${BASE_TRAIN_URL}/tune-task/${taskId}/check-delete`)
}

// 删除模型微调训练任务
export function deleteTuneTask(taskId, poolId) {
  return axiosInstance.delete(`${BASE_TRAIN_URL}/tune-task/${taskId}/delete?poolId=${poolId}`)
}

// 重试模型微调训练任务
export function retryTuneTask(taskId, poolId) {
  return axiosInstance.post(`${BASE_TRAIN_URL}/tune-task/${taskId}/retry?poolId=${poolId}`)
}

// 查询训练资源配置列表
export function queryTuneResourceList(poolId) {
  return axiosInstance.get(`${BASE_TRAIN_URL}/tune-task/resource-list?poolId=${poolId}`)
}

// 获取节点规格列表
export function queryNodeResource(data) {
  const params = { ...data }
  return axiosInstance.get(`${BASE_TRAIN_URL}/tune-task/${data.resourceId}/resource-spec-available`, { params })
}

export function queryFilesByCurrentDirPath(dirPath, poolId) {
  return axiosInstance.get(`${BASE_TRAIN_URL}/tune-task/files?dirPath=${dirPath}&poolId=${poolId}`)
}

// 查询微调任务默认存储配置
export function queryTuneDefaultStore(poolId) {
  return axiosInstance.get(`${BASE_TRAIN_URL}/tune-task/default-store?poolId=${poolId}`)
}

// 查询可微调的基础模型信息
export function queryModelsBaseTunable(poolId) {
  return axiosInstance.get(`${BASE_MODEL_URL}/models/base/tunable?poolId=${poolId}`)
}

export function downloadFile(fileType) {
  return axiosInstance.get(`${BASE_DATA_URL}/sample?fileType=${fileType}`, {
    responseType: 'blob',
    timeout: 5 * 60 * 1000
  })
}
