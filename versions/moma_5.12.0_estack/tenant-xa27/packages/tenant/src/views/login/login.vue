<template>
  <div class="login-container">
    <header class="login-nav">
      <a
        class="brand"
        :href="`${BASE}landing`"
        :aria-label="brandContent.brandName"
      >
        <span
          class="brand-mark"
          aria-hidden="true"
        >
          <img
            :src="xionganLogo"
            alt=""
          />
        </span>
        <span class="brand-copy">
          <span class="brand-name">{{ brandContent.brandName }}</span>
          <span class="brand-en">{{ brandContent.brandEn }}</span>
        </span>
      </a>

      <!-- <button
        class="lang-btn"
        type="button"
        @click="toggleLocale"
      >
        {{ langTooltip }}
      </button> -->
    </header>

    <div
      class="aurora-field"
      aria-hidden="true"
    >
      <span class="light-beam beam-one"></span>
      <span class="light-beam beam-two"></span>
      <span class="light-grid"></span>
    </div>

    <main
      class="login-shell"
      :class="{ 'is-register': showRegistration }"
    >
      <section
        class="login-identity"
        :aria-label="brandContent.brandName"
      >
        <!-- <h1
          class="identity-title"
          :class="{ 'is-en': locale === 'en' }"
        >
          {{ t.title }}
        </h1>
        <p class="identity-subtitle">{{ brandContent.brandEn }}</p> -->
      </section>

      <section
        class="login-card"
        :class="{ 'is-register': showRegistration }"
        :aria-label="formHeading"
      >
        <div
          class="login-header"
          v-if="!showRegistration && !showForgotPwd && !showChangePwd"
        >
          <span class="login-kicker">{{ brandContent.brandEn }}</span>
          <h2 class="login-title">{{ formHeading }}</h2>
          <p class="login-desc">{{ formDescription }}</p>
        </div>

        <div
          v-if="!showRegistration && !showForgotPwd && !showChangePwd"
          class="login-tabs"
        >
          <button
            type="button"
            :class="['tab-btn', { active: activeTab === 'account' }]"
            @click="activeTab = 'account'"
          >
            {{ t.accountTab }}
          </button>
          <button
            type="button"
            :class="['tab-btn', { active: activeTab === 'phone' }]"
            @click="activeTab = 'phone'"
          >
            {{ t.phoneTab }}
          </button>
        </div>
        <form
          v-if="!showRegistration && !showForgotPwd && !showChangePwd"
          @submit.prevent="handleSubmit"
          class="login-form"
        >
          <template v-if="activeTab === 'account'">
            <transition
              name="form-fade"
              mode="out-in"
            >
              <div
                v-if="!isVerify"
                key="credentials"
                class="credential-fields"
              >
                <div class="form-group">
                  <label class="field-label">{{ t.usernamePlaceholder }}</label>
                  <div class="input-wrapper">
                    <svg
                      class="input-icon"
                      viewBox="0 0 24 24"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path
                        d="M12 12c2.7 0 5-2.3 5-5s-2.3-5-5-5-5 2.3-5 5 2.3 5 5 5zm0 2c-3.3 0-10 1.7-10 5v2h20v-2c0-3.3-6.7-5-10-5z"
                        fill="currentColor"
                      />
                    </svg>
                    <input
                      ref="usernameInputRef"
                      v-model.trim="formData.username"
                      type="text"
                      class="form-input"
                      :placeholder="t.usernamePlaceholder"
                      :maxlength="usernameLimit?.max"
                      @change="syncAutofillValues"
                      @blur="syncAutofillValues"
                      required
                    />
                  </div>
                  <p
                    v-if="formErrors.username"
                    class="field-error"
                  >
                    {{ formErrors.username }}
                  </p>
                </div>

                <div class="form-group">
                  <label class="field-label">{{ t.passwordPlaceholder }}</label>
                  <div class="input-wrapper">
                    <svg
                      class="input-icon"
                      viewBox="0 0 24 24"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path
                        d="M18 8h-1V6c0-2.8-2.2-5-5-5S7 3.2 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zM12 17c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zM9 8V6c0-1.7 1.3-3 3-3s3 1.3 3 3v2H9z"
                        fill="currentColor"
                      />
                    </svg>
                    <div class="password-input-wrapper">
                      <input
                        ref="passwordInputRef"
                        v-model.trim="formData.password"
                        :type="showPassword ? 'text' : 'password'"
                        class="form-input password-input"
                        :placeholder="t.passwordPlaceholder"
                        @change="syncAutofillValues"
                        @blur="syncAutofillValues"
                        required
                      />
                      <e-icon
                        class="password-toggle-icon"
                        :type="showPassword ? 'display' : 'hide'"
                        @click="showPassword = !showPassword"
                      >
                      </e-icon>
                    </div>
                  </div>
                  <p
                    v-if="formErrors.password"
                    class="field-error"
                  >
                    {{ formErrors.password }}
                  </p>
                </div>

                <div class="recover-links">
                  <a @click="showForgotPwd = true">{{ locale === 'zh' ? '忘记密码' : 'Forgot Password' }}</a>
                  <a @click="showChangePwd = true">{{ locale === 'zh' ? '修改密码' : 'Change Password' }}</a>
                </div>

                <button
                  type="submit"
                  class="submit-btn"
                  :disabled="loading || captchaLoading"
                >
                  {{ loading ? t.logging : t.submit }}
                </button>

                <button
                  v-if="registerEnabled"
                  type="button"
                  class="register-entry"
                  @click="showRegistration = true"
                >
                  {{ locale === 'zh' ? '还没有账号？' : 'No account yet?' }}
                  <span>{{ locale === 'zh' ? '立即注册 >' : 'Register >' }}</span>
                </button>
              </div>
              <div
                v-else
                key="verify"
                class="slide-verify-container"
              >
                <div class="verify-header">
                  <button
                    type="button"
                    class="verify-back"
                    @click="isVerify = false"
                  >
                    ←
                  </button>
                  <div>
                    <h3>{{ t.verificationAction }}</h3>
                    <p>{{ t.sliderText }}</p>
                  </div>
                </div>
                <slide-block-verify
                  ref="slideblock"
                  :captcha="captcha"
                  :w="380"
                  :h="260"
                  :slider-text="t.sliderText"
                  :verifying-text="t.sliderVerifying"
                  :success-text="t.sliderSuccess"
                  :failed-text="t.sliderFailed"
                  :refresh-text="t.sliderRefresh"
                  @verify="onVerifySlider"
                  @refresh="loadSliderCaptcha"
                />
              </div>
            </transition>
          </template>
          <template v-else>
            <div class="form-group">
              <label class="field-label">{{ t.phonePlaceholder }}</label>
              <div class="input-wrapper">
                <svg
                  class="input-icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    d="M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z"
                    fill="currentColor"
                  />
                </svg>
                <input
                  v-model.trim="phoneForm.phone"
                  type="text"
                  class="form-input"
                  :placeholder="t.phonePlaceholder"
                />
              </div>
              <p
                v-if="formErrors.phone"
                class="field-error"
              >
                {{ formErrors.phone }}
              </p>
            </div>
            <div class="form-group">
              <label class="field-label">{{ t.codePlaceholder }}</label>
              <div style="display: flex; gap: 12px">
                <div
                  class="input-wrapper"
                  style="flex: 1"
                >
                  <svg
                    class="input-icon"
                    viewBox="0 0 24 24"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path
                      d="M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4l-8 5-8-5V6l8 5 8-5v2z"
                      fill="currentColor"
                    />
                  </svg>
                  <input
                    v-model.trim="phoneForm.code"
                    type="text"
                    class="form-input"
                    :placeholder="t.codePlaceholder"
                    maxlength="6"
                    inputmode="numeric"
                    @input="phoneForm.code = phoneForm.code.replace(/\D/g, '')"
                    style="padding-right: 12px"
                  />
                </div>
                <button
                  type="button"
                  class="verification-button"
                  :disabled="codeCountdown > 0 || codeLoading"
                  @click="sendCode"
                  style="width: 140px; flex-shrink: 0"
                >
                  {{ codeLoading ? '...' : codeCountdown > 0 ? t.codeRetry.replace('{n}', codeCountdown) : t.getCode }}
                </button>
              </div>
              <p class="code-hint">{{ t.codeHint }}</p>
              <p
                v-if="formErrors.code"
                class="field-error"
              >
                {{ formErrors.code }}
              </p>
            </div>
            <button
              type="button"
              class="submit-btn"
              :disabled="phoneLoginLoading"
              @click="handlePhoneSubmit"
            >
              {{ phoneLoginLoading ? t.logging : t.submit }}
            </button>
            <button
              v-if="registerEnabled"
              type="button"
              class="register-entry"
              @click="showRegistration = true"
            >
              {{ locale === 'zh' ? '还没有账号？' : 'No account yet?' }}
              <span>{{ locale === 'zh' ? '立即注册 >' : 'Register >' }}</span>
            </button>
          </template>
        </form>
        <register-form
          v-else-if="showRegistration"
          :locale="locale"
          @back="showRegistration = false"
          @success="showRegistration = false"
        />
        <ForgotPassword
          v-else-if="showForgotPwd"
          :locale="locale"
          @back="showForgotPwd = false"
        />
        <ChangePassword
          v-else-if="showChangePwd"
          :locale="locale"
          @back="showChangePwd = false"
        />
      </section>
    </main>
  </div>
