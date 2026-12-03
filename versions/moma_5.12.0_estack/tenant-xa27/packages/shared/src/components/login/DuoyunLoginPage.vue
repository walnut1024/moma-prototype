<template>
  <div
    class="login-container"
    :class="{ 'has-bg-image': !!backgroundImage }"
    :style="containerStyle"
  >
    <header class="login-nav">
      <a
        class="brand"
        :aria-label="t.title"
      >
        <span
          class="brand-mark"
          aria-hidden="true"
        >
          {{ brandInitial }}
        </span>
        <span class="brand-copy">
          <span class="brand-name">{{ t.title }}</span>
          <span class="brand-en">{{ t.enTitle }}</span>
        </span>
      </a>

      <button
        v-if="showLangToggle"
        class="lang-btn"
        type="button"
        @click="toggleLocale"
      >
        {{ langTooltip }}
      </button>
    </header>

    <div
      class="aurora-field"
      aria-hidden="true"
    >
      <span class="light-beam beam-one"></span>
      <span class="light-beam beam-two"></span>
      <span class="light-grid"></span>
    </div>

    <main class="login-shell">
      <section
        class="login-identity"
        :aria-label="t.title"
      >
        <template v-if="showIdentityTitle">
          <h1
            class="identity-title"
            :class="{ 'is-en': locale === 'en' }"
          >
            {{ t.title }}
          </h1>
          <p class="identity-subtitle">{{ t.enTitle }}</p>
        </template>
      </section>

      <section
        class="login-card"
        :aria-label="t.formTitle"
      >
        <div class="login-header">
          <span class="login-kicker">{{ t.enTitle }}</span>
          <h2 class="login-title">{{ t.formTitle }}</h2>
          <p class="login-desc">{{ t.desc }}</p>
        </div>

        <form
          @submit.prevent="handleSubmit"
          class="login-form"
        >
          <!-- 不用 mode="out-in"：内嵌/后台场景 transitionend 可能不触发导致视图交换卡死（实测复现），
               并行过渡（沿 estack admin 登录页）无此风险 -->
          <transition name="form-fade">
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
                    v-model.trim="formData.username"
                    type="text"
                    class="form-input"
                    :placeholder="t.usernamePlaceholder"
                    required
                  />
                </div>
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
                      v-model.trim="formData.password"
                      :type="showPassword ? 'text' : 'password'"
                      class="form-input password-input"
                      :placeholder="t.passwordPlaceholder"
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
              </div>

              <button
                type="submit"
                class="submit-btn"
                :disabled="loading || captchaLoading"
              >
                {{ loading ? t.logging : t.submit }}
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
        </form>
      </section>
    </main>
  </div>
</template>

<script setup>
/**
 * 【底座登录·多云产品内登录页（admin/tenant 共用，方案A 整页收敛）】
 * 登录链路走底座契约：getPlatform().authApi（duoyun evelynn）+ getPlatform().session（写 pubdutToken）。
 * 包间差异经 props 注入（薄壳组装）：
 * - brandTitle/brandEn       品牌（admin BRANDING 大写键 / tenant branding 小写键，兜底 VITE_APP_TITLE）
 * - textsByLocale            zh/en 表单文案（admin 内联 LOCALES / tenant 复用 landing/locales 的 login 段）
 * - notify                   消息提示函数组 {success,warning,error}（壳层传 haloe EMessage，shared 不依赖 haloe）
 * - backgroundImage          背景图（tenant 传 login-bgc.svg 构建产物 URL；admin 不传走纯 CSS 极光）
 * - showLangToggle           语言切换按钮显隐（沿各自 estack 登录页现状）
 * - showIdentityTitle        左侧大标题显隐（admin estack 页有 / tenant 无）
 * - defaultRedirectPath      登录后默认跳转路径（拼在 BASE_URL 后，无合法 redirect 时使用）
 * 交互统一为 tenant 流：点登录 → 弹滑块 → 校验通过自动登录。
 */
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { getPlatform } from '../../platform/index.js'
import EncryptUtil from '../../utils/encryptUtil.js'
import SlideBlockVerify from './SlideBlockVerify.vue'

const props = defineProps({
  brandTitle: { type: String, required: true },
  brandEn: { type: String, default: '' },
  textsByLocale: { type: Object, required: true },
  notify: { type: Object, required: true },
  backgroundImage: { type: String, default: '' },
  showLangToggle: { type: Boolean, default: false },
  showIdentityTitle: { type: Boolean, default: false },
  defaultRedirectPath: { type: String, default: '' }
})

const route = useRoute()
const BASE = import.meta.env.BASE_URL

// 底座契约出口：登录/滑块走 duoyun evelynn（shared platform/duoyun/authApi），token 写 pubdutToken cookie
const authApi = getPlatform().authApi
const session = getPlatform().session

const locale = ref(localStorage.getItem('login-locale') || 'zh')
const brandTitle = props.brandTitle
const brandEn = props.brandEn || props.brandTitle
const brandInitial = brandTitle.charAt(0)

const t = computed(() => ({
  ...(props.textsByLocale[locale.value] || props.textsByLocale.zh),
  title: brandTitle,
  enTitle: brandEn
}))
const langTooltip = computed(() => (locale.value === 'zh' ? 'EN' : '中文'))

const toggleLocale = () => {
  const next = locale.value === 'zh' ? 'en' : 'zh'
  locale.value = next
  localStorage.setItem('login-locale', next)
}

const containerStyle = computed(() =>
  props.backgroundImage ? { background: `url(${props.backgroundImage}) no-repeat center center / cover` } : {}
)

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

onMounted(() => {
  document.documentElement.classList.add('login-page-active')
  document.body.classList.add('login-page-active')
})

