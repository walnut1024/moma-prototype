<template>
  <form
    class="register-form"
    @submit.prevent="handleSubmit"
  >
    <div class="register-grid">
      <label class="register-field text-validation-field">
        <span class="field-label">{{ copy.name }}</span>
        <input
          v-model="form.name"
          class="register-control"
          :class="{ 'is-error': fieldErrors.userName }"
          type="text"
          :placeholder="copy.namePlaceholder"
          :maxlength="usernameLimit?.max"
          autocomplete="name"
          required
          @focus="nameFocused = true"
          @blur="onNameBlur"
        />
        <transition name="rules-fade">
          <span
            v-if="nameFocused"
            class="text-rules"
            role="status"
          >
            <span
              v-for="rule in nameRules"
              :key="rule.key"
              class="text-rule"
              :class="{ 'is-passed': rule.passed }"
            >
              <span
                class="rule-icon"
                aria-hidden="true"
                >{{ rule.passed ? '✓' : '×' }}</span
              >
              <span>{{ rule.label }}</span>
            </span>
          </span>
        </transition>
        <span class="field-error">{{ fieldErrors.userName }}</span>
      </label>

      <label class="register-field password-field">
        <span class="field-label">{{ copy.password }}</span>
        <span class="password-control">
          <input
            v-model="form.password"
            class="register-control"
            :class="{ 'is-error': fieldErrors.password }"
            :type="showPassword ? 'text' : 'password'"
            :placeholder="copy.passwordPlaceholder"
            autocomplete="new-password"
            aria-describedby="password-rules"
            required
            @focus="passwordFocused = true"
            @blur="onPasswordBlur"
          />
          <e-icon
            class="password-toggle"
            :type="showPassword ? 'display' : 'hide'"
            @click="showPassword = !showPassword"
          ></e-icon>
        </span>
        <transition name="rules-fade">
          <span
            v-if="passwordFocused"
            id="password-rules"
            class="password-rules"
            role="status"
          >
            <span
              v-for="rule in passwordRules"
              :key="rule.key"
              class="password-rule"
              :class="{ 'is-passed': rule.passed }"
            >
              <span
                class="rule-icon"
                aria-hidden="true"
                >{{ rule.passed ? '✓' : '×' }}</span
              >
              <span>{{ rule.label }}</span>
            </span>
          </span>
        </transition>
        <span class="field-error">{{ fieldErrors.password }}</span>
      </label>

      <label class="register-field">
        <span class="field-label">{{ copy.confirmPassword }}</span>
        <span class="password-control">
          <input
            v-model="form.confirmPassword"
            class="register-control"
            :class="{ 'is-error': fieldErrors.confirmPassword }"
            :type="showConfirmPassword ? 'text' : 'password'"
            :placeholder="copy.confirmPasswordPlaceholder"
            autocomplete="new-password"
            :aria-invalid="Boolean(fieldErrors.confirmPassword)"
            required
            @blur="validateConfirmPassword"
          />
          <e-icon
            class="password-toggle"
            :type="showConfirmPassword ? 'display' : 'hide'"
            @click="showConfirmPassword = !showConfirmPassword"
          ></e-icon>
        </span>
        <span class="field-error">{{ fieldErrors.confirmPassword }}</span>
      </label>

      <label class="register-field">
        <span class="field-label">{{ copy.email }}</span>
        <input
          v-model.trim="form.email"
          class="register-control"
          :class="{ 'is-error': fieldErrors.email }"
          type="email"
          :placeholder="copy.emailPlaceholder"
          autocomplete="email"
          :aria-invalid="Boolean(fieldErrors.email)"
          required
          @blur="validateEmailAvailability"
        />
        <span class="field-error">{{ fieldErrors.email }}</span>
      </label>

      <label class="register-field">
        <span class="field-label">{{ copy.phone }}</span>
        <span class="phone-control">
          <span class="country-select-control">
            <select
              v-model="form.countryCode"
              class="country-code"
              :aria-label="copy.countryCode"
            >
              <option value="86">+86</option>
            </select>
          </span>
          <input
            v-model.trim="form.phone"
            class="register-control phone-input"
            :class="{ 'is-error': fieldErrors.phone }"
            type="tel"
            inputmode="numeric"
            :placeholder="copy.phonePlaceholder"
            autocomplete="tel"
            :aria-invalid="Boolean(fieldErrors.phone)"
            required
            @blur="validatePhoneFormat"
          />
        </span>
        <span class="field-error">{{ fieldErrors.phone }}</span>
      </label>

      <label class="register-field">
        <span class="field-label">{{ copy.referrer }}</span>
        <input
          v-model.trim="form.referrer"
          class="register-control"
          :class="{ 'is-error': fieldErrors.referrer }"
          type="text"
          maxlength="32"
          :placeholder="copy.referrerPlaceholder"
          @blur="validateReferrer"
        />
        <span class="field-error">{{ fieldErrors.referrer }}</span>
      </label>

      <label class="register-field">
        <span class="field-label">{{ copy.recomPhone }}</span>
        <span class="phone-control">
          <span class="country-select-control">
            <select
              v-model="form.countryCode"
              class="country-code"
              :aria-label="copy.countryCode"
            >
              <option value="86">+86</option>
            </select>
          </span>
          <input
            v-model.trim="form.recomPhone"
            class="register-control phone-input"
            :class="{ 'is-error': fieldErrors.recomPhone }"
            type="tel"
            inputmode="numeric"
            :placeholder="copy.phonePlaceholder"
            autocomplete="tel"
            :aria-invalid="Boolean(fieldErrors.recomPhone)"
            @blur="validateRecomPhoneFormat"
          />
        </span>
        <span class="field-error">{{ fieldErrors.recomPhone }}</span>
      </label>
      <label class="register-field">
        <span class="field-label">{{ copy.verificationCode }}</span>
        <span class="code-control">
          <input
            v-model.trim="form.verificationCode"
            class="register-control"
            type="text"
            inputmode="numeric"
            maxlength="6"
            @input="form.verificationCode = form.verificationCode.replace(/\D/g, '')"
            :placeholder="copy.verificationCodePlaceholder"
            required
          />
          <button
            class="code-button"
            type="button"
            :disabled="sendingCode || countdown > 0 || !canSendCode"
            @click="handleSendCode"
          >
            {{ codeButtonText }}
          </button>
        </span>
      </label>

      <div class="register-actions">
        <button
          class="register-submit"
          type="submit"
          :disabled="submitting || !canSubmit"
        >
          {{ submitting ? copy.submitting : copy.submit }}
        </button>
      </div>
    </div>

    <!-- <p class="agreement-copy">
      {{ copy.agreementPrefix }}
      <button
        type="button"
        @click="showAgreement(copy.privacyAgreement)"
      >
        {{ copy.privacyAgreement }}
      </button>
      {{ copy.and }}
      <button
        type="button"
        @click="showAgreement(copy.userAgreement)"
      >
        {{ copy.userAgreement }}
      </button>
    </p> -->

    <button
      class="back-login"
      type="button"
      @click="$emit('back')"
    >
      {{ copy.hasAccount }} <span>{{ copy.backLogin }}</span>
    </button>
  </form>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { EMessage } from '@cmss-bfs/haloe'