</template>

<script setup>
import { useAppConfig } from '@/utils/appConfig'
import { reactive, ref, computed, onMounted, onBeforeUnmount, getCurrentInstance, watch, h } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { EMessage } from '@cmss-bfs/haloe'
import {
  estackLogin,
  getSliderCaptcha,
  verifySliderCaptcha,
  getUsernameLengthLimit,
  sendPhoneCode,
  phoneCodeLogin,
  getPwdExpireNotice
} from '@/api/login'
import { setCmecToken } from '@/utils/cookie'
import EncryptUtil from '@/utils/encryptUtil'
import LOCALES from '@/views/landing/locales'
import xionganLogo from '@/assets/img/login/xiongan-logo.png'
import loginBgc from '@/assets/img/login/login-bgc.svg'
import SlideBlockVerify from './slideBlockVerify.vue'
import RegisterForm from './registerForm.vue'
import ForgotPassword from './ForgotPassword.vue'
import ChangePassword from './ChangePassword.vue'

const context = getCurrentInstance().appContext.config.globalProperties

const router = useRouter()
const route = useRoute()
const BASE = import.meta.env.BASE_URL

const locale = ref(localStorage.getItem('login-locale') || 'zh')
const showRegistration = ref(false)
const showForgotPwd = ref(false)
const showChangePwd = ref(false)

