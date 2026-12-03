import { axiosInstance } from './request'
import { BASE_ORDER_URL, BASE_EXP_URL, BASE_MODEL_URL } from '@/utils/common'

/**
 * 获取用户基本信息（后端封装）
 */
export function queryUserInfo() {
  return axiosInstance.get(`${BASE_ORDER_URL}/studio/user-login-info`, {})
}

/**
 * 获取资源池列表 订购页
 */
export function queryPoolList() {
  return axiosInstance.get(`${BASE_ORDER_URL}/studio/pool-infos`, {})
}

// mass 按资源池和计费方式查询规格组 列表
export function querySpecGroupList(poolId, chaGroupType = '2', inferenceType = '1') {
  return axiosInstance.get(`${BASE_ORDER_URL}/studio/groups?poolId=${poolId}&chaGroupType=${chaGroupType}`, {})
}

// mass 一次性计费获取按量计费方式
export function queryOnceChargeType(params) {
  return axiosInstance.get(`${BASE_ORDER_URL}/studio/groups?poolId=${params}`, {})
}

export function queryFreePackageInfo() {
  return axiosInstance.get(`${BASE_ORDER_URL}/studio/token-plan/free-package-info`)
}

// 手动续订
export function renewOrder(data) {
  return axiosInstance.post(`${BASE_ORDER_URL}/studio/manual-renew`, data)
}

// Coding Plan Lite升级为Coding Plan Pro
export function upgradeCodingPlan(data) {
  return axiosInstance.post(`${BASE_ORDER_URL}/studio/change`, data)
}

// 预订购，返回MOP-O订单号
export function getPreOrderNo(data) {
  return axiosInstance.post(`${BASE_ORDER_URL}/studio/pre-create`, data, {})
}

// 确认订单(统一确认订购页确认)
export function onStudioConfirmOrder(data) {
  return axiosInstance.post(`${BASE_ORDER_URL}/studio/confirm?orderId=${data}`, {})
}

// 回显订购信息
export function queryReOrderInfo(poolId, orderId) {
  return axiosInstance.get(`${BASE_ORDER_URL}/studio/reply?poolId=${poolId}&orderId=${orderId}`, {})
}

// 获取当前登录互联网用户余额信息
export function queryUserBalanceInfo() {
  return axiosInstance.get(`${BASE_ORDER_URL}/studio/user-balance-info`)
}

// 查询订购实例列表
export function queryOrderInstanceList(data) {
  return axiosInstance.post(`${BASE_ORDER_URL}/studio/query`, data)
}

// 查询运营管理平台的模型提供商
export function queryModelProviderList() {
  return axiosInstance.get(`${BASE_ORDER_URL}/studio/providers`)
}

// 退订 （含批量退订）
export function cancelOrder(data) {
  return axiosInstance.post(`${BASE_ORDER_URL}/studio/cancel`, data)
}

// 查询体验信息，是否开始免费体验 是否过期
export function queryExperienceStatus() {
  return axiosInstance.get(`${BASE_EXP_URL}/experience-center/exp-status`)
}

// 修改到期时间
export function updateOrderExpire(data) {
  return axiosInstance.post(`${BASE_ORDER_URL}/studio/update-auto-end-time`, data)
}

// 自动续订
export function updateAutoRenew(data) {
  return axiosInstance.post(`${BASE_ORDER_URL}/studio/auto-renew`, data)
}

// 订购类型白名单接口，通过运营后台设置白名单
export function isWhiteListUser(type) {
  return axiosInstance.get(`${BASE_ORDER_URL}/sys-acls/${type}/inspect`)
}

// 资源包明细
export function getResourceDetails(creditId, data) {
  return axiosInstance.post(`${BASE_MODEL_URL}/credit-usages/${creditId}/query`, data)
}

// 订购管理获取默认选中默认资源池和资源池可选列表
export function getDefaultPoolList() {
  return axiosInstance.get(`${BASE_MODEL_URL}/consume-pools`)
}

