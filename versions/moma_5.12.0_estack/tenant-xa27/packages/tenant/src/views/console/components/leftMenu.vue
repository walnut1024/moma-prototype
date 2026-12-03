<template>
  <div :class="['menu-box', { 'moma-menu-box': isMomaMenuEnabled, collapsed: isCollapsed }]">
    <div :class="['menu-list', 'scroll-wrapper']">
      <div
        v-if="!isCollapsed"
        class="left-menu-title-wrap"
      >
        <p class="left-menu-title">
          {{ menuTitle }}
        </p>
        <LangSwitch
          v-if="langSwitchEnabled"
          :label="currentLangLabel"
          @toggle="toggleLang"
        />
      </div>
      <div
        v-if="showContextSwitcher"
        class="context-switcher"
      >
        <div class="switch-field">
          <span class="switch-label">{{ $t('menu.projectSpace') }}</span>
          <e-select
            v-model="selectedProjectId"
            transfer
            :placeholder="$t('common.selectPlaceholder')"
            @on-change="onProjectChange"
          >
            <e-option
              v-for="project in projectList"
              :key="project.projectId"
              :value="project.projectId"
            >
              {{ project.projectName || project.name || project.projectId }}
            </e-option>
          </e-select>
        </div>
        <div class="switch-field">
          <span class="switch-label">{{ $t('menu.resourcePool') }}</span>
          <e-select
            v-model="selectedPoolId"
            transfer
            :placeholder="$t('common.selectPlaceholder')"
            @on-change="onPoolChange"
          >
            <e-option
              v-for="pool in poolList"
              :key="pool.poolId"
              :value="pool.poolId"
            >
              {{ pool.poolName || pool.region || pool.poolId }}
            </e-option>
          </e-select>
        </div>
      </div>
      <e-menu
        theme="light"
        @on-select="go"
        :active-name="activeName"
        :open-names="openNames"
        ref="leftMenu"
      >
        <template v-for="item in menus">
          <div
            class="menu-title"
            v-if="item.type === 'title'"
            :key="item.name"
          >
            {{ getMenuTitle(item) }}
          </div>
          <e-submenu
            :name="item.name"
            :key="item.name"
            v-else-if="item.subMenus"
          >
            <template #title>
              <span :data-title="isCollapsed ? getMenuTitle(item) : ''">{{ getMenuTitle(item) }}</span>
            </template>
            <e-menuItem
              v-for="(i, b) in item.subMenus"
              :key="b"
              :name="i.name"
              :id="i.id"
            >
              <span
                class="menu-content"
                :class="{ 'has-icon': i.icon }"
                :data-title="isCollapsed ? getMenuTitle(i) : ''"
              >
                <span
                  v-if="i.icon"
                  :class="['menu-icon', `menu-icon-${i.icon}`]"
                  aria-hidden="true"
                ></span>
                <span class="menu-label">{{ getMenuTitle(i) }}</span>
              </span>
            </e-menuItem>
          </e-submenu>
          <e-menuItem
            v-else
            :name="item.name"
            :key="item.name"
            :id="item.id"
          >
            <span
              class="menu-content"
              :class="{ 'has-icon': item.icon }"
              :data-title="isCollapsed ? getMenuTitle(item) : ''"
            >
              <span
                v-if="item.icon"
                :class="['menu-icon', `menu-icon-${item.icon}`]"
                aria-hidden="true"
              ></span>
              <span class="menu-label">{{ getMenuTitle(item) }}</span>
            </span>
          </e-menuItem>
        </template>
      </e-menu>
    </div>
    <div
      class="menu-collapse-btn"
      @click="toggleCollapse"
    >
      <span class="collapse-arrow"></span>
    </div>
  </div>
</template>