// 品牌配置覆盖（config.json 的 BRANDING，未配置用内置文案）
const branding = useAppConfig()?.branding || {}
// 注册入口开关（config.json 的 REGISTER_ENABLED，未配置时默认开放）
const registerEnabled = useAppConfig()?.features?.register ?? true
const t = computed(() => ({
  ...LOCALES.login[locale.value],
  title: branding.productName || LOCALES.login[locale.value].title,
  enTitle: branding.productNameEn || LOCALES.login[locale.value].enTitle
}))
const landingContent = computed(() => LOCALES.landing[locale.value])
const brandContent = computed(() => ({
  brandName: branding.productName || landingContent.value.brandName || t.value.title,
  brandEn: branding.productNameEn || landingContent.value.brandEn || t.value.enTitle
}))
const langTooltip = computed(() => (locale.value === 'zh' ? 'EN' : '中文'))
const formHeading = computed(() => {
  if (!showRegistration.value) return t.value.formTitle
  return locale.value === 'zh' ? '账号注册' : 'Create account'
})
const formDescription = computed(() => {
  if (showRegistration.value) {
    return locale.value === 'zh' ? '提交注册资料，申请开通平台账号' : 'Submit your details to request platform access'
  }
  return locale.value === 'zh' ? '请完成账号认证后进入管理控制台' : 'Verify your account to enter the console'
})

const toggleLocale = () => {
  const next = locale.value === 'zh' ? 'en' : 'zh'
  locale.value = next
  localStorage.setItem('login-locale', next)
}

const formData = reactive({
  username: '',
  password: ''
})

const loading = ref(false)
const showPassword = ref(false)
const isVerify = ref(false)
const captchaLoading = ref(false)
const captcha = ref({})
const slideblock = ref(null)
const verifiedCaptcha = ref({ capcode: '', xpos: null })
const verificationPassed = ref(false)
const usernameLimit = ref(null)

const usernameInputRef = ref(null)
const passwordInputRef = ref(null)
let autofillTimer = null

const activeTab = ref('account')
const phoneForm = reactive({ phone: '', code: '' })
const codeLoading = ref(false)
const codeCountdown = ref(0)
const codeRecordId = ref('')
const phoneLoginLoading = ref(false)

const formErrors = reactive({
  username: '',
  password: '',
  phone: '',
  code: ''
})

const syncAutofillValues = () => {
  if (usernameInputRef.value && usernameInputRef.value.value && !formData.username) {
    formData.username = usernameInputRef.value.value
  }
  if (passwordInputRef.value && passwordInputRef.value.value && !formData.password) {
    formData.password = passwordInputRef.value.value
  }
}

const fetchUsernameLengthLimit = async () => {
  try {
    const result = await getUsernameLengthLimit()
    const entity = result?.entity
    if (!entity) return
    const min = entity.minUserNameLength ?? entity.minLength ?? entity.min
    const max = entity.maxUserNameLength ?? entity.maxLength ?? entity.max
    if (typeof min === 'number' && typeof max === 'number') {
      usernameLimit.value = { min, max }
    }
  } catch {
    // 静默失败，不阻塞登录流程
  }
}

onMounted(() => {
  document.documentElement.classList.add('login-page-active')
  document.body.classList.add('login-page-active')
  fetchUsernameLengthLimit()
  const type = route.query.type
  setTimeout(() => {
    if (type === 'force_offline') {
      onShowForceOfflineModal()
    } else if (type === 'auto_offline') {
      onShowAutoOfflineModal()
    }
  })
  // 浏览器自动填充不会触发 v-model 的 input 事件，需轮询检测 DOM 实际值并同步
  const delays = [100, 300, 600, 1000, 1500]
  delays.forEach((delay) => {
    setTimeout(syncAutofillValues, delay)
  })
  // 持续轮询一段时间以应对较慢的自动填充
  let pollCount = 0
  autofillTimer = setInterval(() => {
    syncAutofillValues()
    pollCount++
    if (pollCount > 10 || (formData.username && formData.password)) {
      clearInterval(autofillTimer)
      autofillTimer = null
    }
  }, 500)
})

