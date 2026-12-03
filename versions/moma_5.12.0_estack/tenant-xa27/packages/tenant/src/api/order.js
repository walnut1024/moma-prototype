import { axiosInstance } from './request'
import { BASE_ORDER_URL, BASE_URL } from '@/utils/common'
import { getPlatform } from '@moma/shared'

/**
 * 获取开通状态
 */
export function queryProductStatus(poolId) {
  return axiosInstance.get(`${BASE_ORDER_URL}/orders/platform/status?poolId=${poolId}`)
}

/**
 * 获取资源池列表
 */
export function queryPoolList() {
  return axiosInstance.get(`${BASE_ORDER_URL}/products/pool-infos`)
}

// 局数据接口
export function queryGroupInfo(data) {
  const params = { ...data }
  return axiosInstance.get(`${BASE_ORDER_URL}/products/groups`, { params })
}

// 下单接口
export function confirmOrder(data) {
  return axiosInstance.post(`${BASE_ORDER_URL}/orders/platform/pre-create`, data)
}

/**
 * 通知后端平台已订购
 */
export function hasOrderService(orderId) {
  return axiosInstance.post(`${BASE_ORDER_URL}/orders/platform/confirm?orderId=${orderId}`)
}

// 回显订购信息接口
export function queryChargeInfo(data) {
  const params = { ...data }
  return axiosInstance.get(`${BASE_ORDER_URL}/orders/platform/reply`, { params })
}

export const getJiutianOrderPrefix = () => {
  let prefix = ''
  if (process.env.NODE_ENV === 'development') {
    prefix = 'https://ecloud.10086.cn:31015/api/web/icp-order'
  } else {
    prefix = '/icp-order'
  }
  return prefix
}

export function queryClusterNodesInfo(data) {
  return axiosInstance.post(`${getJiutianOrderPrefix()}/orders/cluster/offers`, data)
}

// 查询苏州智算共享集群
export function queryShareClusterNodesInfo(data) {
  return axiosInstance.post(`${getJiutianOrderPrefix()}/orders/period-share-cluster/offers`, data)
}

export function queryClusterInfo(poolId) {
  return axiosInstance.get(`${getJiutianOrderPrefix()}/product/chaScenes?poolId=${poolId}`)
}

export function queryClusterSpecAvailable(specId, currentPoolId) {
  return axiosInstance.get(`${BASE_URL}/cluster-web/node-pool-capacity/available?specId=${specId}`, {
    headers: {
      'current-pool-id': currentPoolId
    }
  })
}

// 查询苏州智算共享集群可用性
export function queryShareClusterSpecAvailable(specId, currentPoolId) {
  return axiosInstance.get(`${BASE_URL}/cluster-web/gx-cluster-period-capacity/available?specId=${specId}`, {
    headers: {
      'current-pool-id': currentPoolId
    }
  })
}

export function queryModelInfo(poolId, feeType = 2) {
  return axiosInstance.get(`${BASE_ORDER_URL}/products/groups-by-feetype?poolId=${poolId}&feeType=${feeType}`)
}

export function confirmCombineOrder(data) {
  return axiosInstance.post(`${BASE_ORDER_URL}/orders/platform/combined-create`, data)
}

export function queryClusterOrdered(poolId, chaId) {
  return axiosInstance.get(`${BASE_ORDER_URL}/products/cluster-ordered?poolId=${poolId}&chaId=${chaId}`)
}

export function queryPublicClusterOrdered(poolId, chaId) {
  return axiosInstance.get(`${BASE_ORDER_URL}/products/platform-ordered?poolId=${poolId}&chaId=${chaId}`)
}

//校验智算白名单
export function queryOrderClusterWhiteList() {
  return axiosInstance.get(`${BASE_ORDER_URL}/products/cluster-userinfo`)
}

// 组合订购回显
export function queryCombineChargeInfo(poolId, orderId) {
  return axiosInstance.get(`${BASE_ORDER_URL}/orders/platform/combine-reply?poolId=${poolId}&orderId=${orderId}`)
}

// 一体机订购
export function confirmAllInOneOrder(data) {
  return axiosInstance.post(`${BASE_ORDER_URL}/orders/aio/pre-create`, data)
}

// 一体机订单回显
export function queryAllInOneChargeInfo(poolId, orderId) {
  return axiosInstance.get(`${BASE_ORDER_URL}/orders/aio/reply?poolId=${poolId}&orderId=${orderId}`)
}

export function queryECSCProjectList() {
  // 多云底座走平台业务系统列表（evelynn，经底座适配层）；estack 保持原 draco 接口
  if (getPlatform().authApi.listAvailableProjects) {
    return getPlatform().authApi.listAvailableProjects()
  }
  const data = {
    pageNum: 1,
    pageSize: 10000,
    productList: ['ICP']
  }
  // draco 属平台命名空间（/estack/api/estack/**，不带产品段 /moma），显式基底防被主 axios 的产品段前缀拼接
  return axiosInstance.post(`/estack/draco/inner/v1/projects/list/available`, data, { baseURL: '/estack/api' })
}