<script setup>
import { useAppConfig } from '@/utils/appConfig'
import { originUrl } from '@moma/shared'
import { ref, watch, onMounted, nextTick, computed } from 'vue'
import { useProxy } from '@/utils/vueApis'
import { useRoute, useRouter } from 'vue-router'
import useConfigStore from '@/store/modules/config'
import { MOMA_CONSOLE_TITLE } from './momaMenuConfig'
import { queryECSCProjectList } from '@/api/attachProject'
import { queryECSCPoolList } from '@/api/newOrder'
import { normalizeProject, normalizePool, extractPoolsFromTree, getArrayPayload, getECSCProjectListParams } from '@/utils/momaContext'
import { isInIframe } from '@/utils/mode'
import { getConsoleMenuSource, filterMenusByFeature } from '@/utils/consoleMenu'
import { getCurrentLocale, setLocale } from '@/i18n'
import LangSwitch from '@moma/shared/src/components/LangSwitch.vue'
const config = useAppConfig()

const router = useRouter()
const route = useRoute()
const proxy = useProxy()
const leftMenu = ref('')
const menus = ref([])
const activeName = ref('overview')
const openNames = ref(['applicationCenter', 'modelCenter', 'resourceManage'])
const isCollapsed = ref(localStorage.getItem('leftMenuCollapsed') === 'true')
const poolList = ref([])
const projectList = ref([])
const selectedPoolId = ref('')
const selectedProjectId = ref('')
const { t } = useI18n()

const MENU_I18N_KEY_MAP = {
  appCenter: 'menu.appCenter',
  agentApp: 'menu.agentApp',
  plugin: 'menu.plugin',
  knowledgeBase: 'menu.knowledgeBase',
  workflow: 'menu.workflow',
  modelService: 'menu.modelService',
  explore: 'menu.explore',
  agentStore: 'menu.agentStore',
  modelSquare: 'menu.modelSquare',
  pluginSquare: 'menu.pluginSquare',
  experienceCenter: 'menu.experienceCenter',
  speechModel: 'menu.speechModel',
  visualModel: 'menu.visualModel',
  manage: 'menu.manage',
  management: 'menu.management',
  orderManage: 'menu.orderManage',
  quotaManage: 'menu.quotaManage',
  statisticsCenter: 'menu.statisticsCenter',
  invokeOverview: 'menu.invokeOverview',
  tokenCalculator: 'menu.tokenCalculator',
  promptProject: 'menu.promptProject',
  promptTemplate: 'menu.promptTemplate',
  promptGenerate: 'menu.promptGenerate',
  smartRoute: 'menu.smartRoute',
  modelRanking: 'menu.modelRanking',
  modelExperience: 'menu.modelExperience',
  workbench: 'menu.workbench',
  modelMonitor: 'menu.modelMonitor',
  modelAlert: 'menu.modelAlert',
  systemManage: 'menu.systemManage',
  orderModelManage: 'menu.orderModelManage',
  apiKeyManage: 'menu.apiKeyManage',
  systemSettings: 'menu.systemSettings',
  systemSettingsPage: 'menu.systemSettingsPage'
}

const getMenuTitle = (item) => {
  const key = item.i18nKey || MENU_I18N_KEY_MAP[item.name]
  return key ? t(key) : item.title
}

// MoMA 家族开关：moma / moma_maas 独立服务（顶层页）为 true（驱动 ECSC 上下文、上下文选择器、路由 query、容器样式）
const isMomaMenuEnabled = computed(() => !isInIframe())
const showContextSwitcher = computed(() => {
  const val = config?.features?.switchMenu
  return val === undefined || val === null ? true : [true, 1, '1', 'true'].includes(val)
})
// 菜单标题：config 的 branding.productName（英文态优先 productNameEn，品牌单点，短名 shortName 已并入 productName），默认内置标题
const menuTitle = computed(() => {
  if (!isMomaMenuEnabled.value) return t('common.appName')
  if (getCurrentLocale() === 'en-US' && config?.branding?.productNameEn) return config.branding.productNameEn
  return config?.branding?.productName || MOMA_CONSOLE_TITLE
})
// 语言切换开关：features.enableLanguageSwitch（缺省 true 对齐老仓库无条件显示；单项目关闭走差异 config）
const langSwitchEnabled = computed(() => config?.features?.enableLanguageSwitch !== false)
const currentLangLabel = computed(() => (getCurrentLocale() === 'zh-CN' ? 'English' : '中文'))
// 二态切换（zh-CN ↔ en-US）后整页刷新：haloe 组件与模块级缓存的文案需重挂载才全量生效（老仓库同款行为）；
// setLocale 写底座 cookie（estack_lang / pubdut_lang），刷新后底座公共头部同步跟随
const toggleLang = () => {
  const next = getCurrentLocale() === 'zh-CN' ? 'en-US' : 'zh-CN'
  setLocale(next)
  window.location.reload()
}
const menuSource = computed(() => getConsoleMenuSource(config))

