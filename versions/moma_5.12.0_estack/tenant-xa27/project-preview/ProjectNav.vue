<template>
  <nav class="tenant-nav project-nav" :aria-label="$t('xaSidebar.projectNav')">
    <div v-if="isEnterprise" class="project-nav__context tenant-project-bar">
      <div class="project-nav__control">
        <e-tooltip v-if="canEnter" :content="$t('xaSidebar.back')" theme="light" placement="right" transfer>
          <button class="project-nav__back" type="button" :aria-label="$t('xaSidebar.back')" @click="back">
            <e-icon type="chevron-left" :size="16" aria-hidden="true" />
          </button>
        </e-tooltip>
        <e-select class="project-nav__picker" :title="pickerLabel" :aria-label="pickerLabel"
        :model-value="currentWorkspace?.id" :disabled="!activeWorkspaces.length"
          :placeholder="$t('xaSidebar.noProjects')" transfer transfer-class-name="xa-project-picker-options"
          @on-change="switchWorkspace(router, $event)">
          <template v-if="collapsed" #input>
            <span class="project-nav__compact">
              <span class="workspace-sidebar-icon workspace-icon-folder" aria-hidden="true"></span>
              <span class="project-nav__accessible-name">{{ pickerLabel }}</span>
            </span>
          </template>
          <e-option v-for="project in activeWorkspaces" :key="project.id"
            :value="project.id" :label="project.name" :title="project.name" />
        </e-select>
      </div>
    </div>

    <div class="tenant-nav__scroll">
      <TenantNavItem :label="$t('menu.welcome')" icon="menu-icon-welcome"
        :collapsed="collapsed" :active="isActive('overview')" @select="go('overview')" />

      <TenantNavItem :label="$t('menu.modelSquare')" icon="menu-icon-model-square"
        :collapsed="collapsed" :active="isActive('models')" @select="go('models')" />
      <div class="tenant-nav__section">{{ $t('menu.modelExperience') }}</div>
      <TenantNavItem :label="$t('menu.modelExperience')" icon="menu-icon-text-model"
        :collapsed="collapsed" :active="isActive('call')" @select="go('call')" />

      <div v-if="canPlaceOrder" class="tenant-nav__section">{{ $t('menu.systemManage') }}</div>
      <TenantNavItem v-if="canPlaceOrder" :label="$t('menu.orderModelManage')" icon="menu-icon-cart"
        :collapsed="collapsed" :active="isActive('order')" @select="goOrder" />

      <TenantNavItem :label="$t('xaSidebar.keys')" icon="menu-icon-key"
        :collapsed="collapsed" :active="isActive('keys')" @select="go('keys')" />
      <div class="tenant-nav__section">{{ $t('menu.usage') }}</div>
      <TenantNavItem :label="$t('menu.statisticsCenter')" icon="menu-icon-chart"
        :collapsed="collapsed" :active="isActive('usage')" @select="go('usage')" />
      <TenantNavItem :label="$t('menu.callLog')" icon="menu-icon-call-log"
        :collapsed="collapsed" :active="isActive('logs')" @select="go('logs')" />
      <div class="tenant-nav__section">{{ $t('menu.tools') }}</div>
      <TenantNavItem :label="$t('menu.smartRoute')" icon="menu-icon-smart-route"
        :collapsed="collapsed" :active="isActive('route')" @select="go('route')" />
      <TenantNavItem :label="$t('xaSidebar.ranking')" icon="menu-icon-rank"
        :collapsed="collapsed" :active="isActive('ranking')" @select="go('ranking')" />
      <TenantNavItem :label="$t('xaSidebar.calculator')" icon="menu-icon-voice-model"
        :collapsed="collapsed" :active="isActive('calculator')" @select="go('calculator')" />
      <TenantNavItem :label="$t('menu.toolAccess')" icon="menu-icon-tool-access"
        :collapsed="collapsed" :active="isActive('tools')" @select="go('tools')" />
    </div>
  </nav>
</template>

