import { useAppConfig } from '@/utils/appConfig'
import { axiosInstance } from './request'
import { BASE_MODEL_URL, BASE_ORDER_URL, BASE_URL } from '@/utils/common'
import useConfigStore from '@/store/modules/config'
/**
 * 获取用户基本信息（后端封装）
 */
const BASE_ESTACK_URL = '/estack'
export function queryUserInfo() {
  const isEisEnv = useAppConfig().platform?.eisEnv
  if (isEisEnv) {
    return axiosInstance.get(`${BASE_MODEL_URL}/subject/user-info`)
    // return axiosInstance.get('http://100.76.6.155:7002/mock/60/web/eis/user-info')
  } else {
    return axiosInstance.get(`${BASE_ORDER_URL}/studio/user-login-info`)
  }
}

/**
 * 查询RAM用户信息
 *
 * @returns {Promise} 返回一个Promise对象，解析为axios的响应结果
 */
export function queryRamUsers(data) {
  // 发起GET请求以获取RAM用户信息
  // return axiosInstance.get(`${BASE_MODEL_URL}/inference-usages/ramUsers`)
  return axiosInstance.post(`${BASE_ESTACK_URL}/draco/inner/v1/projects/users/list`, data)
}

// 获取租户
export function queryTenants() {
  // 发起GET请求以获取RAM用户信息
  return axiosInstance.get(`${BASE_MODEL_URL}/inference-usages/ramUsers`)
}

// 轻量化需要调用
export function queryIcpUserInfo() {
  return axiosInstance.get(`${BASE_URL}/user-web/currentUserInfo`)
}

// 是否绑定存储
export function queryBindStorage(poolId) {
  return axiosInstance.get(`${BASE_ORDER_URL}/common/dependencies/storage-selected?poolId=${poolId}`)
}

// 是否订购资源
export function queryOrderResource(poolId) {
  return axiosInstance.get(`${BASE_ORDER_URL}/common/dependencies/resource-ordered?poolId=${poolId}`)
}

// 是否创建项目空间
export function queryCreateProjectSpace(poolId) {
  return axiosInstance.get(`${BASE_ORDER_URL}/common/dependencies/project-info?poolId=${poolId}`)
}

// 获取当前导航栏用户喜好
export function queryUserPreferInfo(navigationItemType) {
  return axiosInstance.get(`${BASE_ORDER_URL}/subject/navigation/user-prefer-info?navigationItemType=${navigationItemType}`)
}

// 操作导航栏，隐藏或展开
export function userNavOperate(navigationItemType, navigationItemOperate) {
  return axiosInstance.put(
    `${BASE_ORDER_URL}/subject/navigation/user-prefer-operate?navigationItemType=${navigationItemType}&navigationItemOperate=${navigationItemOperate}`
  )
}