const getSavedProjectInfo = () => {
  try {
    return JSON.parse(sessionStorage.getItem('projectInfo') || '{}')
  } catch (e) {
    return {}
  }
}

/**
 * 仅加载项目列表数据填充下拉框，优先从 sessionStorage 缓存读取
 */
const loadProjectList = async () => {
  const cached = sessionStorage.getItem('momaProjectList')
  if (cached) {
    try {
      projectList.value = JSON.parse(cached)
      return
    } catch (e) {
      // 缓存解析失败，回退到 API 请求
    }
  }
  const res = await queryECSCProjectList(getECSCProjectListParams()).catch(() => null)
  projectList.value = getArrayPayload(res)
    .map(normalizeProject)
    .filter((project) => project.projectId)
}

/**
 * 仅加载资源池列表数据填充下拉框，优先从 sessionStorage 缓存读取
 */
const loadPoolList = async (projectId) => {
  if (!projectId) {
    poolList.value = []
    return
  }
  const cached = sessionStorage.getItem('momaPoolList')
  if (cached) {
    try {
      poolList.value = JSON.parse(cached)
      return
    } catch (e) {
      // 缓存解析失败，回退到 API 请求
    }
  }
  const res = await queryECSCPoolList(projectId).catch(() => null)
  const rawPools = extractPoolsFromTree(res) || getArrayPayload(res)
  poolList.value = rawPools.map(normalizePool).filter((pool) => pool.poolId)
}

/**
 * 从 sessionStorage 恢复上下文选中状态，并异步加载列表填充下拉框
 * sessionStorage 已由 init.js 的 initMomaContext 写入，此时 API 请求头正确
 */
const restoreContextFromStorage = () => {
  if (!isMomaMenuEnabled.value) {
    return
  }
  const savedProjectInfo = getSavedProjectInfo()
  selectedProjectId.value = savedProjectInfo.ecscProjectId || savedProjectInfo.projectId || ''
  selectedPoolId.value = sessionStorage.getItem('pool_id') || ''

  // 从 sessionStorage 缓存读取列表数据（initMomaContext 已写入），缓存不存在时回退到 API
  loadProjectList().then(() => {
    return loadPoolList(selectedProjectId.value)
  })
}

/**
 * 切换上下文时刷新整个页面
 * 使用 router.resolve 构造 URL（自动处理 base 路径），window.location.href 实现整页刷新
 */
const reloadPageWithContext = (overrides = {}) => {
  const query = {
    ...route.query,
    ...(overrides.estackProjectId !== undefined ? { estackProjectId: overrides.estackProjectId || undefined } : {}),
    ...(overrides.poolId !== undefined ? { poolId: overrides.poolId || undefined } : {})
  }
  // MOMA 模式下不传 projectId 参数
  delete query.projectId
  // 如果 poolId 被设为 undefined（切换项目时清空），从 query 中移除
  if (overrides.poolId === undefined && Object.prototype.hasOwnProperty.call(overrides, 'poolId')) {
    delete query.poolId
  }
  const { href } = router.resolve({ path: route.path, query })
  window.location.href = href
}

const changeLeftMenus = () => {
  let filtered = filterMenusByFeature(menuSource.value, config)
  // 当 switchMenu=true（项目空间/资源池在左上角）时，隐藏系统管理菜单入口
  if (showContextSwitcher.value) {
    filtered = filtered.filter((item) => item.name !== 'systemSettings' && item.name !== 'systemSettingsPage')
  }
  menus.value = filtered
  //手动更新菜单展开项及选中项
  nextTick(() => {
    leftMenu.value.updateOpened()
    leftMenu.value.updateActiveName()
  })
}

onMounted(() => {
  changeLeftMenus()
  restoreContextFromStorage()
})