import {
  checkEmailAvailability,
  checkUsernameAvailability,
  createUserAccount,
  getUsernameLengthLimit,
  sendRegisterVerificationCode
} from '@/api/login'
import EncryptUtil from '@/utils/encryptUtil'

const props = defineProps({
  locale: {
    type: String,
    default: 'zh'
  }
})

const emit = defineEmits(['back', 'success'])

const COPY = {
  zh: {
    email: '电子邮箱',
    emailPlaceholder: '请输入电子邮箱',
    name: '用户名',
    namePlaceholder: '请输入用户名称',
    nameCharacters: '英文、”_”、”-”、数字组合',
    nameBoundary: '”_”和”-”均不能在名称的开头和末尾',
    nameNotNumeric: '不能为纯数字',
    nameLength: (min, max) => `${min}-${max}个字符`,
    password: '密码',
    passwordPlaceholder: '请输入密码',
    confirmPassword: '确认密码',
    confirmPasswordPlaceholder: '请再次输入密码',
    phone: '手机号',
    recomPhone: '推荐人手机号(非必填)',
    referrer: '推荐人(非必填)',
    referrerPlaceholder: '请输入推荐人姓名',
    referrerInvalid: '仅支持中英文，最长32个字符',
    phonePlaceholder: '请输入手机号',
    countryCode: '国际区号',
    verificationCode: '短信验证码',
    verificationCodePlaceholder: '请输入验证码',
    getCode: '获取验证码',
    codeSending: '发送中...',
    submit: '发起申请',
    submitting: '提交中...',
    agreementPrefix: '点击注册，即表示您同意',
    privacyAgreement: '《个人隐私协议》',
    userAgreement: '《用户协议》',
    and: '和',
    hasAccount: '已有账号，',
    usernameInvalid: '用户名不符合规范',
    backLogin: '去登录 >',
    required: '请完整填写注册信息',
    passwordMismatch: '两次输入密码不一致!',
    passwordInvalid: '密码不符合安全规则',
    passwordLength: '8–32个字符',
    passwordLowercase: '包含小写字母',
    passwordUppercase: '包含大写字母',
    passwordNumber: '包含数字',
    passwordSpecial: '包含特殊字符',
    passwordExcludesUsername: '密码不能包含名称',
    invalidEmail: '邮箱不符合规范',
    invalidPhone: '请输入正确的手机号',
    emailTaken: '该邮箱已被注册',
    userNameTaken: '该用户名已被注册',
    codeSent: '验证码已发送',
    codeRequired: '请先获取短信验证码',
    success: '注册申请已提交',
    requestFailed: '请求失败，请稍后重试',
    agreementPending: (name) => `${name}内容待配置`
  },
  en: {
    email: 'Email',
    emailPlaceholder: 'Enter your email',
    name: 'User name',
    usernameInvalid: 'Enter a valid User name',
    namePlaceholder: 'Enter your name',
    nameCharacters: 'English letters, underscores, hyphens, and numbers',
    nameBoundary: 'Underscores and hyphens cannot start or end the name',
    nameNotNumeric: 'Cannot be numbers only',
    nameLength: (min, max) => `${min}-${max} characters`,
    password: 'Password',
    passwordPlaceholder: 'Enter a password',
    confirmPassword: 'Confirm password',
    confirmPasswordPlaceholder: 'Enter the password again',
    phone: 'Phone number',
    recomPhone: "Recommender's Phone Number (Optional)",
    referrer: 'Referrer (Optional)',
    referrerPlaceholder: 'Enter referrer name',
    referrerInvalid: 'Only Chinese characters and English letters are allowed for Referrer (up to 32 characters)',
    phonePlaceholder: 'Enter your phone number',
    countryCode: 'Country code',
    verificationCode: 'SMS code',
    verificationCodePlaceholder: 'Enter the verification code',
    getCode: 'Send code',
    codeSending: 'Sending...',
    submit: 'Submit application',
    submitting: 'Submitting...',
    agreementPrefix: 'By registering, you agree to the',
    privacyAgreement: 'Privacy Policy',
    userAgreement: 'User Agreement',
    and: 'and',
    hasAccount: 'Already have an account?',
    backLogin: 'Sign in >',
    required: 'Complete all registration fields',
    passwordMismatch: 'The passwords do not match',
    passwordInvalid: 'Password does not meet the security requirements',
    passwordLength: '8–32 characters',
    passwordLowercase: 'Contains a lowercase letter',
    passwordUppercase: 'Contains an uppercase letter',
    passwordNumber: 'Contains a number',
    passwordSpecial: 'Contains a special character',
    passwordExcludesUsername: 'Does not contain the name',
    invalidEmail: 'Enter a valid email address',
    invalidPhone: 'Enter a valid phone number',
    emailTaken: 'This email is already registered',
    userNameTaken: 'This username is already registered',
    codeSent: 'Verification code sent',
    codeRequired: 'Request an SMS verification code first',
    success: 'Registration application submitted',
    requestFailed: 'Request failed. Please try again later.',
    agreementPending: (name) => `${name} content is not configured yet`
  }
}