onBeforeUnmount(() => {
  document.documentElement.classList.remove('login-page-active')
  document.body.classList.remove('login-page-active')
})

// 用户名/密码改动后重置验证状态
watch(
  () => [formData.username, formData.password],
  () => {
    if (!verificationPassed.value) return
    verificationPassed.value = false
    verifiedCaptcha.value = { capcode: '', xpos: null }
  }
)

const getErrorData = (error) => error?.response?.data || error || {}

const showError = (error) => {
  const errorData = getErrorData(error)
  const errorMsg = errorData.errorMessage || errorData.message || errorData.error_description || errorData.error || t.value.error
  props.notify.error({ content: errorMsg, duration: 3 })
}

const loadSliderCaptcha = async () => {
  captchaLoading.value = true
  isVerify.value = true
  verificationPassed.value = false
  verifiedCaptcha.value = { capcode: '', xpos: null }
  try {
    const result = await authApi.getSliderCaptcha()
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

// 解析 redirect 参数为跳转地址：完整 URL 仅同域生效；路径仅认本应用内路由
// （守卫带回的 /ecsc/web/ecsc/* 平台门户地址、base 外路径一律回落默认页，防登录后落入坏路由/开放重定向）
const resolveRedirectTarget = () => {
  let redirect = route.query.redirect || ''
  if (Array.isArray(redirect)) redirect = redirect[0] || ''
  redirect = String(redirect)
  try {
    redirect = decodeURIComponent(redirect)
  } catch (e) { /* 编码异常按原值处理 */ }
  if (/^https?:\/\//i.test(redirect)) {
    try {
      if (new URL(redirect).origin === window.location.origin) return redirect
    } catch (e) { /* 非法 URL 走默认 */ }
    return null
  }
  if (redirect.startsWith('/') && !redirect.startsWith('//') && !redirect.startsWith('/ecsc/web/ecsc/')) {
    return `${BASE}${redirect.replace(/^\//, '')}`
  }
  return null
}

const proceedLoginRedirect = () => {
  props.notify.success({ content: t.value.success, duration: 2 })
  const fallback = `${BASE}${props.defaultRedirectPath.replace(/^\//, '')}`
  const target = resolveRedirectTarget() || fallback
  setTimeout(() => {
    // 全页面刷新跳转，让控制台走完整初始化链路（加载配置、用户信息等）
    window.location.href = target
  }, 500)
}

const loginSuccess = (entity) => {
  const accessToken = entity?.access_token
  if (!accessToken) {
    throw new Error(t.value.error)
  }
  // 多云底座写 pubdutToken（业务请求 Bearer 来源），estack 底座写 accessToken 双 cookie
  session.setCmecToken(accessToken, entity.expires_in)
  proceedLoginRedirect()
}

const performLogin = async () => {
  loading.value = true
  try {
    // 账号密码 RSA 加密传输（ECSC 统一登录页同款载荷，无 isUkeyLogin）
    const result = await authApi.login({
      username: EncryptUtil.rsaEncrypt(formData.username),
      password: EncryptUtil.rsaEncrypt(formData.password),
      capcode: verifiedCaptcha.value.capcode,
      xpos: verifiedCaptcha.value.xpos
    })

    if (!result?.success) {
      throw result || new Error(t.value.error)
    }

    loginSuccess(result.entity)
  } catch (error) {
    showError(error)
    // 登录失败（如用户名密码错误），回到凭证输入界面，不自动弹验证
    verificationPassed.value = false
    verifiedCaptcha.value = { capcode: '', xpos: null }
    isVerify.value = false
  } finally {
    loading.value = false
  }
}

const handleSubmit = async () => {
  if (!formData.username || !formData.password) {
    props.notify.warning({ content: t.value.warn, duration: 3 })
    return
  }
  loadSliderCaptcha()
}

const onVerifySlider = async ({ capcode, xpos }) => {
  try {
    const result = await authApi.verifySliderCaptcha({ capcode, xpos })
    const passed = result?.success === true && result?.entity !== false
    if (!passed) {
      throw result || new Error(t.value.sliderFailed)
    }
    verifiedCaptcha.value = { capcode, xpos }
    verificationPassed.value = true
    slideblock.value?.markSuccess()
    // 滑块通过后自动登录（沿 tenant estack 登录页交互）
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
  background: #fbfdff;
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

/* tenant 形态：背景图铺满时导航透明（沿 tenant estack 登录页视觉） */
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
  background: rgba(251, 253, 255, 0.78);
  border-bottom: 1px solid rgba(210, 223, 238, 0.56);
  backdrop-filter: blur(16px);
}

.has-bg-image .login-nav {
  background: transparent;
}

.brand {
  display: inline-flex;
  align-items: center;
  gap: 14px;
  color: inherit;
  text-decoration: none;
}

/* 品牌角标用产品名首字占位（多云登录页仅 dev 联调使用，不引平台图标资源） */
.brand-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  color: #ffffff;
  font-size: 20px;
  font-weight: 800;
  background: linear-gradient(135deg, #1477ff 0%, #075bd8 100%);
  border-radius: 8px;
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
    background: radial-gradient(ellipse at center, rgba(255, 255, 255, 0.18) 0%, #fbfdff 72%);
  }
}

.has-bg-image .aurora-field::after {
  background: none;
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
  font-size: clamp(14px, 1.7vw, 20px);
  font-weight: 700;
  color: #1477ff;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.login-card {
  width: 100%;
  min-width: 0;
  padding: 34px;
  background: rgba(255, 255, 255, 0.9);
  border: 1px solid #e3ebf5;
  border-radius: 8px;
  box-shadow: 0 24px 64px rgba(30, 69, 110, 0.13);
  backdrop-filter: blur(18px);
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
  font-size: 30px;
  font-weight: 800;
  line-height: 1.2;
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
