import { axiosInstance } from './request'
import { BASE_APP_URL, BASE_MODEL_URL } from '@/utils/common'

// 查询基础模型信息
export function queryModelsBase(poolId) {
  return axiosInstance.get(`${BASE_MODEL_URL}/models/base?poolId=${poolId}`)
}

// 获取用户推理信息
export function queryInferencesUser(poolId, doAs) {
  return axiosInstance.get(`${BASE_MODEL_URL}/inferences/user${doAs ? `?doAs=${doAs}` : ''}`)
}

// 获取平台推理信息
export function queryInferencesPlatform(poolId) {
  const params = {
    poolId: poolId
  }
  return axiosInstance.get(`${BASE_MODEL_URL}/inferences/platform`, { params })
}

// 创建应用
export function createApps(data) {
  return axiosInstance.post(`${BASE_APP_URL}/apps`, data)
}

// 编辑应用
export function editApps(appId, data) {
  return axiosInstance.put(`${BASE_APP_URL}/apps/${appId}`, data)
}

// 应用列表（分页查询）
export function queryAppsList(data) {
  return axiosInstance.post(`${BASE_APP_URL}/apps/query`, data)
}

// 检查应用名称是否已经存在（创建时）
export function checkCreateAppName(appName) {
  return axiosInstance.get(`${BASE_APP_URL}/apps/name-exists?appName=${appName}`)
}

// 检查应用名称是否已经存在（编辑时）
export function checkEditAppName(appId, appName) {
  return axiosInstance.get(`${BASE_APP_URL}/apps/${appId}/name-exists?appName=${appName}`)
}

// 删除应用
export function deleteApp(appId) {
  return axiosInstance.delete(`${BASE_APP_URL}/apps/${appId}`)
}

// 获取应用详情
export function getAppDetails(appId) {
  return axiosInstance.get(`${BASE_APP_URL}/apps/${appId}`)
}

// 获取训练资源池列表
export function queryTrainPoolList() {
  return axiosInstance.get(`${BASE_MODEL_URL}/pools/training`)
}

// 获取推理资源池列表
export function queryInferencePoolList() {
  return axiosInstance.get(`${BASE_MODEL_URL}/pools/inference`)
}
