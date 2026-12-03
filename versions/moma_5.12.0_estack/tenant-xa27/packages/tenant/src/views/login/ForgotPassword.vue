<template>
  <div class="view active">
    <a
      class="back-login"
      @click="$emit('back')"
      >&larr; {{ t.backToLogin }}</a
    >

    <div class="forgot-header">
      <div class="login-kicker">PASSWORD RECOVERY</div>
      <h2 class="forgot-title">{{ t.title }}</h2>
      <p class="forgot-desc">{{ t.description }}</p>
    </div>

    <div class="step-bar">
      <div :class="['step-item', { active: step === 1, done: step > 1 }]">
        <span class="dot">{{ step > 1 ? '✓' : '1' }}</span> {{ t.verifyIdentity }}
      </div>
      <div class="step-line"></div>
      <div :class="['step-item', { active: step === 2, done: step > 2 }]">
        <span class="dot">{{ step > 2 ? '✓' : '2' }}</span> {{ t.setNewPassword }}
      </div>
      <div class="step-line"></div>
      <div :class="['step-item', { active: step === 3, done: step > 3 }]"><span class="dot">3</span> {{ t.complete }}</div>
    </div>

    <!-- Step 1: Verify Identity -->
    <div
      v-if="step === 1"
      class="forgot-form"
    >
      <div class="form-group">
        <label class="field-label">{{ t.account }}</label>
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
            v-model.trim="account"
            type="text"
            class="form-input"
            maxlength="11"
            inputmode="numeric"
            @input="account = account.replace(/\D/g, '')"
            :placeholder="t.phonePlaceholder"
          />
        </div>
        <p
          v-if="accountError"
          class="field-error"
        >
          {{ accountError }}
        </p>
      </div>

      <div class="form-group">
        <label class="field-label">{{ t.verificationCode }}</label>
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
              v-model.trim="code"
              type="text"
              class="form-input"
              :placeholder="t.codePlaceholder"
              maxlength="6"
              inputmode="numeric"
              @input="code = code.replace(/\D/g, '')"
              style="padding-right: 12px"
            />
          </div>
          <button
            type="button"
            class="verification-button"
            :disabled="codeCountdown > 0 || codeLoading"
            @click="handleSendCode"
            style="width: 140px; flex-shrink: 0"
          >
            {{ codeLoading ? '...' : codeCountdown > 0 ? t.codeRetry.replace('{n}', codeCountdown) : t.getCode }}
          </button>
        </div>
        <p
          v-if="codeError"
          class="field-error"
        >
          {{ codeError }}
        </p>
      </div>

      <button
        type="button"
        class="submit-btn"
        :disabled="submitLoading"
        @click="handleStep1Next"
      >
        {{ submitLoading ? t.processing : t.nextStep }}
      </button>
    </div>

    <!-- Step 2: Set New Password -->
    <div
      v-if="step === 2"
      class="forgot-form"
    >
      <div class="form-group">
        <label class="field-label">{{ t.newPassword }}</label>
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
              v-model="newPwd"
              :type="showNewPwd ? 'text' : 'password'"
              class="form-input password-input"
              :placeholder="t.newPasswordPlaceholder"
            />
            <e-icon
              class="password-toggle-icon"
              :type="showNewPwd ? 'display' : 'hide'"
              @click="showNewPwd = !showNewPwd"
            />
          </div>
        </div>
        <p
          v-if="newPwdError"
          class="field-error"
        >
          {{ newPwdError }}
        </p>
      </div>

      <div class="form-group">
        <label class="field-label">{{ t.confirmPassword }}</label>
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
              v-model="newPwd2"
              :type="showNewPwd2 ? 'text' : 'password'"
              class="form-input password-input"
              :placeholder="t.confirmPasswordPlaceholder"
            />
            <e-icon
              class="password-toggle-icon"
              :type="showNewPwd2 ? 'display' : 'hide'"
              @click="showNewPwd2 = !showNewPwd2"
            />
          </div>
        </div>
        <p
          v-if="newPwd2Error"
          class="field-error"
        >
          {{ newPwd2Error }}
        </p>
      </div>

      <p
        v-if="step2Error"
        class="field-error"
        style="margin-bottom: 12px"
      >
        {{ step2Error }}
      </p>

      <button
        type="button"
        class="submit-btn"
        :disabled="submitLoading"
        @click="handleStep2Reset"
      >
        {{ submitLoading ? t.resetting : t.confirmReset }}
      </button>
    </div>

    <!-- Step 3: Complete -->
    <div
      v-if="step === 3"
      class="forgot-success"
    >
      <div class="success-icon">
        <svg
          viewBox="0 0 80 80"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <circle
            cx="40"
            cy="40"
            r="40"
            fill="#16a34a"
          />
          <path
            d="M24 40l10 10 22-22"
            stroke="#fff"
            stroke-width="5"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
      </div>
      <h3 class="success-title">{{ t.successTitle }}</h3>
      <p class="success-desc">{{ t.successDesc }}</p>
      <button
        type="button"
        class="submit-btn"
        @click="$emit('back')"
      >
        {{ t.backToLogin }}
      </button>
    </div>
  </div>