// 订购管理 设置默认资源池
export function setDefaultPool(poolId) {
  return axiosInstance.put(`${BASE_MODEL_URL}/consume-pools/default-pool?poolId=${poolId}`)
}

// 智能设备语音通话-明细
export function getAiVocieCallDetails(creditId, data) {
  return axiosInstance.post(`${BASE_MODEL_URL}/audio-combo-usages/${creditId}/query`, data)
}

/**
 * tokenPlan apikey列表
 */
// 创建
export function createApiKey(data) {
  return axiosInstance.post(`${BASE_MODEL_URL}/token-plan/apikey/batch`, data)
}

// Token Plan 支持模型及折扣系数（返回裸数组 [{ model, tokenFactor }]）
export function queryTokenPlanDiscountList() {
  return axiosInstance.get(`${BASE_MODEL_URL}/token-plan/discount-list`)
}

// 分页查询
export function queryApiKeyByPage(data) {
  return axiosInstance.post(`${BASE_MODEL_URL}/token-plan/apikey/list`, data)
}

// 全量查询，不分页
export function queryAllApiKey(instanceId) {
  return axiosInstance.get(`${BASE_MODEL_URL}/token-plan/apikey?instanceId=${instanceId}`)
}

// 编辑 激活状态才可编辑
export function editApiKey(data) {
  return axiosInstance.put(`${BASE_MODEL_URL}/token-plan/apikey/modify`, data)
}

/**
 * 状态变更（失效/激活/删除）
 * | `INVALIDATE` | 失效 | key 变为 `INACTIVE` 状态，网关侧拒绝该 key 的请求 |
 * | `ACTIVATE` | 激活 | key 恢复为 `ACTIVE` 状态，可正常使用 |
 * | `DELETE` | 删除 | 软删除（逻辑删除），key 不再出现在列表中，但保留已使用量查询 |
 */
export function modifyApiKeyState(data) {
  return axiosInstance.put(`${BASE_MODEL_URL}/token-plan/apikey/${data.id}/state`, data)
}

// 批量删除
export function batchDeleteApiKey(data) {
  return axiosInstance.post(`${BASE_MODEL_URL}/token-plan/apikey/batch-delete`, data)
}

// 导出
export function batchExportApiKey(data) {
  return axiosInstance.post(`${BASE_MODEL_URL}/token-plan/apikey/export`, data, {
    responseType: 'blob',
    timeout: 5 * 60 * 1000
  })
}

// 查询总用量-按天粒度
export function queryTotalUsageTrend(id, poolId, range) {
  return axiosInstance.get(`${BASE_MODEL_URL}/token-plan/usage/daily-trend/${id}?poolId=${poolId}&range=${range}`)
}

// 查询总用量-按分钟粒度
export function queryminuteUsageTrend(id, poolId, startTime, endTime) {
  return axiosInstance.get(`${BASE_MODEL_URL}/token-plan/usage/minute-trend/${id}?poolId=${poolId}&startTime=${startTime}&endTime=${endTime}`)
}

// 查询模型用量
export function queryModelUsageList(id, poolId, startDate, endDate, modelTypes) {
  return axiosInstance.post(`${BASE_MODEL_URL}/token-plan/usage/model-usage/${id}?poolId=${poolId}`, {
    startDate,
    endDate,
    modelTypes
  })
}

export function queryECSCPoolList(params) {
  // 底座直调（estack pegasi 池树）改经 tenant 服务菜单接口：/web/service-menu/service-project/pools，
  // 后端按 X-Base-Platform 分流底座（estack→pegasi 池树 / duoyun→evelynn cpi-pool-list），
  // 响应沿用 pegasi 信封 {state, body:{poolTree}}，extractPoolsFromTree 解析零改动。
  // resourceType 经 getECSCPoolListParams（同源 platform.ecscProductList[0]，后端兼容保留不透传底座）
  return axiosInstance.post(`${BASE_ORDER_URL}/service-menu/service-project/pools`, params)
}
