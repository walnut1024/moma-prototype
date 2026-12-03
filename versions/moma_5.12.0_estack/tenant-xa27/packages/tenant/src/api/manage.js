import { axiosInstance } from './request'
import { BASE_ORDER_URL } from '@/utils/common'

// 获取订单
export function getOrderList(pageNo, pageSize) {
  return axiosInstance.get(`${BASE_ORDER_URL}/interMachina/query/deliverStatus?pageIndex=${pageNo}&pageSize=${pageSize}`)
}
// 获取订单详情
export function getOrderDetail(params) {
  return axiosInstance.get(`${BASE_ORDER_URL}/interMachina/query/deliverStatus?orderIds=${params}`)
}
//确认交付
export function confirmDevelivery(data) {
  return axiosInstance.post(`${BASE_ORDER_URL}/interMachina/customer/confirm`, data)
}
//校验续订
export function validateRenew(poolId, orderId) {
  return axiosInstance.get(`${BASE_ORDER_URL}/orders/aio/renewEnable?poolId=${poolId}&orderId=${orderId}`)
}