const copy = computed(() => COPY[props.locale] || COPY.zh)
const sendingCode = ref(false)
const submitting = ref(false)
const countdown = ref(0)
const kaptchasId = ref('')
const showPassword = ref(false)
const showConfirmPassword = ref(false)
const passwordFocused = ref(false)
const nameFocused = ref(false)
const confirmPasswordTouched = ref(false)
const usernameLimit = ref(null)
let countdownTimer

const form = reactive({
  email: '',
  name: '',
  password: '',
  confirmPassword: '',
  countryCode: '86',
  phone: '',
  referrer: '',
  recomPhone: '',
  verificationCode: ''
})
const fieldErrors = reactive({
  confirmPassword: '',
  email: '',
  phone: '',
  userName: '',
  password: '',
  referrer: '',
  recomPhone: ''
})

const hasValidTextBoundaries = (value) => Boolean(value) && !/^[_-]|[_-]$/.test(value)
const nameRules = computed(() => {
  const name = form.name
  const limit = usernameLimit.value
  return [
    {
      key: 'characters',
      label: copy.value.nameCharacters,
      passed: Boolean(name) && /^[A-Za-z0-9_-]+$/.test(name)
    },
    { key: 'boundary', label: copy.value.nameBoundary, passed: hasValidTextBoundaries(name) },
    { key: 'numeric', label: copy.value.nameNotNumeric, passed: Boolean(name) && !/^\d+$/.test(name) },
    {
      key: 'length',
      label: limit ? copy.value.nameLength(limit.min, limit.max) : '',
      passed: !limit || (name.length >= limit.min && name.length <= limit.max),
      hidden: !limit
    }
  ].filter((rule) => !rule.hidden)
})
const nameValid = computed(() => nameRules.value.every((rule) => rule.passed))
const passwordRules = computed(() => {
  const password = form.password
  const name = form.name.toLowerCase()
  return [
    { key: 'length', label: copy.value.passwordLength, passed: password.length >= 8 && password.length <= 32 },
    { key: 'lowercase', label: copy.value.passwordLowercase, passed: /[a-z]/.test(password) },
    { key: 'uppercase', label: copy.value.passwordUppercase, passed: /[A-Z]/.test(password) },
    { key: 'number', label: copy.value.passwordNumber, passed: /\d/.test(password) },
    { key: 'special', label: copy.value.passwordSpecial, passed: /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password) },
    {
      key: 'name',
      label: copy.value.passwordExcludesUsername,
      passed: !name || !password.toLowerCase().includes(name)
    }
  ]
})
const passwordValid = computed(() => passwordRules.value.every((rule) => rule.passed))
const codeButtonText = computed(() => {
  if (sendingCode.value) return copy.value.codeSending
  if (countdown.value > 0) return `${countdown.value}s`
  return copy.value.getCode
})
const canSendCode = computed(() => /^\d{6,20}$/.test(form.phone) && !fieldErrors.phone)
const canSubmit = computed(() => {
  return Boolean(
    form.email &&
    form.name &&
    nameValid.value &&
    form.password &&
    form.confirmPassword &&
    passwordValid.value &&
    form.password === form.confirmPassword &&
    form.phone &&
    form.verificationCode &&
    kaptchasId.value &&
    !fieldErrors.confirmPassword &&
    !fieldErrors.email &&
    !fieldErrors.phone &&
    !fieldErrors.userName
  )
})