onBeforeUnmount(() => {
  document.documentElement.classList.remove('login-page-active')
  document.body.classList.remove('login-page-active')
  if (autofillTimer) {
    clearInterval(autofillTimer)
    autofillTimer = null
  }
})

let codeTimer = null

const sendCode = async () => {
  if (codeCountdown.value > 0) return
  formErrors.phone = formErrors.code = ''
  if (!phoneForm.phone) {
    formErrors.phone = t.value.phoneRequired
    return
  }
  if (!/^\d{11}$/.test(phoneForm.phone)) {
    formErrors.phone = t.value.phoneInvalid
    return
  }
  codeLoading.value = true
  try {
    const result = await sendPhoneCode(EncryptUtil.rsaEncrypt(phoneForm.phone))
    if (result?.success) {
      codeRecordId.value = result?.entity
      codeCountdown.value = 60
      codeTimer = setInterval(() => {
        codeCountdown.value--
        if (codeCountdown.value <= 0) {
          clearInterval(codeTimer)
          codeTimer = null
        }
      }, 1000)
      EMessage.success({ content: t.value.codeSent, duration: 2 })
    } else {
      throw result || new Error(t.value.error)
    }
  } catch (error) {
    showError(error)
  } finally {
    codeLoading.value = false
  }
}

const handlePhoneSubmit = async () => {
  let valid = true
  formErrors.phone = formErrors.code = ''
  if (!phoneForm.phone) {
    formErrors.phone = t.value.phoneRequired
    valid = false
  } else if (!/^\d{11}$/.test(phoneForm.phone)) {
    formErrors.phone = t.value.phoneInvalid
    valid = false
  }
  if (!phoneForm.code) {
    formErrors.code = t.value.codeRequired
    valid = false
  } else if (!codeRecordId.value) {
    formErrors.code = t.value.getCodeFirst
    valid = false
  }
  if (!valid) return
  phoneLoginLoading.value = true
  let result = null
  try {
    result = await phoneCodeLogin({
      emailOrPhoneName: phoneForm.phone,
      verificationCode: phoneForm.code,
      id: codeRecordId.value
    })
    if (result?.entity?.access_token) {
      setCmecToken(result.entity.access_token, result.entity.expires_in)
      proceedLoginRedirect()
    } else {
      throw result || new Error(t.value.error)
    }
  } catch (error) {
    if (isPasswordOverFailed(error, result)) {
      showPasswordExpiredModal()
    } else {
      const errorCode = error?.response?.data?.errorCode || error?.errorCode || result?.errorCode
      const errorMsgMap = {
        VERIFICATION_CODE_ERROR: t.value.verificationCodeError,
        VERIFICATION_CODE_EXPIRE: t.value.verificationCodeExpire,
        LOGIN_USER_STATUS_FAILED: t.value.loginUserStatusFailed,
        LOGIN_USER_LOCKED_FAILED: t.value.loginUserLockedFailed
      }
      if (errorCode && errorMsgMap[errorCode]) {
        EMessage.error({ content: errorMsgMap[errorCode], duration: 3 })
      } else {
        showError(error)
      }
    }
  } finally {
    phoneLoginLoading.value = false
  }
}

watch(
  () => [formData.username, formData.password],
  () => {
    if (!verificationPassed.value) return
    verificationPassed.value = false
    verifiedCaptcha.value = { capcode: '', xpos: null }
  }
)

const getErrorData = (error) => error?.response?.data || error || {}

const showPasswordExpiredModal = () => {
  const title = locale.value === 'zh' ? '密码已过期' : 'Password Expired'
  const content =
    locale.value === 'zh'
      ? '您的密码已超过 90 天更换周期，依据《GB/T 22239-2019 网络安全等级保护基本要求》，为保障账户安全，请立即修改密码后方可登录。'
      : 'Your password has exceeded the 90-day rotation cycle. Per security policy, please change your password before logging in.'
  context.$Modal.warning({
    title,
    render: () =>
      h(
        'div',
        {
          style:
            'display:flex;margin-top:10px;align-items:flex-start;gap:12px;background:#fef0ef;border:1px solid #f7c5c1;color:#a8291e;padding:14px 16px;border-radius:6px;'
        },
        [h('e-icon', { type: 'android-alert', size: 28, color: '#a8291e' }), h('span', { style: 'color:#a8291e;line-height:1.6;' }, content)]
      ),
    okText: locale.value === 'zh' ? '修改密码' : 'Change Password',
    onOk: () => {
      showChangePwd.value = true
    }
  })
}

