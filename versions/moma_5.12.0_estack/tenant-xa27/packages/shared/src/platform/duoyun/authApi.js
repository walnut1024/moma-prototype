import axios from 'axios'
import { getCmecToken } from './session.js'
import { DUOYUN_REQUEST_HEADERS } from './requestHeaders.js'

/**
 * 【底座用户体系 API·duoyun(ECSC) 实现】
 * 产品侧登录对接平台 evelynn 用户服务（ECSC 统一登录页同款接口，draco 同构信封
 * {success, entity, errorMessage}），接口前缀 /ecsc/api/ecsc/evelynn；登录请求不带 Bearer，
 * 需带固定 sid 与 Basic 头（平台约定，与 estack draco 登录链路同值）。
 * 其余平台 epic 模块 API 认证 = Bearer pubdutToken + sid 请求头。
 * 出参统一映射为 estack draco 兼容信封 {body:{list}}，消费方（getArrayPayload / res.body.list）零改动。
 */
const platformAxios = axios.create({
  // 平台 API 命名空间（生产经公共 Nginx 同域直连；dev 由 vite 代理 /ecsc/api/ecsc/ 转发，见 VITE_PROXY_ECSC_API）
  baseURL: import.meta.env.VITE_PLATFORM_API_BASE || '/ecsc/api/ecsc',
  withCredentials: true,
  timeout: 10000
})

platformAxios.interceptors.request.use((request) => {
  request.headers['Authorization'] = getCmecToken() ? `Bearer ${getCmecToken()}` : ''
  Object.assign(request.headers, DUOYUN_REQUEST_HEADERS)
  return request
})

// 平台网关约定头（与 estack draco 登录链路同值：CLIENT:SECRET 的 Base64 + 固定 sid）
const DUOYUN_BASIC_AUTH = 'Basic Q0xJRU5UOlNFQ1JFVA=='

// 登录链路独立实例：不带 Bearer（登录时尚无 token），仅 Basic + sid，照 ECSC 统一登录页抓包
const loginAxios = axios.create({
  baseURL: `${import.meta.env.VITE_PLATFORM_API_BASE || '/ecsc/api/ecsc'}/evelynn`,
  withCredentials: true,
  timeout: 10000
})

loginAxios.interceptors.request.use((request) => {
  request.headers['Authorization'] = DUOYUN_BASIC_AUTH
  Object.assign(request.headers, DUOYUN_REQUEST_HEADERS)
  return request
})

export function login(data) {
  return loginAxios.post('/v1/users/login', data).then((response) => response.data)
}

export function getSliderCaptcha() {
  return loginAxios.get('/v1/images/pictures-verification', { params: { noloading: 'true' } }).then((response) => response.data)
}

export function verifySliderCaptcha(params) {
  return loginAxios.get('/v1/images/checkcap/code', { params }).then((response) => response.data)
}

/**
 * 当前登录用户（evelynn 用户服务，ECSC 公共头部同款接口）。
 * 认证 = Bearer pubdutToken + sid，由 platformAxios 拦截器统一注入——裸 axios 仅凭
 * pubdutToken cookie 会被平台网关 500，sid 缺失报「产品类型不存在」。
 */
export function getCurrentUser() {
  return platformAxios.get('/evelynn/v1/users/current-user').then((response) => response.data)
}

/**
 * 可用业务系统列表（替代 estack POST /drac/inner/v1/projects/list/available）。
 * 1021 决定前端不直连底座：改经 moma 后端代查（tenant /web/service-menu/businesses → base-platform
 * → evelynn #2 resource-business，用户凭证经网关注入+服务间透传，无需本地读 token）。
 * moma 端点经 platformAxios 走 /moma/maas/ 产品族（平台网关已注册路由）；
 * 出参维持 {body:{list}}（estack draco 信封兼容，id/name 与消费方映射对齐）。
 */
export async function listAvailableProjects() {
  const res = await platformAxios.get('/moma/maas/console/service-menu/businesses')
  const list = res?.data?.body?.list
  return { body: { list: Array.isArray(list) ? list : [] } }
}