const getErrorMessage = (error) => {
  const data = error?.response?.data || error || {}
  return data.errorMessage || data.message || copy.value.requestFailed
}

const assertSuccess = (result) => {
  if (!result?.success) throw result || new Error(copy.value.requestFailed)
  return result.entity
}

const validateReferrer = () => {
  if (!form.referrer) {
    fieldErrors.referrer = ''
    return
  }
  if (!/^[\u4e00-\u9fffa-zA-Z]{1,32}$/.test(form.referrer)) {
    fieldErrors.referrer = copy.value.referrerInvalid
  } else {
    fieldErrors.referrer = ''
  }
}

const validateForm = ({ requireCode = true } = {}) => {
  const requiredValues = [form.email, form.name, form.password, form.confirmPassword, form.phone]
  if (requiredValues.some((value) => !value) || (requireCode && !form.verificationCode)) return copy.value.required
  if (!passwordValid.value) return copy.value.passwordInvalid
  if (form.password !== form.confirmPassword) return copy.value.passwordMismatch
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) return copy.value.invalidEmail
  if (!/^\d{6,20}$/.test(form.phone)) return copy.value.invalidPhone
  if (form.referrer && !/^[\u4e00-\u9fffa-zA-Z]{1,32}$/.test(form.referrer)) return copy.value.referrerInvalid
  if (form.recomPhone && !/^\d{6,20}$/.test(form.recomPhone)) return copy.value.invalidPhone
  if (!nameValid.value) return copy.value.nameBoundary
  if (usernameLimit.value) {
    const { min, max } = usernameLimit.value
    if (form.name.length < min || form.name.length > max) return copy.value.nameLength(min, max)
  }
  // if (requireCode && !kaptchasId.value) return copy.value.codeRequired
  return ''
}