<script setup>
import TenantNavItem from './TenantNavItem.vue'
import { computed, onBeforeUnmount, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import {
  availableWorkspaces, backToGlobal, canEnterConsole, canPlaceOrder, currentWorkspace, switchWorkspace, isEnterprise,
  setActivityProjectScope, workspaceLocation
} from './workspaceNavigation'

defineProps({ collapsed: Boolean })

const { t } = useI18n()
const pickerLabel = computed(() => t('xaSidebar.switchProject', { name: currentWorkspace.value?.name || t('xaSidebar.noProjects') }))
const route = useRoute()
const router = useRouter()
// 个人客户复用项目侧栏，但没有项目选择器与返回控制台入口，菜单走顶层业务路由。
const personal = computed(() => !isEnterprise.value)
const activeWorkspaces = computed(() => availableWorkspaces.value.filter(project => project.status === '正常'))
const canEnter = computed(() => canEnterConsole.value)

const inProjectScopeRoute = () => route.query.scope === 'project' || (route.name === 'workspace' && route.query.scope !== 'space')

onMounted(() => setActivityProjectScope(isEnterprise.value))
onBeforeUnmount(() => setActivityProjectScope(inProjectScopeRoute()))

function isActive(key) {
  const view = route.params.view
  const projectScope = route.query.scope === 'project'
  if (key === 'overview') return route.name === 'welcome' ||
    (!personal.value && route.name === 'workspace' && view === 'overview')
  if (key === 'models') return ['modelSquareList', 'modelSquareDetails', 'modelDetail'].includes(route.name) && (personal.value || projectScope)
  if (key === 'call') return route.name === 'experienceCenter' && (personal.value || projectScope)
  if (key === 'keys') return personal.value ? route.name === 'apiKeyManage' : route.name === 'workspace' && view === 'keys'
  if (key === 'usage') return route.name === 'statisticsList' && (personal.value || projectScope)
  if (key === 'logs') return route.name === 'callLog' && (personal.value || projectScope)
  if (key === 'order') return route.name === 'orderManageList' && (personal.value || projectScope)
  if (key === 'route') return (route.name === 'smartRouteList' || route.name === 'smartRouteDetail') && (personal.value || projectScope)
  if (key === 'ranking') return route.name === 'modelRanking' && (personal.value || projectScope)
  if (key === 'calculator') return route.name === 'tokenCalculator' && (personal.value || projectScope)
  if (key === 'tools') return route.name === 'toolAccess' && (personal.value || projectScope)
  return false
}

function go(view) {
  if (view === 'overview') return router.push(personal.value ? { name: 'welcome' } : workspaceLocation('overview'))
  if (view === 'models') return router.push(workspaceLocation('market'))
  if (view === 'call') return router.push(personal.value
    ? { name: 'experienceCenter' }
    : { name: 'experienceCenter', query: { scope: 'project' } })
  if (view === 'usage') return router.push(personal.value
    ? { name: 'statisticsList' }
    : { name: 'statisticsList', query: { scope: 'project' } })
  if (view === 'logs') return router.push(personal.value
    ? { name: 'callLog' }
    : { name: 'callLog', query: { scope: 'project' } })
  if (view === 'route') return router.push(workspaceLocation('routes'))
  if (view === 'ranking') return router.push(personal.value
    ? { name: 'modelRanking' }
    : { name: 'modelRanking', query: { scope: 'project' } })
  if (view === 'calculator') return router.push(personal.value
    ? { name: 'tokenCalculator' }
    : { name: 'tokenCalculator', query: { scope: 'project' } })
  if (view === 'tools') return router.push(personal.value
    ? { name: 'toolAccess' }
    : { name: 'toolAccess', query: { scope: 'project' } })
  if (view === 'keys') {
    if (personal.value) return router.push(workspaceLocation('keys'))
    const location = workspaceLocation('keys')
    return router.push({ ...location, query: { ...(location.query || {}), scope: 'project' } })
  }
  return router.push(workspaceLocation(view))
}

function goOrder() {
  if (personal.value) return router.push({ name: 'orderManageList' })
  router.push({ name: 'orderManageList', query: { scope: 'project' } })
}

function back() {
  backToGlobal(router)
}
</script>

<style scoped>
.project-nav__control {
  display: flex;
  height: 32px;
  border: 1px solid var(--gn-line);
  border-radius: 4px;
  background: #fff;
  box-sizing: border-box;
}
.project-nav__control:focus-within { border-color: var(--gn-blue); }
.project-nav__back {
  display: grid;
  width: 30px;
  height: 30px;
  place-items: center;
  padding: 0;
  border: 0;
  border-right: 1px solid var(--gn-line);
  border-radius: 3px 0 0 3px;
  background: #f6f7fb;
  color: #5c6a87;
  cursor: pointer;
}
.project-nav__back:hover { background: var(--gn-hover); color: var(--gn-blue); }
.project-nav__picker { flex: 1; min-width: 0; }
.project-nav__picker :deep(.haloe-select-selection) {
  height: 30px; min-height: 30px; border: 0; border-radius: 3px; background: transparent; box-shadow: none;
}
.project-nav__picker :deep(.haloe-select-selected-value) { font-size: 13px; line-height: 30px; }
.project-nav__compact { display: grid; height: 30px; place-items: center; }
.project-nav__accessible-name { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
:global(.xa-project-picker-options) { width: max-content; max-width: min(320px, calc(100vw - 24px)); }
.collapsed .project-nav__control { height: auto; flex-direction: column; align-items: stretch; }
.collapsed .project-nav__back { width: 100%; border-right: 0; border-bottom: 1px solid var(--gn-line); border-radius: 3px 3px 0 0; }
.collapsed .project-nav__picker { width: 100%; }
</style>