</template>

<script setup>
import { ref, onBeforeUnmount, computed } from 'vue'
import LOCALES from '@/views/landing/locales'
import { EMessage } from '@cmss-bfs/haloe'
import { sendVerificationCode, verifyCode, resetPassword, getUsernameByEmailOrPhone } from '@/api/login'
import EncryptUtil from '@/utils/encryptUtil'

const emit = defineEmits(['back'])
const props = defineProps({
  locale: { type: String, default: 'zh' }
})
const t = computed(() => LOCALES.login[props.locale].forgotPassword)

const step = ref(1)
const account = ref('')
const code = ref('')
const newPwd = ref('')
const newPwd2 = ref('')
const codeCountdown = ref(0)
const codeRecordId = ref('')
const codeLoading = ref(false)
const submitLoading = ref(false)
const step1Error = ref('')
const accountError = ref('')
const codeError = ref('')
const step2Error = ref('')
const newPwdError = ref('')
const newPwd2Error = ref('')
const showNewPwd = ref(false)
const showNewPwd2 = ref(false)
const userName = ref('')

let codeTimer = null

const getErrorMsg = (error) => {
  const data = error?.response?.data || error || {}
  return data.errorMessage || data.message || data.error_description || data.error || t.value.requestFailed
}

const validateAccount = () => {
  accountError.value = ''
  if (!account.value) {
    accountError.value = t.value.accountRequired
    return false
  }
  if (!/^\d{11}$/.test(account.value)) {
    accountError.value = t.value.phoneInvalid
    return false
  }
  return true
}

const validatePassword = () => {
  let valid = true
  newPwdError.value = ''
  newPwd2Error.value = ''
  step2Error.value = ''
  const pwd = newPwd.value
  const name = userName.value.toLowerCase()

  if (!pwd) {
    newPwdError.value = t.value.passwordRequired
    valid = false
  } else if (pwd.length < 8 || pwd.length > 32) {
    newPwdError.value = t.value.passwordLength
    valid = false
  } else if (!/[a-z]/.test(pwd)) {
    newPwdError.value = t.value.passwordLowercase
    valid = false
  } else if (!/[A-Z]/.test(pwd)) {
    newPwdError.value = t.value.passwordUppercase
    valid = false
  } else if (!/\d/.test(pwd)) {
    newPwdError.value = t.value.passwordNumber
    valid = false
  } else if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(pwd)) {
    newPwdError.value = t.value.passwordSpecial
    valid = false
  } else if (name && pwd.toLowerCase().includes(name)) {
    newPwdError.value = t.value.passwordExcludesUsername
    valid = false
  }

  if (!newPwd2.value) {
    newPwd2Error.value = t.value.confirmRequired
    valid = false
  } else if (pwd !== newPwd2.value) {
    newPwd2Error.value = t.value.passwordMismatch
    valid = false
  }

  return valid
}

const handleSendCode = async () => {
  codeError.value = ''
  if (!validateAccount()) return
  codeLoading.value = true
  try {
    const result = await sendVerificationCode(EncryptUtil.rsaEncrypt(account.value), 'FORGET_PASSWORD', '')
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
      throw new Error(t.value.codeSendFailed)
    }
  } catch (error) {
    EMessage.error({ content: getErrorMsg(error), duration: 3 })
    codeLoading.value = false
  } finally {
    codeLoading.value = false
  }
}