const showWarning = (content) => EMessage.warning({ content, duration: 3 })

const validateConfirmPassword = () => {
  confirmPasswordTouched.value = true
  fieldErrors.confirmPassword = form.confirmPassword && form.confirmPassword !== form.password ? copy.value.passwordMismatch : ''
}

const validatePassword = () => {
  if (!form.password) {
    fieldErrors.password = ''
    return
  }
  if (!passwordValid.value) {
    fieldErrors.password = copy.value.passwordInvalid
  } else {
    fieldErrors.password = ''
  }
}

const validateEmailAvailability = async () => {
  const email = form.email
  if (!email) {
    fieldErrors.email = ''
    return
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    fieldErrors.email = copy.value.invalidEmail
    return
  }
  try {
    const available = assertSuccess(await checkEmailAvailability(EncryptUtil.rsaEncrypt(email)))
    if (form.email !== email) return
    fieldErrors.email = available ? '' : copy.value.emailTaken
  } catch (error) {
    if (form.email === email) EMessage.error({ content: getErrorMessage(error), duration: 3 })
  }
}

const validatePhoneFormat = () => {
  const phone = form.phone
  if (!phone) {
    fieldErrors.phone = ''
    return
  }
  if (!/^\d{6,20}$/.test(phone)) {
    fieldErrors.phone = copy.value.invalidPhone
    return
  }
  fieldErrors.phone = ''
}

const validateRecomPhoneFormat = () => {
  if (!form.recomPhone) {
    fieldErrors.recomPhone = ''
    return
  }
  if (!/^\d{6,20}$/.test(form.recomPhone)) {
    fieldErrors.recomPhone = copy.value.invalidPhone
  } else {
    fieldErrors.recomPhone = ''
  }
}

const validateUsernameAvailability = async () => {
  const name = form.name
  if (!name) {
    fieldErrors.userName = ''
    return
  }
  if (!nameValid.value) {
    fieldErrors.userName = copy.value.usernameInvalid
    return
  }
  fieldErrors.userName = ''
  try {
    const registered = assertSuccess(await checkUsernameAvailability(name))
    if (form.name !== name) return
    fieldErrors.userName = registered ? copy.value.userNameTaken : ''
  } catch (error) {
    if (form.name === name) EMessage.error({ content: getErrorMessage(error), duration: 3 })
  }
}

const handleSendCode = async () => {
  if (!canSendCode.value) {
    showWarning(copy.value.invalidPhone)
    return
  }
  sendingCode.value = true
  try {
    const encryptedPhone = EncryptUtil.rsaEncrypt(form.phone)
    kaptchasId.value = assertSuccess(await sendRegisterVerificationCode(encryptedPhone, form.countryCode))
    countdown.value = 60
    countdownTimer = window.setInterval(() => {
      countdown.value -= 1
      if (countdown.value <= 0) window.clearInterval(countdownTimer)
    }, 1000)
    EMessage.success({ content: copy.value.codeSent, duration: 2 })
  } catch (error) {
    EMessage.error({ content: getErrorMessage(error), duration: 3 })
  } finally {
    sendingCode.value = false
  }
}