watch(
  () => proxy.$route,
  (to) => {
    nextTick(() => {
      // 优先用叶子路由名匹配菜单，找不到则回退用父路由名
      const leafName = to.matched[to.matched.length - 1]?.name
      const parentName = to.matched.length >= 2 ? to.matched[to.matched.length - 2]?.name : leafName
      const flatMenuNames = flattenMenus(menus.value).map((item) => item.name)
      activeName.value = flatMenuNames.includes(leafName) ? leafName : parentName
      leftMenu.value.updateActiveName()
    })
  },
  { immediate: true }
)

const flattenMenus = (list = []) =>
  list.flatMap((item) => {
    if (!item.subMenus) {
      return item
    }
    return [item, ...flattenMenus(item.subMenus)]
  })

const appendQuery = (url, params) => {
  const entries = Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== '')
  if (!entries.length) {
    return url
  }
  const queryString = entries.map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`).join('&')
  return `${url}${url.includes('?') ? '&' : '?'}${queryString}`
}

const getExternalMenuUrl = (item) => {
  const rawUrl = item.externalUrl || (item.externalConfigKey && config?.[item.externalConfigKey])
  if (!rawUrl) {
    return ''
  }
  return appendQuery(originUrl(rawUrl), {
    poolId: item.withPoolId === false ? undefined : selectedPoolId.value || proxy.$route.query.poolId,
    estackProjectId: item.withProjectId ? selectedProjectId.value || proxy.$route.query.estackProjectId : undefined,
    from: item.from
  })
}

const getCurrentContextQuery = () => {
  if (!isMomaMenuEnabled.value) {
    return {}
  }
  return {
    poolId: selectedPoolId.value || route.query.poolId,
    estackProjectId: selectedProjectId.value || route.query.estackProjectId
  }
}

const toggleCollapse = () => {
  isCollapsed.value = !isCollapsed.value
  localStorage.setItem('leftMenuCollapsed', String(isCollapsed.value))
  if (isCollapsed.value) {
    openNames.value = []
  } else {
    openNames.value = ['applicationCenter', 'modelCenter', 'resourceManage']
  }
  nextTick(() => {
    leftMenu.value?.updateOpened?.()
  })
}

const go = (name) => {
  const menuItem = flattenMenus(menus.value).find((item) => item.name === name)
  if (menuItem?.externalUrl || menuItem?.externalConfigKey) {
    const url = getExternalMenuUrl(menuItem)
    if (url) {
      window.open(url, menuItem.target || '_blank')
    }
    return
  }
  router.push({
    name: name,
    query: getCurrentContextQuery()
  })
}

const onPoolChange = (poolId) => {
  reloadPageWithContext({ poolId })
}

const onProjectChange = (projectId) => {
  // 切换项目时清空 poolId，让 init.js 重新选择默认资源池
  reloadPageWithContext({ estackProjectId: projectId, poolId: undefined })
}
</script>

<style lang="scss" scoped>
.menu-box {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  height: 100%;
  .menu-list {
    flex: 1;
    overflow-y: auto;
    padding: 0 15px;
    width: 180px;
    transition:
      width 0.2s ease,
      padding 0.2s ease;
    .left-menu-title-wrap {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin: 20px 0;
      padding-left: 10px;
    }
    .left-menu-title {
      font-size: 16px;
      color: #031129;
      margin: 0;
      font-weight: 600;
    }
    .menu-title {
      font-size: 12px;
      color: #7d7e87;
      padding: 10px;
      margin-top: 5px;
      &:nth-of-type(n + 2) {
        border-top: 1px solid rgba(235, 235, 237, 1);
      }
    }
    .context-switcher {
      margin: 0 0 16px;
      padding: 0 2px 12px;
      border-bottom: 1px solid #ebebed;
    }
    .switch-field {
      & + .switch-field {
        margin-top: 10px;
      }
      :deep(.haloe-select) {
        width: 100%;
      }
    }
    .switch-label {
      display: block;
      margin-bottom: 6px;
      color: #6d6f7a;
      font-size: 12px;
      line-height: 16px;
    }
  }
  :deep(.haloe-menu-outer) {
    width: 100% !important;
    box-shadow: none;
    height: auto !important;
  }
  :deep(.haloe-menu) {
    width: 100% !important;
    margin-bottom: 40px;
  }
  :deep(.haloe-menu-item) {
    font-size: 14px;
    color: #1f1f21;
    line-height: 18px;
    // 英文长文案两行换行时允许自适应增高，避免文字溢出选中高亮框（haloe 默认固定 40px 高）
    height: auto !important;
    min-height: 40px;
    border-radius: 4px;
  }
  :deep(.haloe-menu-submenu-title) {
    font-size: 14px;
    color: #1f1f21;
    line-height: 18px;
    height: auto !important;
    min-height: 40px;
  }
  :deep(.haloe-menu-item-selected) {
    background: #f6f7fb !important;
    font-size: 14px;
    color: #1a6aff;
    font-weight: 600;
    border-radius: 4px;
    &:after {
      width: 0 !important;
    }
  }
  .create-btn {
    width: 145px;
    span {
      > div {
        display: flex;
        align-items: center;
      }
    }
  }

  /* 折叠状态 */
  &.collapsed {
    .menu-list {
      width: 64px;
      min-width: 64px;
      padding: 0 8px;
      overflow: visible;
    }
    .menu-label,
    .menu-title,
    .context-switcher {
      display: none;
    }
    .create-btn {
      width: 100%;
      span > div {
        justify-content: center;
        img {
          margin-right: 0;
        }
      }
    }
    .menu-content {
      justify-content: center;
      position: relative;
      cursor: pointer;

      &::after {
        content: attr(data-title);
        position: absolute;
        left: 100%;
        top: 50%;
        transform: translateY(-50%);
        margin-left: 12px;
        padding: 4px 10px;
        background: #1f2a44;
        color: #fff;
        font-size: 12px;
        white-space: nowrap;
        border-radius: 4px;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
        opacity: 0;
        pointer-events: none;
        z-index: 100;
        transition: opacity 0.15s ease;
      }

      &:hover::after {
        opacity: 1;
      }
    }
    :deep(.haloe-menu-submenu-title) {
      .haloe-icon {
        display: none;
      }
    }
    :deep(.haloe-menu-item),
    :deep(.haloe-menu-submenu-title) {
      padding: 14px 0 !important;
      text-align: center;
    }
  }

  /* 折叠按钮 — 右侧边缘垂直居中 */
  .menu-collapse-btn {
    position: absolute;
    right: 0;
    top: 50%;
    transform: translateY(-50%);
    z-index: 20;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 16px;
    height: 40px;
    margin-right: -8px;
    background: #ffffff;
    border: 1px solid #dbe6f2;
    border-radius: 4px;
    box-shadow: 0 2px 6px rgba(30, 69, 110, 0.1);
    cursor: pointer;
    transition:
      border-color 0.15s ease,
      box-shadow 0.15s ease;

    &:hover {
      border-color: #1a6aff;
      box-shadow: 0 2px 10px rgba(20, 119, 255, 0.18);

      .collapse-arrow {
        border-right-color: #1a6aff;
      }
    }
  }
  .collapse-arrow {
    display: inline-block;
    width: 0;
    height: 0;
    border-top: 4px solid transparent;
    border-bottom: 4px solid transparent;
    border-right: 5px solid #8da1ba;
    transition: transform 0.2s ease;
  }
  &.collapsed .collapse-arrow {
    transform: rotate(180deg);
  }

  .menu-content {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
  }
  .menu-label {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .menu-icon {
    position: relative;
    display: inline-flex;
    flex: 0 0 16px;
    align-items: center;
    justify-content: center;
    width: 16px;
    height: 16px;
    color: #252632;
  }
  .menu-icon-text-model {
    background: currentColor;
    -webkit-mask: url('@/assets/img/leftMenu/textModel.png') no-repeat center / contain;
    mask: url('@/assets/img/leftMenu/textModel.png') no-repeat center / contain;
  }
  .menu-icon-welcome {
    background: currentColor;
    -webkit-mask: url('@/assets/img/welcomeIcon.png') no-repeat center / contain;
    mask: url('@/assets/img/welcomeIcon.png') no-repeat center / contain;
  }
  .menu-icon-voice-model {
    background: currentColor;
    -webkit-mask: url('@/assets/img/leftMenu/tokenCalculator.png') no-repeat center / contain;
    mask: url('@/assets/img/leftMenu/tokenCalculator.png') no-repeat center / contain;
  }
  .menu-icon-vision-model {
    background: currentColor;
    -webkit-mask: url('@/assets/img/leftMenu/quotaManagement.png') no-repeat center / contain;
    mask: url('@/assets/img/leftMenu/quotaManagement.png') no-repeat center / contain;
  }
  .menu-icon-tool-access {
    background: currentColor;
    -webkit-mask: url('@/assets/img/leftMenu/apiDialog.png') no-repeat center / contain;
    mask: url('@/assets/img/leftMenu/apiDialog.png') no-repeat center / contain;
  }
  .menu-icon-rank {
    background: currentColor;
    -webkit-mask: url('@/assets/img/leftMenu/modelRanking.png') no-repeat center / contain;
    mask: url('@/assets/img/leftMenu/modelRanking.png') no-repeat center / contain;
  }
  .menu-icon-model-square {
    background: currentColor;
    -webkit-mask: url('@/assets/img/leftMenu/modelSquare.png') no-repeat center / contain;
    mask: url('@/assets/img/leftMenu/modelSquare.png') no-repeat center / contain;
  }
  .menu-icon-smart-route {
    background: currentColor;
    -webkit-mask: url('@/assets/img/leftMenu/smartRoute.png') no-repeat center / contain;
    mask: url('@/assets/img/leftMenu/smartRoute.png') no-repeat center / contain;
  }
  .menu-icon-key {
    background: currentColor;
    -webkit-mask: url('@/assets/img/leftMenu/apiKeyManage.png') no-repeat center / contain;
    mask: url('@/assets/img/leftMenu/apiKeyManage.png') no-repeat center / contain;
  }
  .menu-icon-cart {
    background: currentColor;
    -webkit-mask: url('@/assets/img/leftMenu/modelOrder.png') no-repeat center / contain;
    mask: url('@/assets/img/leftMenu/modelOrder.png') no-repeat center / contain;
  }
  .menu-icon-chart {
    background: currentColor;
    -webkit-mask: url('@/assets/img/leftMenu/modelOverview.png') no-repeat center / contain;
    mask: url('@/assets/img/leftMenu/modelOverview.png') no-repeat center / contain;
  }
  .menu-icon-call-log {
    background: currentColor;
    -webkit-mask: url('@/assets/img/leftMenu/apiDialog.png') no-repeat center / contain;
    mask: url('@/assets/img/leftMenu/apiDialog.png') no-repeat center / contain;
  }
  .menu-icon-settings::before {
    content: '';
    position: absolute;
    top: 2px;
    left: 2px;
    width: 8px;
    height: 8px;
    border: 1.5px solid currentColor;
    border-radius: 50%;
    box-sizing: border-box;
  }
  .menu-icon-settings::after {
    content: '';
    position: absolute;
    top: 5px;
    left: 12px;
    width: 4px;
    height: 1.5px;
    background: currentColor;
    border-radius: 1px;
    box-shadow:
      -13px 0 0 0 currentColor,
      -5px -5px 0 0 currentColor,
      -5px 5px 0 0 currentColor;
  }
  /* MaaS 菜单项图标（moma+maas 模式下与 MoMA 项一同渲染） */
  .menu-icon-agent-app::before {
    content: '';
    position: absolute;
    top: 3px;
    left: 2px;
    width: 12px;
    height: 9px;
    border: 1.5px solid currentColor;
    border-radius: 3px;
    box-sizing: border-box;
  }
  .menu-icon-agent-app::after {
    content: '';
    position: absolute;
    top: 7px;
    left: 5px;
    width: 2px;
    height: 2px;
    background: currentColor;
    border-radius: 50%;
    box-shadow: 4px 0 0 0 currentColor;
  }
  .menu-icon-knowledge::before {
    content: '';
    position: absolute;
    top: 2px;
    left: 2px;
    width: 12px;
    height: 12px;
    border: 1.5px solid currentColor;
    border-radius: 2px;
    box-sizing: border-box;
  }
  .menu-icon-knowledge::after {
    content: '';
    position: absolute;
    top: 5px;
    left: 8px;
    width: 1.5px;
    height: 6px;
    background: currentColor;
    border-radius: 1px;
  }
  .menu-icon-plugin-mcp::before {
    content: '';
    position: absolute;
    top: 3px;
    left: 3px;
    width: 10px;
    height: 10px;
    border: 1.5px solid currentColor;
    border-radius: 2px;
    box-sizing: border-box;
  }
  .menu-icon-plugin-mcp::after {
    content: '';
    position: absolute;
    top: 0;
    left: 6px;
    width: 4px;
    height: 3px;
    border: 1.5px solid currentColor;
    border-bottom: none;
    border-radius: 2px 2px 0 0;
    box-sizing: border-box;
  }
  .menu-icon-workflow::before {
    content: '';
    position: absolute;
    top: 2px;
    left: 6px;
    width: 4px;
    height: 4px;
    background: currentColor;
    border-radius: 1px;
    box-shadow:
      -5px 8px 0 0 currentColor,
      5px 8px 0 0 currentColor;
  }
  .menu-icon-workflow::after {
    content: '';
    position: absolute;
    top: 7px;
    left: 2px;
    width: 12px;
    height: 3px;
    border-top: 1.5px solid currentColor;
  }
  .menu-icon-model-service::before {
    content: '';
    position: absolute;
    top: 2px;
    left: 2px;
    width: 12px;
    height: 4px;
    border: 1.5px solid currentColor;
    border-radius: 2px;
    box-sizing: border-box;
  }
  .menu-icon-model-service::after {
    content: '';
    position: absolute;
    top: 9px;
    left: 2px;
    width: 12px;
    height: 4px;
    border: 1.5px solid currentColor;
    border-radius: 2px;
    box-sizing: border-box;
  }
  .menu-icon-agent-store::before {
    content: '';
    position: absolute;
    top: 2px;
    left: 2px;
    width: 4px;
    height: 4px;
    background: currentColor;
    border-radius: 50%;
    box-shadow:
      8px 0 0 0 currentColor,
      0 8px 0 0 currentColor,
      8px 8px 0 0 currentColor;
  }
  .menu-icon-plugin-square::before {
    content: '';
    position: absolute;
    top: 2px;
    left: 2px;
    width: 12px;
    height: 12px;
    border: 1.5px solid currentColor;
    border-radius: 2px;
    box-sizing: border-box;
  }
  .menu-icon-plugin-square::after {
    content: '';
    position: absolute;
    top: 5px;
    left: 5px;
    width: 6px;
    height: 6px;
    border: 1.5px solid currentColor;
    border-radius: 1px;
    box-sizing: border-box;
  }
  .menu-icon-invoke-overview::before {
    content: '';
    position: absolute;
    top: 2px;
    left: 1px;
    width: 14px;
    height: 10px;
    border: 1.5px solid currentColor;
    border-radius: 2px;
    box-sizing: border-box;
  }
  .menu-icon-invoke-overview::after {
    content: '';
    position: absolute;
    top: 6px;
    left: 4px;
    width: 2px;
    height: 3px;
    background: currentColor;
    border-radius: 1px;
    box-shadow:
      3px -2px 0 0 currentColor,
      6px -4px 0 0 currentColor;
  }
  :deep(.haloe-menu-item-selected) {
    .menu-icon {
      color: #1a6aff;
    }
  }
  &.moma-menu-box {
    .menu-list {
      width: 240px;
      padding: 0 14px;
      .left-menu-title-wrap {
        margin: 20px 0 18px;
        padding-left: 0;
      }
      .left-menu-title {
        margin: 0;
        font-size: 16px;
      }
      .menu-title {
        padding: 13px 10px 8px;
        margin-top: 2px;
        color: #8586a7;
        border-top: 0;
        &:nth-of-type(n + 2) {
          border-top: 0;
        }
      }
    }
    &.collapsed .menu-list {
      width: 64px;
      min-width: 64px;
      padding: 0 8px;
    }
    :deep(.haloe-menu) {
      margin-bottom: 24px;
    }
    :deep(.haloe-menu-item) {
      display: flex;
      align-items: center;
      height: 42px;
      margin: 0 0 2px;
      padding: 0 10px !important;
      line-height: 42px;
      border-radius: 4px;
    }
    :deep(.haloe-menu-item-selected) {
      background: #f3f5fb !important;
    }
  }
}
</style>
