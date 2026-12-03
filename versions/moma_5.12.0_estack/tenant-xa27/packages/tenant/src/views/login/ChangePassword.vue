<template>
  <div class="view active">
    <a
      class="back-login"
      @click="$emit('back')"
      >← {{ t.backToLogin }}</a
    >

    <div class="forgot-header">
      <div class="login-kicker">CHANGE PASSWORD</div>
      <h2 class="forgot-title">{{ t.title }}</h2>
      <p class="forgot-desc">{{ t.description }}</p>
    </div>

    <div
      v-if="!showResult"
      class="forgot-form"
    >
      <div class="form-group">
        <label class="field-label">{{ t.userName }}</label>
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
            v-model.trim="form.userName"
            type="text"
            class="form-input"
            :placeholder="t.userNamePlaceholder"
          />
        </div>
        <p
          v-if="errors.userName"
          class="field-error"
        >
          {{ errors.userName }}
        </p>
      </div>

      <div class="form-group">
        <label class="field-label">{{ t.oldPassword }}</label>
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
              v-model="form.oldPassword"
              :type="showOldPwd ? 'text' : 'password'"
              class="form-input password-input"
              :placeholder="t.oldPasswordPlaceholder"
            />
            <e-icon
              class="password-toggle-icon"
              :type="showOldPwd ? 'display' : 'hide'"
              @click="showOldPwd = !showOldPwd"
            />
          </div>
        </div>
        <p
          v-if="errors.oldPassword"
          class="field-error"
        >
          {{ errors.oldPassword }}
        </p>
      </div>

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
              v-model="form.newPassword"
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
          v-if="errors.newPassword"
          class="field-error"
        >
          {{ errors.newPassword }}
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
              v-model="form.confirmPassword"
              :type="showConfirmPwd ? 'text' : 'password'"
              class="form-input password-input"
              :placeholder="t.confirmPasswordPlaceholder"
            />
            <e-icon
              class="password-toggle-icon"
              :type="showConfirmPwd ? 'display' : 'hide'"
              @click="showConfirmPwd = !showConfirmPwd"
            />
          </div>
        </div>
        <p
          v-if="errors.confirmPassword"
          class="field-error"
        >
          {{ errors.confirmPassword }}
        </p>
      </div>

      <p
        v-if="formError"
        class="field-error"
      >
        {{ formError }}
      </p>

      <button
        type="button"
        class="submit-btn"
        :disabled="submitting"
        @click="handleSubmit"
      >
        {{ submitting ? t.submitting : t.submit }}
      </button>
    </div>

    <div
      v-else
      class="success-view"
    >
      <div class="success-icon">✓</div>
      <div class="success-title">{{ t.successTitle }}</div>
      <div class="success-desc">{{ t.successDesc }}</div>
      <button
        class="submit-btn"
        @click="$emit('back')"
      >
        {{ t.backToLogin }}
      </button>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed } from 'vue'
import { EMessage } from '@cmss-bfs/haloe'
import LOCALES from '@/views/landing/locales'
import EncryptUtil from '@/utils/encryptUtil'
import axios from 'axios'

const emit = defineEmits(['back'])
const props = defineProps({
  locale: { type: String, default: 'zh' }
})

const t = computed(() => LOCALES.login[props.locale].changePassword)

const form = reactive({
  userName: '',
  oldPassword: '',
  newPassword: '',
  confirmPassword: ''
})
const errors = reactive({
  userName: '',
  oldPassword: '',
  newPassword: '',
  confirmPassword: ''
})
const formError = ref('')
const showOldPwd = ref(false)
const showNewPwd = ref(false)
const showConfirmPwd = ref(false)
const submitting = ref(false)
const showResult = ref(false)

const validateForm = () => {
  let valid = true
  errors.userName = errors.oldPassword = errors.newPassword = errors.confirmPassword = ''
  formError.value = ''

  if (!form.userName) {
    errors.userName = t.value.userNameRequired
    valid = false
  }
  if (!form.oldPassword) {
    errors.oldPassword = t.value.oldPasswordRequired
    valid = false
  }
  const pwd = form.newPassword
  const name = form.userName.toLowerCase()
  if (!pwd) {
    errors.newPassword = t.value.passwordRequired
    valid = false
  } else if (pwd.length < 8 || pwd.length > 32) {
    errors.newPassword = t.value.passwordLength
    valid = false
  } else if (!/[a-z]/.test(pwd)) {
    errors.newPassword = t.value.passwordLowercase
    valid = false
  } else if (!/[A-Z]/.test(pwd)) {
    errors.newPassword = t.value.passwordUppercase
    valid = false
  } else if (!/\d/.test(pwd)) {
    errors.newPassword = t.value.passwordNumber
    valid = false
  } else if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(pwd)) {
    errors.newPassword = t.value.passwordSpecial
    valid = false
  } else if (name && pwd.toLowerCase().includes(name)) {
    errors.newPassword = t.value.passwordExcludesUsername
    valid = false
  }

  if (!form.confirmPassword) {
    errors.confirmPassword = t.value.confirmRequired
    valid = false
  } else if (pwd !== form.confirmPassword) {
    errors.confirmPassword = t.value.passwordMismatch
    valid = false
  }

  return valid
}