const handleSubmit = async () => {
  const errorMessage = validateForm()
  if (errorMessage) {
    showWarning(errorMessage)
    return
  }
  submitting.value = true
  try {
    const encryptedEmail = EncryptUtil.rsaEncrypt(form.email)
    const encryptedPhone = EncryptUtil.rsaEncrypt(form.phone)
    const encryptedRecomPhone = EncryptUtil.rsaEncrypt(form.recomPhone)
    const encryptedReferrer = EncryptUtil.rsaEncrypt(form.referrer)
    const encryptedPassword = EncryptUtil.rsaEncrypt(form.password)
    const [emailAvailable, usernameRegistered] = await Promise.all([
      checkEmailAvailability(encryptedEmail).then(assertSuccess),
      checkUsernameAvailability(form.name).then(assertSuccess)
    ])
    if (usernameRegistered) throw new Error(copy.value.userNameTaken)
    if (!emailAvailable) throw new Error(copy.value.emailTaken)

    const result = await createUserAccount({
      adminUserCreateReqVO: {
        userName: form.name,
        name: form.name,
        password: encryptedPassword,
        email: encryptedEmail,
        phone: encryptedPhone,
        countryCode: `+${form.countryCode}`
      },
      referrerName: encryptedReferrer,
      referrerPhone: encryptedRecomPhone,
      tenantType: 'PHYSICAL',
      kaptchasId: kaptchasId.value,
      verificationCode: form.verificationCode
    })
    assertSuccess(result)
    EMessage.success({ content: copy.value.success, duration: 3 })
    emit('success')
  } catch (error) {
    EMessage.error({ content: getErrorMessage(error), duration: 3 })
  } finally {
    submitting.value = false
  }
}

const onNameBlur = () => {
  nameFocused.value = false
  validateUsernameAvailability()
}

const onPasswordBlur = () => {
  passwordFocused.value = false
  validatePassword()
}

watch(
  () => form.phone,
  () => {
    fieldErrors.phone = ''
    if (!kaptchasId.value) return
    kaptchasId.value = ''
    form.verificationCode = ''
    countdown.value = 0
    window.clearInterval(countdownTimer)
  }
)

watch(
  () => form.email,
  () => {
    fieldErrors.email = ''
  }
)

watch(
  () => form.name,
  () => {
    fieldErrors.userName = ''
  }
)

watch(
  () => [form.password, form.confirmPassword],
  () => {
    if (!confirmPasswordTouched.value) return
    fieldErrors.confirmPassword = form.confirmPassword && form.confirmPassword !== form.password ? copy.value.passwordMismatch : ''
  }
)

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
    // 静默失败，不阻塞注册流程
  }
}

onMounted(() => {
  fetchUsernameLengthLimit()
})

onBeforeUnmount(() => window.clearInterval(countdownTimer))
</script>

<style scoped lang="scss">
.register-form {
  width: 100%;
}

.register-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 8px;
}

.register-field {
  display: flex;
  min-width: 0;
  flex-direction: column;
}

.field-label {
  margin-bottom: 3px;
  color: #33465f;
  font-size: 12px;
  font-weight: 700;
}

.register-control,
.country-code {
  height: 36px;
  color: #102035;
  font: inherit;
  font-size: 13px;
  background: #f8fbff;
  border: 1px solid #dbe6f2;
  border-radius: 6px;
  outline: none;
  box-sizing: border-box;
  transition:
    border-color 0.2s ease,
    box-shadow 0.2s ease,
    background 0.2s ease;
}

.country-select-control {
  position: relative;
  display: block;
  flex: 0 0 86px;
  width: 86px;
  min-width: 86px;
}

.country-select-control::after {
  position: absolute;
  top: 50%;
  right: 13px;
  width: 6px;
  height: 6px;
  border-right: 1.5px solid #8da1ba;
  border-bottom: 1.5px solid #8da1ba;
  content: '';
  pointer-events: none;
  transform: translateY(-65%) rotate(45deg);
}

.country-select-control .country-code {
  appearance: none;
  -webkit-appearance: none;
  width: 100%;
  cursor: pointer;
  padding-right: 28px;
}

.register-control {
  width: 100%;
  padding: 0 14px;
}

.register-control:focus,
.country-code:focus {
  background: #ffffff;
  border-color: rgba(20, 119, 255, 0.68);
  box-shadow: 0 0 0 4px rgba(20, 119, 255, 0.1);
}

.register-control::placeholder {
  color: #9aabbf;
}

.register-control.is-error {
  border-color: #d93026;
  box-shadow: 0 0 0 3px rgba(217, 48, 38, 0.08);
}

.field-error {
  min-height: 12px;
  margin-top: 2px;
  color: #d93026;
  font-size: 10px;
  line-height: 12px;
}

