import axios from 'axios'

/**
 * 【底座用户体系 API·estack 实现】/estack/api/estack/draco 认证服务：
 * 登录/滑块验证/注册/租户开通/密码/短信/组织等全套接口。
 * 登录请求不带 Bearer token，需带固定 SID 与 Basic 头（底座约定）。
 * draco 网关前缀可用 VITE_API_GATEWAY 覆盖（默认 /estack/api）。
 */
const ESTACK_SID = 'bf5eadddf8eb496bb7788474f8322c6e'
const ESTACK_BASIC_AUTH = 'Basic Q0xJRU5UOlNFQ1JFVA=='

const loginAxios = axios.create({
  baseURL: `${import.meta.env.VITE_API_GATEWAY || '/estack/api'}/estack/draco`,
  withCredentials: true,
  timeout: 10000
})

loginAxios.interceptors.request.use((request) => {
  request.headers['SID'] = ESTACK_SID
  request.headers['Estack-Language'] = localStorage.getItem('login-locale') === 'en' ? 'en-US' : 'zh-CN'
  request.headers['Authorization'] = ESTACK_BASIC_AUTH
  return request
})

// 会话用户实例（current-user）：draco 会话 cookie 认证（accessToken/Authorization 双 cookie，
// withCredentials 携带），不带 SID/Basic（那是登录族约定）；未登录返回 success:false 而非 5xx，
// 登录页已登录判定依赖此形态
const userAxios = axios.create({
  baseURL: `${import.meta.env.VITE_API_GATEWAY || '/estack/api'}/estack/draco`,
  withCredentials: true,
  timeout: 10000
})

// 当前登录用户（契约 authApi.getCurrentUser·estack 实现）；信封 {success, entity} 与 duoyun evelynn 同构
export function getCurrentUser() {
  return userAxios.get('/v1/users/current-user').then((response) => response.data)
}

export function estackLogin(data) {
  return loginAxios.post('/v1/users/login', data).then((response) => response.data)
}

// 契约中性名别名（contract.js authApi 产品侧登录能力组）；estackLogin 为历史兼容保留
export const login = estackLogin

export function getSliderCaptcha() {
  return loginAxios.get('/v1/images/pictures-verification').then((response) => response.data)
}

export function verifySliderCaptcha(params) {
  return loginAxios.get('/v1/images/checkcap/code', { params }).then((response) => response.data)
}

export function getUsernameLengthLimit() {
  return loginAxios.get('/v1/username-length-limit').then((response) => response.data)
}

export function getManagementOrganizations() {
  return loginAxios.get('/v1/users/query-management-organization').then((response) => response.data)
}

export function checkUsernameAvailability(userName) {
  return loginAxios.get('/v1/tenants/checkInformation', { params: { userName } }).then((response) => response.data)
}

export function checkEmailAvailability(email) {
  return loginAxios.get('/v1/users/email/usability', { params: { email } }).then((response) => response.data)
}

export function sendRegisterVerificationCode(phone, countryCode) {
  return loginAxios.get('/v1/users/send/user-apply/verification-code', { params: { phone, countryCode } }).then((response) => response.data)
}

export function createUserApplication(data) {
  return loginAxios.post('/v1/users/login/create', data).then((response) => response.data)
}

export function checkTenantNameAvailability(tenantName) {
  return loginAxios.get('/v1/tenants/checkInformation', { params: { tenantName } }).then((response) => response.data)
}

export function createTenantRegistration(data) {
  return loginAxios.post('/v1/users/login/createTenant', data).then((response) => response.data)
}

export function createUserAccount(data) {
  return loginAxios.post('/v1/users/login/createUserAccount', data).then((response) => response.data)
}

export function sendPhoneCode(emailOrPhone) {
  return loginAxios
    .get('/v1/users/send/verification-code', {
      params: { emailOrPhone, type: 'USER_LOGIN' }
    })
    .then((response) => response.data)
}

export function sendVerificationCode(emailOrPhone, type, countryCode) {
  return loginAxios
    .get('/v1/users/send/verification-code', {
      params: { emailOrPhone, type, countryCode: countryCode || '' }
    })
    .then((response) => response.data)
}

export function verifyCode(kaptchasId, verificationCode) {
  return loginAxios
    .get(`/v1/users/kaptchas/${kaptchasId}`, {
      params: { verificationCode }
    })
    .then((response) => response.data)
}

export function resetPassword(data) {
  const { emailOrPhone, countryCode, newPassword, password } = data
  const params = new URLSearchParams()
  params.append('emailOrPhone', emailOrPhone)
  params.append('countryCode', countryCode)

  return loginAxios.put(`/v1/users/password/reset?${params.toString()}`, { newPassword, password }).then((response) => response.data)
}

export function getUsernameByEmailOrPhone(emailOrPhone, countryCode) {
  return loginAxios
    .get('/v1/users/getusername-by-emailorphone', {
      params: { emailOrPhone, countryCode: countryCode || '' }
    })
    .then((response) => response.data)
}

export function phoneCodeLogin(data) {
  return loginAxios.post('/v1/users/login/verification-code', data).then((response) => response.data)
}