const handleSubmit = async () => {
  if (!validateForm()) return
  submitting.value = true
  try {
    // draco 属平台命名空间（/estack/api/estack/**，不带产品段），与 shared platform/estack/authApi 同基底
    const baseURL = `${import.meta.env.VITE_API_GATEWAY || '/estack/api'}/estack/draco`
    const response = await axios.put(
      `${baseURL}/v1/users/password`,
      {
        value: EncryptUtil.rsaEncrypt(form.userName),
        oldPassword: EncryptUtil.rsaEncrypt(form.oldPassword),
        newPassword: EncryptUtil.rsaEncrypt(form.newPassword),
        password: EncryptUtil.rsaEncrypt(form.confirmPassword)
      },
      {
        withCredentials: true,
        headers: {
          SID: 'bf5eadddf8eb496bb7788474f8322c6e',
          Authorization: 'Basic Q0xJRU5UOlNFQ1JFVA==',
          'Estack-Language': props.locale === 'en' ? 'en-US' : 'zh-CN'
        }
      }
    )
    const result = response.data
    if (result?.success) {
      showResult.value = true
    } else {
      throw new Error(result?.errorMessage || result?.message || t.value.requestFailed)
    }
  } catch (error) {
    const errorData = error?.response?.data || error || {}
    const errorMsg = errorData.errorMessage || errorData.message || t.value.requestFailed
    EMessage.error({ content: errorMsg, duration: 3 })
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped lang="scss">
.view {
  &.active {
    display: block;
  }
}

.back-login {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 18px;
  font-size: 13px;
  color: #718197;
  cursor: pointer;
  transition: color 0.2s;

  &:hover {
    color: #1477ff;
  }
}

.forgot-header {
  margin-bottom: 28px;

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
    font-size: 26px;
    font-weight: 800;
    line-height: 1;
  }

  .forgot-desc {
    margin: 10px 0 0;
    color: #718197;
    font-size: 14px;
  }
}

.forgot-form {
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
    border-color 0.2s,
    box-shadow 0.2s,
    background 0.2s;
  box-sizing: border-box;

  &::placeholder {
    color: #9aabbf;
  }

  &:focus {
    background: #fff;
    border-color: rgba(20, 119, 255, 0.68);
    box-shadow: 0 0 0 4px rgba(20, 119, 255, 0.1);
  }
}

.password-input-wrapper {
  position: relative;
  width: 100%;
}

.password-input {
  padding-right: 48px;
}

.password-toggle-icon {
  position: absolute;
  right: 16px;
  top: 50%;
  z-index: 1;
  color: #8da1ba;
  font-size: 18px;
  cursor: pointer;
  transform: translateY(-50%);

  &:hover {
    color: #1477ff;
  }
}

.field-error {
  margin: 6px 0 0;
  color: #e63a2e;
  font-size: 12px;
  line-height: 1.4;
}

.submit-btn {
  width: 100%;
  height: 54px;
  margin-top: 4px;
  color: #fff;
  background: linear-gradient(135deg, #1477ff 0%, #075bd8 100%);
  border: 0;
  border-radius: 6px;
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
  box-shadow: 0 18px 40px rgba(20, 119, 255, 0.28);
  transition:
    transform 0.2s,
    box-shadow 0.2s;

  &:not(:disabled):hover {
    transform: translateY(-2px);
    box-shadow: 0 24px 48px rgba(20, 119, 255, 0.34);
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
    transform: none;
    box-shadow: none;
  }
}

.success-view {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 18px 0 6px;
  text-align: center;

  .success-icon {
    width: 64px;
    height: 64px;
    border-radius: 50%;
    background: linear-gradient(135deg, #2dd4a7, #18b89f);
    color: #fff;
    font-size: 32px;
    display: flex;
    align-items: center;
    justify-content: center;
    margin-bottom: 18px;
    box-shadow: 0 12px 28px rgba(24, 184, 159, 0.25);
  }

  .success-title {
    font-size: 18px;
    font-weight: 700;
    color: #102035;
    margin-bottom: 8px;
  }

  .success-desc {
    font-size: 13px;
    color: #718197;
    line-height: 1.8;
    margin-bottom: 8px;
  }
}
</style>