const isPasswordOverFailed = (error, result) => {
  const errorCode = error?.response?.data?.errorCode || error?.errorCode || result?.errorCode
  return errorCode === 'Login.UserPasswordOverFailed'
}

const showError = (error) => {
  const errorData = getErrorData(error)
  const errorMsg = errorData.errorMessage || errorData.message || errorData.error_description || errorData.error || t.value.error
  EMessage.error({
    content: errorMsg,
    duration: 3
  })
}

const loadSliderCaptcha = async () => {
  captchaLoading.value = true
  isVerify.value = true
  verificationPassed.value = false
  verifiedCaptcha.value = { capcode: '', xpos: null }
  try {
    const result = await getSliderCaptcha()
    if (!result?.success || !result?.entity?.capcode) {
      throw result || new Error(t.value.captchaLoadError)
    }
    captcha.value = result.entity
  } catch (error) {
    isVerify.value = false
    showError(getErrorData(error).errorMessage ? error : { errorMessage: t.value.captchaLoadError })
  } finally {
    captchaLoading.value = false
  }
}

const loginSuccess = async (entity) => {
  const accessToken = entity?.access_token
  if (!accessToken) {
    throw new Error(t.value.error)
  }
  setCmecToken(accessToken, entity.expires_in)

  try {
    const result = await getPwdExpireNotice()
    const daysToExpire = result?.entity?.daysToExpire
    console.log(result)
    if (daysToExpire !== undefined && daysToExpire !== null && daysToExpire <= 10) {
      const pwdExpiryTitle = locale.value === 'zh' ? '密码到期提醒' : 'Password Expiry Reminder'
      const warningMsg =
        daysToExpire === 0
          ? locale.value === 'zh'
            ? '您的密码距离过期不到24小时，依据《GB/T 22239-2019 网络安全等级保护基本要求》，密码需每 90 天更换一次，建议尽快修改密码。'
            : 'Your password will expire in less than 24 hours. Per security policy, please change your password as soon as possible.'
          : locale.value === 'zh'
            ? `您的密码将在 ${daysToExpire} 天后到期，依据《GB/T 22239-2019 网络安全等级保护基本要求》，密码需每 90 天更换一次，建议尽快修改密码。`
            : `Your password will expire in ${daysToExpire} days. Per security policy, please change your password as soon as possible.`
      context.$Modal.confirm({
        title: pwdExpiryTitle,
        render: () =>
          h(
            'div',
            {
              style: 'display:flex;margin-top:10px;align-items:flex-start;gap:12px;background:rgb(255,248,232);padding:14px 16px;border-radius:6px;'
            },
            [
              h('e-icon', { type: 'android-alert', size: 28, color: '#ff9900' }),
              h('span', { style: 'color:rgb(138,101,0);line-height:1.6;' }, warningMsg)
            ]
          ),
        okText: locale.value === 'zh' ? '修改密码' : 'Change Password',
        cancelText: locale.value === 'zh' ? '继续登录' : 'Continue Login',
        onOk: () => {
          showChangePwd.value = true
        },
        onCancel: () => {
          proceedLoginRedirect()
        }
      })
      return
    }
  } catch (e) {
    // 接口失败不阻塞登录
  }

  proceedLoginRedirect()
}

