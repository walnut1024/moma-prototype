import { axiosInstance } from './request'
import { BASE_WORKS_URL } from '@/utils/common'

/**
 * 查询所有ES资源池
 * @returns {Promise} 返回所有ES资源池列表
 */
export function queryAllESResource() {
  return axiosInstance.post(`${BASE_WORKS_URL}/datasets/es/clusters/all`)
}

/**
 * 根据地域ID(poolId)查询ES集群列表
 * @param {string} poolId - 地域ID
 * @returns {Promise} 返回该地域下的ES集群列表
 */
export function queryClusterListByPoolId(poolId) {
  return axiosInstance.post(`${BASE_WORKS_URL}/datasets/es/clusters`, null, {
    headers: {
      'es-pool-id': poolId
    }
  })
}

/**
 * 根据地域ID(poolId)和集群ID(esId)查询ES集群的IP地址
 * @param {string} poolId - 地域ID
 * @param {string} esId - 集群ID
 * @returns {Promise} 返回指定集群的IP地址
 */
export function queryESClusterIPById(poolId, esId) {
  return axiosInstance.post(`${BASE_WORKS_URL}/datasets/es/clusters/ip?esId=${esId}`, null, {
    headers: {
      'es-pool-id': poolId
    }
  })
}
