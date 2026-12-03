<template>
  <duoyun-login-page
    :brand-title="brandTitle"
    :brand-en="brandEn"
    :texts-by-locale="TEXTS"
    :notify="NOTIFY"
    :background-image="loginBgc"
    default-redirect-path="console/explore/modelSquare/modelSquareList"
  />
</template>

<script setup>
// 多云产品内登录页薄壳：整页实现收敛于 @moma/shared components/login（单一维护源，方案A）
// 包间差异经 props 注入——品牌取 config.branding（小写键，tenant 约定），文案复用
// landing/locales 的 login 段（title/enTitle 由组件用品牌覆盖），背景图沿 tenant estack 登录页，
// 语言切换按钮与大标题沿 tenant estack 页现状（均不展示）
import { EMessage } from '@cmss-bfs/haloe'
import { useAppConfig } from '@/utils/appConfig'
import LOCALES from '@/views/landing/locales'
import loginBgc from '@/assets/img/login/login-bgc.svg'
import DuoyunLoginPage from '@moma/shared/src/components/login/DuoyunLoginPage.vue'
import { MOMA_PRODUCT_NAME } from '@moma/shared'

const branding = useAppConfig()?.branding || {}
const brandTitle = branding.productName || import.meta.env.VITE_APP_TITLE || MOMA_PRODUCT_NAME
const brandEn = branding.productNameEn || brandTitle

// LOCALES.login 已含组件契约所需键；desc 为固定双语串（沿 tenant estack 页）
const TEXTS = {
  zh: { ...LOCALES.login.zh, desc: '请完成账号认证后进入管理控制台' },
  en: { ...LOCALES.login.en, desc: 'Verify your account to enter the console' }
}

// 消息提示经 props 注入（shared 不依赖 haloe）；EMessage 方法内部经 this.message 分发，
// 传引用必须 bind 回 EMessage，否则调用时 this 丢失报「this.message is not a function」
const NOTIFY = {
  success: EMessage.success.bind(EMessage),
  warning: EMessage.warning.bind(EMessage),
  error: EMessage.error.bind(EMessage)
}
</script>
