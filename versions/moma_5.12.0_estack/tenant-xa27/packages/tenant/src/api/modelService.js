import { useAppConfig } from '@/utils/appConfig'
import { axiosInstance } from '@/api/request'
import { BASE_MODEL_URL } from '@/utils/common'
import useConfigStore from '@/store/modules/config'
import useUserStore from '@/store/modules/user'

// 分页模型服务列表
export function queryModelServiceList(data) {
  const isEisEnvAdmin = useAppConfig().platform?.eisEnv && useUserStore().userInfo.hasPrivilege
  return axiosInstance.post(`${BASE_MODEL_URL}/inferences/custom/query?privileged=${!!isEisEnvAdmin}`, data)
}

// 全部模型服务列表
export function queryAllModelService(poolId, doAs) {
  const isEisEnv = useAppConfig().platform?.eisEnv
  if (isEisEnv) {
    return axiosInstance.get(`${BASE_MODEL_URL}/inferences/custom?poolId=${poolId}${doAs ? `&doAs=${doAs}` : ''}`)
  } else {
    return axiosInstance.get(`${BASE_MODEL_URL}/inferences/custom`)
  }
}

// 创建模型服务
export function createModelService(data) {
  return axiosInstance.post(`${BASE_MODEL_URL}/inferences/custom`, data)
}

// 修改模型服务
export function editModelService(inferenceId, data) {
  return axiosInstance.put(`${BASE_MODEL_URL}/inferences/custom/${inferenceId}`, data)
}

// 删除模型服务
export function deleteModelService(inferenceId) {
  return axiosInstance.delete(`${BASE_MODEL_URL}/inferences/custom/${inferenceId}`)
}

// 获取模型服务详情
export function queryModelServiceDetail(inferenceId) {
  return axiosInstance.get(`${BASE_MODEL_URL}/inferences/custom/${inferenceId}`)
}

// 测试模型服务（创建时）
export function testCreateModelService(data) {
  return axiosInstance.post(`${BASE_MODEL_URL}/inferences/custom/test`, data)
}

// 测试模型服务（已存在时）
export function testEditModelService(inferenceId, data) {
  return axiosInstance.post(`${BASE_MODEL_URL}/inferences/custom/${inferenceId}/test`, data)
}

// 检查模型服务名称是否已经存在（创建时）
export function checkCreateInferenceName(inferenceName) {
  return axiosInstance.get(`${BASE_MODEL_URL}/inferences/custom/name-exists?inferenceName=${inferenceName}`)
}

// 检查模型服务名称是否已经存在（编辑时）
export function checkEditInferenceName(inferenceId, inferenceName) {
  return axiosInstance.get(`${BASE_MODEL_URL}/inferences/custom/${inferenceId}/name-exists?inferenceName=${inferenceName}`)
}

// 获取代理资源池
export function queryProxyPool() {
  return axiosInstance.get(`${BASE_MODEL_URL}/pools/proxy`)
}
