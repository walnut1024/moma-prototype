import { axiosInstance } from './request'
import { BASE_MODEL_URL, BASE_URL, BASE_WORKS_URL, JIUTIAN_ORDER_URL } from '@/utils/common'
import { getPlatform } from '@moma/shared'

export function queryNeedAttach() {
  // return axiosInstance.get(`${BASE_WORKS_URL}/upgrade/attach-project`)
  return Promise.resolve({
    needAttach: false
  })
}

export function notifyNeedAttach(poolId, projectId) {
  return axiosInstance.post(`${BASE_WORKS_URL}/upgrade/attach-project?poolId=${poolId}&projectId=${projectId}`)
}

export function createProject(currentPoolId, data) {
  return axiosInstance.post(`${BASE_URL}/projects`, data, {
    headers: {
      'current-pool-id': currentPoolId
    }
  })
}

/**
 * 获取资源池列表
 */
export function querySupportedPoolList() {
  return axiosInstance.get(`${JIUTIAN_ORDER_URL}/product/poolInfo`)
}

//获取私有云项目列表
export function queryECSCProjectList(data) {
  // 多云底座走平台业务系统列表（evelynn，经底座适配层）；estack 保持原 draco 接口
  if (getPlatform().authApi.listAvailableProjects) {
    return getPlatform().authApi.listAvailableProjects(data)
  }
  // draco 属平台命名空间（/estack/api/estack/**，不带产品段 /moma），显式基底防被主 axios 的产品段前缀拼接
  return axiosInstance.post(`/estack/draco/inner/v1/projects/list/available`, data, { baseURL: '/estack/api' })
}