// 解析 redirect 参数为跳转地址：统一为 http/https 完整 URL
// 仅同域（origin 一致）的完整地址生效，跨域/非法值走默认控制台，防开放重定向
const resolveRedirectUrl = (redirect) => {
  if (!redirect || !/^https?:\/\//i.test(redirect)) return null
  try {
    const url = new URL(redirect)
    if (url.origin === window.location.origin) return url.href
  } catch (e) {
    /* 非法 URL 走默认 */
  }
  return null
}

const proceedLoginRedirect = () => {
  EMessage.success({
    content: t.value.success,
    duration: 2
  })
  const config = useAppConfig()
  const defaultTarget = config.enableWelcome ? `${BASE}console/welcome` : `${BASE}console/explore/modelSquare/modelSquareList`
  const target = resolveRedirectUrl(route.query.redirect) || defaultTarget
  setTimeout(() => {
    window.location.href = target
  }, 500)
}

const performLogin = async () => {
  loading.value = true
  try {
    const result = await estackLogin({
      username: EncryptUtil.rsaEncrypt(formData.username),
      password: EncryptUtil.rsaEncrypt(formData.password),
      capcode: verifiedCaptcha.value.capcode,
      xpos: verifiedCaptcha.value.xpos,
      isUkeyLogin: false
    })

    if (!result?.success) {
      throw result || new Error(t.value.error)
    }

    loginSuccess(result.entity)
  } catch (error) {
    if (isPasswordOverFailed(error, null)) {
      showPasswordExpiredModal()
    } else {
      showError(error)
    }
    // 登录失败（如用户名密码错误），回到凭证输入界面，不自动弹验证
    verificationPassed.value = false
    verifiedCaptcha.value = { capcode: '', xpos: null }
    isVerify.value = false
  } finally {
    loading.value = false
  }
}

const handleSubmit = async () => {
  syncAutofillValues()
  let valid = true
  formErrors.username = formErrors.password = ''
  if (!formData.username) {
    formErrors.username = t.value.warn
    valid = false
  }
  if (!formData.password) {
    formErrors.password = t.value.warn
    valid = false
  }
  if (!valid) return
  if (usernameLimit.value) {
    const { min, max } = usernameLimit.value
    const len = formData.username.length
    if (len < min || len > max) {
      formErrors.username = t.value.usernameLengthWarn.replace('{min}', min).replace('{max}', max)
      return
    }
  }
  // 点击登录直接弹出滑块验证
  await loadSliderCaptcha()
}

const onVerifySlider = async ({ capcode, xpos }) => {
  try {
    const result = await verifySliderCaptcha({ capcode, xpos })
    const passed = result?.success === true && result?.entity !== false
    if (!passed) {
      throw result || new Error(t.value.sliderFailed)
    }
    verifiedCaptcha.value = { capcode, xpos }
    verificationPassed.value = true
    slideblock.value?.markSuccess()
    // 验证通过后自动登录
    setTimeout(() => {
      isVerify.value = false
      performLogin()
    }, 600)
  } catch (error) {
    slideblock.value?.markFail()
    showError(getErrorData(error).errorMessage ? error : { errorMessage: t.value.sliderFailed })
    setTimeout(loadSliderCaptcha, 800)
  }
}

const onShowForceOfflineModal = () => {
  context.$Modal.confirm({
    title: t.value.forceOfflineTitle,
    okText: t.value.okText,
    onOk: () => {
      router.push({ path: '/login' }).catch(() => {})
    }
  })
}

const onShowAutoOfflineModal = () => {
  context.$Modal.confirm({
    title: t.value.autoOfflineTitle,
    okText: t.value.okText,
    onOk: () => {
      router.push({ path: '/login' }).catch(() => {})
    }
  })
}
</script>

<style scoped lang="scss">
:global(html.login-page-active),
:global(body.login-page-active) {
  min-width: 0 !important;
  overflow-x: hidden !important;
  overflow-y: auto !important;
}

:global(body.login-page-active #app),
:global(body.login-page-active .app-eis),
:global(body.login-page-active .app-ecloud) {
  width: 100% !important;
  min-width: 0 !important;
  max-width: 100% !important;
  overflow-x: hidden !important;
}

.login-container {
  position: relative;
  width: 100%;
  min-height: 100vh;
  overflow: hidden;
  color: #102035;
  background: url(@/assets/img/login/login-bgc.svg) no-repeat center center / cover;
  font-family:
    Inter,
    ui-sans-serif,
    system-ui,
    -apple-system,
    BlinkMacSystemFont,
    'Segoe UI',
    'PingFang SC',
    'Microsoft YaHei',
    Arial,
    sans-serif;
}

.login-nav {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 72px;
  padding: 0 clamp(20px, 4vw, 56px);
  border-bottom: 1px solid rgba(210, 223, 238, 0.56);
  backdrop-filter: blur(16px);
}

.brand {
  display: inline-flex;
  align-items: center;
  gap: 14px;
  color: inherit;
  text-decoration: none;
}

.brand-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  overflow: hidden;

  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
}

.brand-copy {
  display: flex;
  flex-direction: column;
  line-height: 1.12;
}

.brand-name {
  font-size: 16px;
  font-weight: 700;
  color: #102035;
  text-align: center;
}

.brand-en {
  margin-top: 4px;
  font-size: 11px;
  color: #64748b;
  text-transform: uppercase;
}

.lang-btn {
  min-width: 52px;
  height: 36px;
  padding: 0 14px;
  color: #35506e;
  background: transparent;
  border: 0;
  border-radius: 999px;
  cursor: pointer;

  &:hover,
  &:focus-visible {
    color: #1477ff;
    background: rgba(20, 119, 255, 0.08);
    outline: none;
  }
}

.aurora-field {
  position: absolute;
  inset: 0;
  overflow: hidden;

  &::before {
    content: '';
    position: absolute;
    inset: -20% -10%;
    background:
      linear-gradient(105deg, rgba(20, 119, 255, 0) 18%, rgba(20, 119, 255, 0.13) 34%, rgba(50, 197, 255, 0.18) 47%, rgba(20, 119, 255, 0) 64%),
      linear-gradient(78deg, rgba(21, 176, 151, 0) 18%, rgba(21, 176, 151, 0.12) 44%, rgba(255, 255, 255, 0) 70%);
    filter: blur(2px);
    animation: curtain-flow 12s ease-in-out infinite alternate;
  }

  &::after {
    content: '';
    position: absolute;
    inset: 0;
    background: transparent;
    pointer-events: none;
  }
}

.light-beam {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 34%;
  background: linear-gradient(90deg, transparent, rgba(126, 193, 255, 0.2), transparent);
  transform: skewX(-18deg);
  opacity: 0.68;
}

.beam-one {
  left: 4%;
}

.beam-two {
  right: 5%;
  opacity: 0.44;
}

.light-grid {
  position: absolute;
  left: 8%;
  right: 8%;
  bottom: 0;
  height: 42%;
  background: linear-gradient(rgba(20, 119, 255, 0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(20, 119, 255, 0.08) 1px, transparent 1px);
  background-size: 56px 56px;
  mask-image: linear-gradient(to top, rgba(0, 0, 0, 0.56), transparent);
}

.login-shell {
  position: relative;
  z-index: 2;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 430px;
  gap: clamp(32px, 5vw, 72px);
  align-items: center;
  width: min(1120px, calc(100% - 48px));
  min-height: 100vh;
  margin: 0 auto;
  padding: 112px 0 56px;
  margin-right: 8%;
}

.login-shell.is-register {
  grid-template-columns: minmax(0, 1fr) 430px;
  width: min(1120px, calc(100% - 48px));
}

.login-shell.is-register .identity-title {
  max-width: 500px;
  font-size: 42px;
  white-space: normal;
  text-wrap: balance;
}

.login-identity {
  min-width: 0;
}

.identity-title {
  max-width: min(100%, 620px);
  margin: 0;
  font-size: clamp(34px, 3.8vw, 48px);
  font-weight: 800;
  line-height: 1.14;
  color: #0f1f34;
  letter-spacing: 0;
  white-space: nowrap;
  text-align: center;

  &.is-en {
    max-width: 560px;
    font-size: clamp(32px, 3.4vw, 44px);
    line-height: 1.12;
    white-space: normal;
    text-wrap: balance;
  }
}

.identity-subtitle {
  margin: 14px 0 0;
  font-size: clamp(21px, 1.7vw, 27px);
  font-weight: 700;
  color: #1477ff;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  text-align: center;
}

.login-card {
  width: 100%;
  min-width: 460px;
  padding: 34px;
  background: rgba(255, 255, 255, 0.9);
  border: 1px solid #e3ebf5;
  border-radius: 8px;
  box-shadow: 0 24px 64px rgba(30, 69, 110, 0.13);
  backdrop-filter: blur(18px);
}

.login-card.is-register {
  padding: 22px;
}

.login-card.is-register .login-header {
  margin-bottom: 12px;
}

.login-header {
  margin-bottom: 28px;
}

.login-kicker {
  display: inline-flex;
  margin-bottom: 10px;
  color: #1477ff;
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.login-title {
  margin: 0;
  color: #102035;
  font-size: 26px;
  font-weight: 800;
  line-height: 1;
  letter-spacing: 0;
}

.login-desc {
  margin: 10px 0 0;
  color: #718197;
  font-size: 14px;
}

.login-form,
.credential-fields {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.form-group {
  width: 100%;
}

.field-label {
  display: block;
  margin-bottom: 8px;
  color: #33465f;
  font-size: 13px;
  font-weight: 700;
}

.input-wrapper {
  position: relative;
  display: flex;
  align-items: center;
}

.input-icon {
  position: absolute;
  left: 16px;
  z-index: 1;
  width: 19px;
  height: 19px;
  color: #8da1ba;
  pointer-events: none;
}

.form-input {
  width: 100%;
  height: 52px;
  padding: 0 48px;
  color: #102035;
  font-size: 15px;
  background: #f8fbff;
  border: 1px solid #dbe6f2;
  border-radius: 6px;
  outline: none;
  transition:
    border-color 0.2s ease,
    box-shadow 0.2s ease,
    background 0.2s ease;
  box-sizing: border-box;
}

.form-input::placeholder {
  color: #9aabbf;
}

.form-input:focus {
  background: #ffffff;
  border-color: rgba(20, 119, 255, 0.68);
  box-shadow: 0 0 0 4px rgba(20, 119, 255, 0.1);
}

.password-input-wrapper {
  position: relative;
  width: 100%;
}

.password-toggle-icon {
  position: absolute;
  right: 16px;
  top: 50%;
  z-index: 1;
  color: #8da1ba;
  font-size: 20px;
  cursor: pointer;
  transform: translateY(-50%);

  &:hover {
    color: #1477ff;
  }
}

.submit-btn,
.verification-button {
  width: 100%;
  border-radius: 6px;
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
  transition:
    transform 0.2s ease,
    box-shadow 0.2s ease,
    border-color 0.2s ease,
    background 0.2s ease;
}

.verification-button {
  height: 48px;
  color: #1477ff;
  background: #f3f8ff;
  border: 1px solid #cfe0f4;
}

.verification-button:not(:disabled):hover {
  border-color: rgba(20, 119, 255, 0.52);
  background: #eef6ff;
}

.verification-button:disabled {
  opacity: 0.52;
  cursor: not-allowed;
}

.verification-button.is-success {
  color: #0d7c6d;
  background: rgba(24, 184, 159, 0.12);
  border-color: rgba(24, 184, 159, 0.42);
  opacity: 1;
}

.verification-success-icon {
  margin-right: 6px;
  font-weight: 800;
}

.submit-btn {
  height: 54px;
  margin-top: 4px;
  color: #ffffff;
  background: linear-gradient(135deg, #1477ff 0%, #075bd8 100%);
  border: 0;
  box-shadow: 0 18px 40px rgba(20, 119, 255, 0.28);
}

.submit-btn:not(:disabled):hover {
  transform: translateY(-2px);
  box-shadow: 0 24px 48px rgba(20, 119, 255, 0.34);
}

.submit-btn:active {
  transform: scale(0.98);
}

.submit-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  transform: none;
  box-shadow: none;
}

.register-entry {
  align-self: flex-end;
  padding: 0;
  color: #52647a;
  font-size: 14px;
  background: transparent;
  border: 0;
  cursor: pointer;
}

.register-entry span {
  color: #1477ff;
  font-weight: 700;
}

.register-entry:hover span,
.register-entry:focus-visible span {
  text-decoration: underline;
}

.login-tabs {
  display: flex;
  gap: 0;
  margin-bottom: 20px;
  border-bottom: 2px solid #e3ebf5;
}

.tab-btn {
  flex: 1;
  padding: 10px 0;
  font-size: 15px;
  font-weight: 600;
  color: #718197;
  background: transparent;
  border: 0;
  border-bottom: 2px solid transparent;
  cursor: pointer;
  transition:
    color 0.2s ease,
    border-color 0.2s ease;
  margin-bottom: -2px;

  &:hover {
    color: #1477ff;
  }

  &.active {
    color: #1477ff;
    border-bottom-color: #1477ff;
  }
}

.code-hint {
  margin: 8px 0 0;
  color: #718197;
  font-size: 12px;
  line-height: 1.5;
}

.field-error {
  margin: 6px 0 0;
  color: #e74c3c;
  font-size: 12px;
  line-height: 1.4;
}

.recover-links {
  display: flex;
  justify-content: flex-end;
  gap: 14px;
  margin-top: -6px;
  font-size: 13px;

  a {
    color: #718197;
    cursor: pointer;
    transition: color 0.2s;

    &:hover {
      color: #1477ff;
    }

    + a {
      position: relative;
      padding-left: 14px;

      &::before {
        content: '';
        position: absolute;
        left: 0;
        top: 50%;
        transform: translateY(-50%);
        width: 1px;
        height: 12px;
        background: #d5dfea;
      }
    }
  }
}

.slide-verify-container {
  width: 100%;
  padding: 0;
}

.verify-header {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 18px;

  h3 {
    margin: 0;
    color: #102035;
    font-size: 20px;
    line-height: 1.3;
  }

  p {
    margin: 6px 0 0;
    color: #718197;
    font-size: 13px;
  }
}

.verify-back {
  flex: 0 0 auto;
  width: 34px;
  height: 34px;
  color: #1477ff;
  background: #f3f8ff;
  border: 1px solid #dbe6f2;
  border-radius: 50%;
  cursor: pointer;
}

.form-fade-enter-active,
.form-fade-leave-active {
  transition:
    opacity 0.2s ease,
    transform 0.2s ease;
}

.form-fade-enter-from,
.form-fade-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}

@keyframes curtain-flow {
  from {
    transform: translateX(-4%) scale(1);
  }

  to {
    transform: translateX(4%) scale(1.03);
  }
}

@media (max-width: 980px) {
  .login-shell {
    grid-template-columns: 1fr;
    gap: 36px;
    width: min(560px, calc(100% - 40px));
    padding-top: 104px;
  }

  .login-shell.is-register {
    grid-template-columns: 1fr;
    width: min(560px, calc(100% - 40px));
  }

  .login-identity {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
  }

  .identity-title {
    white-space: normal;
    text-wrap: balance;
  }
}

@media (max-width: 640px) {
  .login-nav {
    height: 64px;
    padding: 0 16px;
  }

  .brand-mark {
    width: 34px;
    height: 34px;
  }

  .brand-name {
    max-width: 158px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 14px;
  }

  .brand-en {
    display: none;
  }

  .login-shell {
    width: calc(100% - 32px);
    padding: 92px 0 32px;
  }

  .identity-title {
    font-size: clamp(24px, 7vw, 30px);
    white-space: normal;
    text-wrap: balance;
  }

  .identity-subtitle {
    font-size: 14px;
    letter-spacing: 0.08em;
  }

  .login-card {
    padding: 24px;
  }

  .login-card.is-register {
    padding: 22px 18px;
  }

  .login-title {
    font-size: 26px;
  }
}

@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    scroll-behavior: auto !important;
    transition-duration: 0.01ms !important;
  }
}
</style>
