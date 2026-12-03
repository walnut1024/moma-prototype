<template>
  <div :class="appClass">
    <router-view />
  </div>
</template>

<script setup>
import { useAppConfig } from '@/utils/appConfig'
import useConfigStore from '@/store/modules/config'
import { computed, onMounted, onUnmounted, watch, ref } from 'vue'
import { useRoute } from 'vue-router'
import { hideLeftModal } from './utils'
import { useProxy } from './utils/vueApis'
import { isInIframe } from '@/utils/mode'
import { getPlatform } from '@moma/shared'
import { getCurrentLocale } from '@/i18n'

const platform = getPlatform()
const BASE = import.meta.env.BASE_URL // '/estack/web/moma/'
// 不需要展示公共头部的路由（同时用于 route.path 和 pathname 判断）
const NO_HEADER_ROUTES = ['/login', '/landing', '/modelSquareListDemo', '/demo/serviceOrder']
const NO_HEADER_PATHS = [`${BASE}login`, `${BASE}landing`, `${BASE}modelSquareListDemo`, `${BASE}demo/serviceOrder`]
const route = useRoute()
const proxy = useProxy()
const headerLoaded = ref(false)

// 品牌配置（config.json 的 branding.productName / productNameEn）覆盖页面标题，按当前语言取值；
// 语言切换按钮 toggleLang 后整页刷新，此处 setup 时求值即随新语言生效
const branding = useAppConfig()?.branding
const brandingName = getCurrentLocale() === 'en-US' ? branding?.productNameEn || branding?.productName : branding?.productName
if (brandingName) {
  document.title = brandingName
}

// favicon 运行时读 config 的 branding.favicon（对齐 admin 机制，ConfigMap 可在线改；
// 相对路径为 public 下文件，按 BASE_URL 拼接；绝对地址 http(s) 外链或 / 开头的平台路径原样使用）
const faviconEl = document.querySelector('link[rel="icon"]')
const faviconPath = branding?.favicon
if (faviconEl && faviconPath) {
  const isAbsolute = /^(https?:)?\/\//.test(faviconPath) || faviconPath.startsWith('/')
  faviconEl.href = isAbsolute ? faviconPath : (import.meta.env.BASE_URL || '/') + faviconPath
}

function shouldShowHeader() {
  return !import.meta.env.VITE_MOMA_XA27 && !NO_HEADER_ROUTES.includes(route.path)
}

// 通过浏览器 pathname 判断是否为无头部页面（比 route.path 更可靠，避免路由初始化时序问题）
function isNoHeaderPage() {
  const pathname = window.location.pathname
  return NO_HEADER_PATHS.some((p) => pathname === p || pathname.startsWith(p + '/') || pathname.startsWith(p + '?'))
}

function loadHeader() {
  if (import.meta.env.VITE_MOMA_XA27) return
  // 防重复/iframe/无头页判断（应用侧职责），注入与清理委托给底座适配层（含 DOM 标记）
  const existingScript = document.querySelector('script[src*="consoleHeader/consoleHeader"]')
  if (existingScript || headerLoaded.value) return
  if (isInIframe()) return
  if (isNoHeaderPage()) return
  platform.header.load({
    onLoaded: () => {
      headerLoaded.value = true
    }
  })
}

function unloadHeader() {
  platform.header.unload()
  headerLoaded.value = false
}

const appClass = computed(() => {
  const base = useAppConfig().platform?.eisEnv ? 'app-eis' : 'app-ecloud'
  const classes = isInIframe() ? [base, 'in-iframe'] : [base]
  // login/landing 等页面不显示头部，不需要50px偏移
  if (!shouldShowHeader()) {
    classes.push('no-header')
  }
  return classes.join(' ')
})

// 监听路由变化，动态加载/移除头部
watch(
  () => route.path,
  (newPath) => {
    if (NO_HEADER_ROUTES.includes(newPath)) {
      unloadHeader()
    } else {
      loadHeader()
    }
  }
)

const handleBack = () => {
  if (proxy.$Modal) {
    proxy.$Modal.remove()
  }

  // 隐藏左侧弹窗
  hideLeftModal()
}

onMounted(() => {
  if (shouldShowHeader() && !isNoHeaderPage()) {
    loadHeader()
  } else {
    // 首次进入 login/landing 时，确保没有残留的头部 DOM
    unloadHeader()
  }
  window.addEventListener('popstate', handleBack)
})

onUnmounted(() => {
  window.removeEventListener('popstate', handleBack)
})
</script>

<style lang="scss">
@import '~@/styles/index.scss';
.app-eis {
  padding-top: 50px;
  height: 100%;
  font-family: 'PingFangSC', '苹方-简', sans-serif;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  color: #333;
  background: #f6f7fb;
}
.app-ecloud {
  padding-top: 50px;
  height: 100%;
  font-family: 'PingFangSC', '苹方-简', sans-serif;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  color: #333;
  background: #f6f7fb;
}
// iframe嵌入时无header，不需要50px偏移
.app-eis.in-iframe {
  padding-top: 0;
}
.app-ecloud.in-iframe {
  padding-top: 0;
}
// login/landing 等页面不显示头部，不需要50px偏移
.app-eis.no-header,
.app-ecloud.no-header {
  padding-top: 0;
}
</style>