const handleStep1Next = async () => {
  codeError.value = ''
  if (!validateAccount()) return
  if (!code.value) {
    codeError.value = t.value.codeRequired
    return
  }
  if (!codeRecordId.value) {
    codeError.value = t.value.getCodeFirst
    return
  }
  submitLoading.value = true
  try {
    const verifyResult = await verifyCode(codeRecordId.value, code.value)
    if (!verifyResult?.success) {
      throw new Error(verifyResult?.message || t.value.verifyFailed)
    }
    const encryptedAccount = EncryptUtil.rsaEncrypt(account.value)
    const userResult = await getUsernameByEmailOrPhone(encryptedAccount, '86')
    if (userResult?.success && userResult?.entity?.length > 0) {
      userName.value = userResult.entity[0].originalUserName || ''
    }
    step.value = 2
  } catch (error) {
    EMessage.error({ content: getErrorMsg(error), duration: 3 })
  } finally {
    submitLoading.value = false
  }
}

const handleStep2Reset = async () => {
  if (!validatePassword()) return
  submitLoading.value = true
  try {
    const result = await resetPassword({
      emailOrPhone: EncryptUtil.rsaEncrypt(account.value),
      countryCode: '+86',
      newPassword: EncryptUtil.rsaEncrypt(newPwd.value),
      password: EncryptUtil.rsaEncrypt(newPwd2.value),
      name: userName.value || undefined
    })
    if (result?.success) {
      step.value = 3
    } else {
      throw result || new Error(t.value.resetFailed)
    }
  } catch (error) {
    step2Error.value = getErrorMsg(error)
  } finally {
    submitLoading.value = false
  }
}

onBeforeUnmount(() => {
  if (codeTimer) {
    clearInterval(codeTimer)
    codeTimer = null
  }
})
</script>

<style scoped lang="scss">
.view {
  width: 100%;
}

.back-login {
  display: block;
  margin-bottom: 20px;
  color: #52647a;
  font-size: 14px;
  text-decoration: none;
  cursor: pointer;

  &:hover {
    color: #1477ff;
  }
}

.forgot-header {
  margin-bottom: 24px;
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
.forgot-title {
  margin: 0;
  color: #102035;
  font-size: 22px;
  font-weight: 800;
  line-height: 1;
}

.forgot-desc {
  margin: 10px 0 0;
  color: #718197;
  font-size: 14px;
}

.step-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 22px;
}

.step-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: #718197;
  white-space: nowrap;

  .dot {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: #e8eef7;
    color: #718197;
    font-size: 11px;
    font-weight: 700;
  }

  &.active {
    color: #1477ff;
    font-weight: 600;

    .dot {
      background: #1477ff;
      color: #fff;
    }
  }

  &.done {
    color: #18b89f;

    .dot {
      background: #18b89f;
      color: #fff;
    }
  }
}

.step-line {
  flex: 1;
  height: 1px;
  background: #e3ebf5;
  min-width: 20px;
}

.forgot-form {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.login-tabs {
  display: flex;
  gap: 0;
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

.password-input {
  padding-right: 52px;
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

.verification-button {
  height: 52px;
  width: 140px;
  color: #1477ff;
  background: #f3f8ff;
  border: 1px solid #cfe0f4;
  border-radius: 6px;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  transition:
    border-color 0.2s ease,
    background 0.2s ease;
  flex-shrink: 0;

  &:not(:disabled):hover {
    border-color: rgba(20, 119, 255, 0.52);
    background: #eef6ff;
  }

  &:disabled {
    opacity: 0.52;
    cursor: not-allowed;
  }
}

.submit-btn {
  width: 100%;
  height: 54px;
  margin-top: 4px;
  color: #ffffff;
  background: linear-gradient(135deg, #1477ff 0%, #075bd8 100%);
  border: 0;
  border-radius: 6px;
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
  box-shadow: 0 18px 40px rgba(20, 119, 255, 0.28);
  transition:
    transform 0.2s ease,
    box-shadow 0.2s ease;

  &:not(:disabled):hover {
    transform: translateY(-2px);
    box-shadow: 0 24px 48px rgba(20, 119, 255, 0.34);
  }

  &:active {
    transform: scale(0.98);
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
    transform: none;
    box-shadow: none;
  }
}

.field-error {
  margin: 6px 0 0;
  color: #e74c3c;
  font-size: 12px;
  line-height: 1.4;
}

.forgot-success {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}

.success-icon {
  width: 80px;
  height: 80px;
  margin-bottom: 24px;

  svg {
    width: 100%;
    height: 100%;
  }
}

.success-title {
  margin: 0;
  color: #102035;
  font-size: 20px;
  font-weight: 700;
}

.success-desc {
  margin: 10px 0 28px;
  color: #718197;
  font-size: 14px;
}
</style>