.password-control,
.phone-control,
.code-control {
  position: relative;
  display: flex;
  min-width: 0;
}

.password-control .register-control {
  padding-right: 44px;
}

.password-field {
  position: relative;
}

.password-rules {
  position: absolute;
  top: 58px;
  left: 0;
  z-index: 12;
  display: flex;
  width: 100%;
  padding: 10px 12px;
  flex-direction: column;
  gap: 6px;
  color: #334155;
  font-size: 12px;
  line-height: 1.25;
  background: #ffffff;
  border: 1px solid #e3eaf2;
  border-radius: 6px;
  box-shadow: 0 14px 36px rgba(30, 69, 110, 0.18);
  box-sizing: border-box;
}

.password-rule {
  display: flex;
  align-items: center;
  gap: 9px;
}

.rule-icon {
  display: inline-flex;
  flex: 0 0 16px;
  width: 16px;
  height: 16px;
  align-items: center;
  justify-content: center;
  color: #ffffff;
  font-size: 12px;
  font-weight: 800;
  line-height: 1;
  background: #ef4444;
  border-radius: 50%;
}

.password-rule.is-passed .rule-icon {
  background: #16a34a;
}

.text-validation-field {
  position: relative;
}

.text-rules {
  position: absolute;
  top: 58px;
  left: 0;
  z-index: 13;
  display: flex;
  width: 100%;
  padding: 10px 12px;
  flex-direction: column;
  gap: 6px;
  color: #334155;
  font-size: 12px;
  line-height: 1.35;
  background: #ffffff;
  border: 1px solid #e3eaf2;
  border-radius: 6px;
  box-shadow: 0 14px 36px rgba(30, 69, 110, 0.18);
  box-sizing: border-box;
}

.text-rule {
  display: flex;
  align-items: flex-start;
  gap: 9px;
}

.text-rule .rule-icon {
  margin-top: 1px;
}

.text-rule.is-passed .rule-icon {
  background: #16a34a;
}

.rules-fade-enter-active,
.rules-fade-leave-active {
  transition:
    opacity 0.16s ease,
    transform 0.16s ease;
}

.rules-fade-enter-from,
.rules-fade-leave-to {
  opacity: 0;
  transform: translateX(6px);
}

.password-toggle {
  position: absolute;
  top: 50%;
  right: 10px;
  color: #8da1ba;
  font-size: 16px;
  cursor: pointer;
  transform: translateY(-50%);
}

.country-code {
  padding: 0 12px;
  padding-right: 28px;
  border-radius: 6px;
}

.phone-input {
  margin-left: 2px;
  min-width: 0;
  border-radius: 6px;
}

.code-control {
  gap: 10px;
}

.code-button {
  flex: 0 0 100px;
  height: 36px;
  color: #1477ff;
  font-size: 12px;
  font-weight: 700;
  background: #eef6ff;
  border: 1px solid #cfe0f4;
  border-radius: 6px;
  cursor: pointer;
}

.code-button:disabled {
  color: #8da1ba;
  background: #edf1f5;
  border-color: #e1e7ee;
  cursor: not-allowed;
}

.register-actions {
  display: flex;
  align-items: center;
}

.register-submit {
  width: 100%;
  height: 38px;
  color: #ffffff;
  font-size: 13px;
  font-weight: 700;
  background: linear-gradient(135deg, #1477ff 0%, #075bd8 100%);
  border: 0;
  border-radius: 6px;
  box-shadow: 0 14px 30px rgba(20, 119, 255, 0.24);
  cursor: pointer;
}

.register-submit:disabled {
  opacity: 0.5;
  box-shadow: none;
  cursor: not-allowed;
}

.agreement-copy {
  margin: 24px 0 0;
  color: #718197;
  font-size: 12px;
  text-align: center;
}

.agreement-copy button,
.back-login {
  padding: 0;
  color: #1477ff;
  font: inherit;
  background: transparent;
  border: 0;
  cursor: pointer;
}

.back-login {
  display: block;
  margin: 4px 0 0 auto;
  color: #52647a;
  font-size: 13px;
}

.back-login span {
  color: #1477ff;
  font-weight: 700;
}

@media (max-width: 720px) {
  .rules-fade-enter-from,
  .rules-fade-leave-to {
    transform: translateY(-6px);
  }
}
</style>
