import { axiosInstance } from './request'
import { BASE_EVAL_URL } from '@/utils/common'

// 分页查询模型评估任务列表
export function queryEvaluateList(data) {
  return axiosInstance.post(`${BASE_EVAL_URL}/eval-task/list`, data)
}

// 创建评估任务
export function createEvaluateTask(data) {
  return axiosInstance.post(`${BASE_EVAL_URL}/eval-task`, data)
}

// 重试模型评估任务
export function retryEvaluateTask(taskId) {
  return axiosInstance.post(`${BASE_EVAL_URL}/eval-task/${taskId}/retry`)
}

// 查询模型评估任务结果
export function queryEvaluateResult(taskId) {
  return axiosInstance.get(`${BASE_EVAL_URL}/eval-task/${taskId}/eval-result`)
}

// 取消模型评估任务
export function cancelEvaluateTask(taskId) {
  return axiosInstance.get(`${BASE_EVAL_URL}/eval-task/${taskId}/cancel`)
}

// 检查评估任务名称是否已经存在（创建时）
export function checkEvaluateName(taskName, poolId) {
  return axiosInstance.get(`${BASE_EVAL_URL}/eval-task/name-exists?taskName=${taskName}&poolId=${poolId}`)
}

// 校验是否可删除评估任务
export function checkDeleteEvaluate(taskId) {
  return axiosInstance.get(`${BASE_EVAL_URL}/eval-task/${taskId}/check-delete`)
}

// 删除模型评估任务
export function deleteEvaluateTask(taskId) {
  return axiosInstance.delete(`${BASE_EVAL_URL}/eval-task/${taskId}/delete`)
}

export function queryFilesByCurrentDirPath(dirPath, poolId) {
  return axiosInstance.get(`${BASE_EVAL_URL}/eval-task/files?dirPath=${dirPath}&poolId=${poolId}`)
}
