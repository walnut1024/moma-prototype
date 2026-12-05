import { createApp, h } from 'vue'
import { createPinia } from 'pinia'
import { RouterView } from 'vue-router'
import Haloe from '@cmss-bfs/haloe'
import Pro from '@cmss-bfs/haloe-pro-plus'
import Purify from 'vue-dompurify-html'
import '@cmss-bfs/haloe/dist/styles/haloe.css'
import '@cmss-bfs/haloe-pro-plus/dist/styles/haloeProPlus.css'
import '@/styles/index.scss'
import 'virtual:svg-icons-register'
import i18n from '@/i18n'
import useConfig from '@/store/modules/config'
import useUser from '@/store/modules/user'
import PreviewHeader from '@workspace/PreviewHeader.vue'
import { initializeWorkspace, registerWorkspaceRoutes } from '@workspace/workspaceNavigation'
import '@workspace/sidebarLocale'
import '@workspace/style.css'
import '@workspace/module-headers.css'
import { loadTenant, MARKET_CHANGE, tenantBase } from './live.js'
import { PRIVATE_SITE, readPublicSiteSetting, SITE_BRAND_ENDPOINT } from '@prototype/site-config.mjs'

async function mount() {
  const root = document.querySelector('#app')
  let brand
  const app = createApp({
    setup: () => () => h('div', { style: 'height:100%' }, [h(PreviewHeader, { brand }), h(RouterView)])
  })
  app.use(createPinia())

  try {
    const [configResponse, initial, site] = await Promise.all([
      fetch(tenantBase + 'config.json'), loadTenant(), PRIVATE_SITE ? readPublicSiteSetting(SITE_BRAND_ENDPOINT) : null
    ])
    brand = site?.brand
    if (brand?.title) document.title = brand.title
    if (brand?.favicon) document.querySelector('link[rel="icon"]').href = brand.favicon
    if (!configResponse.ok) throw Error('无法载入租户控制台配置')
    const config = await configResponse.json()
    config.enableWelcome = true
    config.features = { ...config.features, demo: false, fileExtract: false, register: false }
    config.experience.smartRouteChatUrl = '/api/v1/chat/completions'
    useConfig().setConfig(config)
    const user = useUser()
    const refresh = ({ workspace, catalogue }) => {
      user.setTenantId(workspace.identity.tenantId)
      user.userInfo = {
        id: workspace.identity.userId,
        username: workspace.profile?.name || workspace.identity.name || catalogue.account?.username,
        userStatus: '1',
        isCustomer: true
      }
      initializeWorkspace(workspace, catalogue)
    }
    refresh(initial)
    window.addEventListener(MARKET_CHANGE, () => void loadTenant().then(refresh).catch(console.error))

    const { router } = await import('@/router')
    registerWorkspaceRoutes(router)
    const { autoScroll } = await import('@/directives/autoScroll')
    const components = {
      LoadingCircle: await import('@/views/console/components/global/loadingCircle.vue'),
      ConsoleComp: await import('@/views/console/components/global/consoleComp.vue'),
      Pagination: await import('@/views/console/components/global/pagination.vue'),
      EPage: await import('@moma/shared/src/components/EPage/index.js'),
      SvgIcon: await import('@/components/SvgIcon/index.vue')
    }
    for (const [name, module] of Object.entries(components)) app.component(name, module.default)
    app.directive('auto-scroll', autoScroll)
    app.use(Haloe, { i18n }).use(Pro).use(Purify).use(i18n).use(router)
    app.mount(root)
  } catch (error) {
    if (error.status === 401) return
    root.textContent = error.message
    root.setAttribute('role', 'alert')
  }
}

mount()
