import { createApp, h } from 'vue'
import { createPinia } from 'pinia'
import { RouterView } from 'vue-router'
import Haloe, { ESelect } from '@cmss-bfs/haloe'
import Purify from 'vue-dompurify-html'
import 'virtual:svg-icons-register'
import i18n from '@/i18n'
import { router } from '@/router'
import { autoScroll } from '@/directives/autoScroll'
import LoadingCircle from '@/views/console/components/global/loadingCircle.vue'
import ConsoleComp from '@/views/console/components/global/consoleComp.vue'
import Pagination from '@/views/console/components/global/pagination.vue'
import SvgIcon from '@/components/SvgIcon/index.vue'
import useConfig from '@/store/modules/config'
import useUser from '@/store/modules/user'
import PreviewHeader from '@workspace/PreviewHeader.vue'
import { initializeWorkspace, registerWorkspaceRoutes } from '@workspace/workspaceNavigation'
import '@workspace/sidebarLocale'
import { isTenantGlobalBrowseRoute } from '@prototype/tenant-xa27-navigation.mjs'
import { loadTenant, loginLocation, tenantBase, MARKET_CHANGE } from './live.js'

// HaloE 3.5 forwards $attrs to Input already. Its extra v-on binding
// would also turn the placeholder string into an event handler.
const { SearchBar } = ESelect.components
ESelect.components.SearchBar = {
  ...SearchBar,
  data() {
    return { ...SearchBar.data.call(this), listeners: {} }
  }
}

export async function mountTenant(config, brand) {
  const initialRoute = router.resolve(window.location.hash.slice(1) || '/')
  const initial = await loadTenant({ allowGuest: isTenantGlobalBrowseRoute(initialRoute.name) })
  const app = createApp({
    setup: () => () => h('div', { class: 'xa-tenant-shell' }, [h(PreviewHeader, { brand }), h(RouterView)])
  })
  app.use(createPinia())

  if (brand?.title) document.title = brand.title
  if (brand?.favicon) document.querySelector('link[rel="icon"]').href = brand.favicon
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
  if (initial.workspace) {
    refresh(initial)
    window.addEventListener(MARKET_CHANGE, () => void loadTenant().then(refresh).catch(console.error))
  } else {
    router.beforeEach(to => {
      if (isTenantGlobalBrowseRoute(to.name)) return
      window.location.assign(loginLocation(tenantBase + '#' + to.fullPath))
      return false
    })
  }

  registerWorkspaceRoutes(router)
  const components = { LoadingCircle, ConsoleComp, Pagination, SvgIcon }
  for (const [name, component] of Object.entries(components)) app.component(name, component)
  app.directive('auto-scroll', autoScroll)
  app.use(Haloe, { i18n }).use(Purify).use(i18n).use(router)
  app.mount('#app')
}
