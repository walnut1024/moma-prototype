import { axiosInstance } from './request'

export function login(data) {
  return axiosInstance.post('/login', data)
}

export function getPwdExpireNotice() {
  // draco 属平台命名空间（/estack/api/estack/**，不带产品段 /moma），显式基底防被主 axios 的产品段前缀拼接
  return axiosInstance.get(`/estack/draco/v1/users/password/expire-notice`, { baseURL: '/estack/api' })
}

// draco 用户体系接口已抽离至 @moma/shared platform/estack/authApi（P2），此处 re-export 保持调用方零改动
export {
  estackLogin,
  getSliderCaptcha,
  verifySliderCaptcha,
  getUsernameLengthLimit,
  getManagementOrganizations,
  checkUsernameAvailability,
  checkEmailAvailability,
  sendRegisterVerificationCode,
  createUserApplication,
  checkTenantNameAvailability,
  createTenantRegistration,
  createUserAccount,
  sendPhoneCode,
  sendVerificationCode,
  verifyCode,
  resetPassword,
  getUsernameByEmailOrPhone,
  phoneCodeLogin
} from '@moma/shared/src/platform/estack/authApi.js'
