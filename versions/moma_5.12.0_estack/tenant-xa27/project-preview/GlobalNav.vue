<template>
  <nav class="tenant-nav global-nav" :aria-label="$t('xaSidebar.globalNav')">
    <e-tooltip v-if="isEnterprise" class="global-nav__filter tenant-project-bar" :disabled="!collapsed || filterOpen"
      :content="projectFilterLabel" theme="light" placement="right" transfer>
      <button ref="filterTrigger" class="global-nav__filter-trigger" :class="{ open: filterOpen }" type="button"
        :aria-label="projectFilterLabel" :title="collapsed ? undefined : projectFilterLabel" :aria-expanded="filterOpen ? 'true' : 'false'" aria-haspopup="dialog" @click="toggleFilter">
        <span class="workspace-sidebar-icon workspace-icon-folder" aria-hidden="true"></span>
        <span class="global-nav__filter-label" :title="projectFilterLabel">{{ projectFilterLabel }}</span>
        <e-icon class="global-nav__filter-arrow" type="chevron-down" :size="12" aria-hidden="true" />
      </button>
    </e-tooltip>

    <Teleport to="body">
      <div v-if="filterOpen" ref="filterPanel" class="gn-filter-panel" :style="panelStyle" role="dialog" :aria-label="$t('xaSidebar.filterProjects')">
        <button class="gn-filter-option" :class="{ checked: allProjectsSelected }" type="button" @click="selectAllProjects">
          <span class="gn-filter-check" aria-hidden="true"></span>
          <span class="gn-filter-name">{{ $t('xaSidebar.allProjects') }}</span>
        </button>
        <div class="gn-filter-divider"></div>
        <button v-for="project in availableWorkspaces" :key="project.id" class="gn-filter-option"
          :class="{ checked: selectedProjectIds.includes(project.id) }" type="button" @click="toggleProject(project.id)">
          <span class="gn-filter-check" aria-hidden="true"></span>
          <span class="gn-filter-name" :title="project.name">{{ project.name }}</span>
        </button>
        <p v-if="!availableWorkspaces.length" class="gn-filter-empty">{{ $t('xaSidebar.noFilterProjects') }}</p>
        <div class="gn-filter-footer">
          <button class="gn-filter-done" type="button" @click="closeFilter">{{ $t('xaSidebar.done') }}</button>
        </div>
      </div>
    </Teleport>

    <div class="tenant-nav__scroll">
      <TenantNavItem :label="$t('xaSidebar.globalOverview')" icon="menu-icon-welcome"
        :collapsed="collapsed" :active="isActive('home')" @select="navigate('home')" />
      <TenantNavItem v-if="isEnterprise" :label="$t('menu.projectSpace')" icon="workspace-icon-settings"
        :collapsed="collapsed" :active="isActive('projects')" @select="navigate('projects')" />
      <TenantNavItem :label="$t('explore.modelSquare.title')" icon="menu-icon-model-square"
        :collapsed="collapsed" :active="isActive('square')" @select="navigate('square')" />

      <div v-if="canOrder" class="tenant-nav__section">{{ $t('menu.systemManage') }}</div>
      <TenantNavItem v-if="canOrder" :label="$t('xaSidebar.globalOrders')" icon="menu-icon-cart"
        :collapsed="collapsed" :active="isActive('order')" @select="navigate('order')" />

      <template v-if="isEnterprise">
        <TenantNavItem :label="$t('xaSidebar.globalKeys')" icon="menu-icon-key"
          :collapsed="collapsed" :active="isActive('keys')" @select="navigate('keys')" />
        <div v-if="isTenantAdmin" class="tenant-nav__section">{{ $t('xaSidebar.systemManagement') }}</div>
        <TenantNavItem v-if="isTenantAdmin && workspaceState.canManageOrganization" :label="$t('xaSidebar.organizationMembers')" icon="workspace-icon-settings"
          :collapsed="collapsed" @select="openOrganizationMembers" />
        <TenantNavItem v-if="isTenantAdmin" label="审批设置" icon="workspace-icon-settings"
          :collapsed="collapsed" :active="route.name === 'tenantApprovalSettings'"
          @select="router.push({ name: 'tenantApprovalSettings', query: { scope: 'space' } })" />
        <div class="tenant-nav__section">{{ $t('menu.usage') }}</div>
        <TenantNavItem :label="$t('xaSidebar.globalUsage')" icon="menu-icon-chart"
          :collapsed="collapsed" :active="isActive('usage')" @select="navigate('usage')" />
        <TenantNavItem :label="$t('xaSidebar.globalLogs')" icon="menu-icon-call-log"
          :collapsed="collapsed" :active="isActive('logs')" @select="navigate('logs')" />
        <div class="tenant-nav__section">{{ $t('menu.tools') }}</div>
        <TenantNavItem :label="$t('xaSidebar.globalRoutes')" icon="menu-icon-smart-route"
          :collapsed="collapsed" :active="isActive('route')" @select="navigate('route')" />
      </template>

      <TenantNavItem :label="$t('xaSidebar.globalRanking')" icon="menu-icon-rank"
        :collapsed="collapsed" :active="isActive('ranking')" @select="navigate('ranking')" />
    </div>
    <SampleOrganization v-if="workspaceState.sampleOrganization && isTenantAdmin && workspaceState.canManageOrganization"
      :page="samplePage" @close="samplePage = ''" />
  </nav>
</template>

<script setup>
import TenantNavItem from './TenantNavItem.vue'
import SampleOrganization from './SampleOrganization.vue'
import { appBase } from '../../src/prototype-ui.mjs'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  availableWorkspaces,
  canPlaceOrder,
  isEnterprise,
  isTenantAdmin,
  projectFilter,
  projectFilterLabel,
  setProjectFilter,
  workspaceState
} from './workspaceNavigation'

defineProps({ collapsed: Boolean })

const route = useRoute()
const router = useRouter()
const canOrder = computed(() => canPlaceOrder.value)
const samplePage = ref('')
function openOrganizationMembers() {
  if (workspaceState.value.sampleOrganization) samplePage.value = 'organization'
  else window.location.assign(appBase + '?page=organization-members')
}

const filterOpen = ref(false)
const filterTrigger = ref(null)
const filterPanel = ref(null)
const panelStyle = ref({})
const selectedProjectIds = computed(() => projectFilter.value === 'all'
  ? availableWorkspaces.value.map(project => project.id)
  : projectFilter.value)
const allProjectsSelected = computed(() => {
  const ids = availableWorkspaces.value.map(project => project.id)
  return ids.length > 0 && ids.every(id => selectedProjectIds.value.includes(id))
})

function positionPanel() {
  const trigger = filterTrigger.value
  if (!trigger) return
  const rect = trigger.getBoundingClientRect()
  const width = 208
  let left = rect.left
  if (left + width > window.innerWidth - 8) left = Math.max(8, window.innerWidth - width - 8)
  panelStyle.value = { left: left + 'px', top: rect.bottom + 4 + 'px', width: width + 'px' }
}

function toggleFilter() {
  if (filterOpen.value) {
    filterOpen.value = false
    return
  }
  positionPanel()
  filterOpen.value = true
}

function closeFilter() {
  filterOpen.value = false
}

function selectAllProjects() {
  setProjectFilter(availableWorkspaces.value.map(project => project.id))
}

function toggleProject(id) {
  if (projectFilter.value === 'all') {
    setProjectFilter([id])
    return
  }
  const current = selectedProjectIds.value
  setProjectFilter(current.includes(id) ? current.filter(item => item !== id) : [...current, id])
}

function handleDocumentPointer(event) {
  if (!filterOpen.value) return
  if (filterTrigger.value?.contains(event.target) || filterPanel.value?.contains(event.target)) return
  filterOpen.value = false
}

function handleDocumentScroll(event) {
  if (!filterOpen.value) return
  if (filterPanel.value?.contains(event.target)) return
  filterOpen.value = false
}

function handleViewportChange() {
  if (filterOpen.value) positionPanel()
}

function handleKeydown(event) {
  if (event.key === 'Escape') filterOpen.value = false
}

onMounted(() => {
  document.addEventListener('mousedown', handleDocumentPointer)
  document.addEventListener('scroll', handleDocumentScroll, true)
  window.addEventListener('resize', handleViewportChange)
  document.addEventListener('keydown', handleKeydown)
})

onBeforeUnmount(() => {
  document.removeEventListener('mousedown', handleDocumentPointer)
  document.removeEventListener('scroll', handleDocumentScroll, true)
  window.removeEventListener('resize', handleViewportChange)
  document.removeEventListener('keydown', handleKeydown)
})

function isActive(key) {
  const view = route.name === 'workspace' ? route.params.view : ''
  const projectScope = route.query.scope === 'project'
  if (key === 'home') return route.name === 'welcome'
  if (key === 'square') return ['modelSquareList', 'modelSquareDetails', 'modelDetail'].includes(route.name) && !projectScope
  if (key === 'order') return route.name === 'orderManageList'
  if (key === 'keys') return view === 'keys' && !projectScope
  if (key === 'usage') return route.name === 'statisticsList' && !projectScope
  if (key === 'logs') return route.name === 'callLog' && !projectScope
  if (key === 'route') return (route.name === 'smartRouteList' || route.name === 'smartRouteDetail') && !projectScope
  if (key === 'ranking') return route.name === 'modelRanking' && !projectScope
  if (key === 'projects') return route.name === 'workspace' && (view === 'projects' || view === 'settings') && route.query.scope === 'global'
  return false
}

function navigate(key) {
  if (key === 'home') return router.push({ name: 'welcome' })
  if (key === 'square') return router.push({ name: 'modelSquareList' })
  if (key === 'order') return router.push({ name: 'orderManageList' })
  if (key === 'keys') return router.push({
    name: 'workspace',
    params: { workspaceId: workspaceState.value.lastProject, view: 'keys' },
    query: { scope: 'global' }
  })
  if (key === 'usage') return router.push({ name: 'statisticsList' })
  if (key === 'logs') return router.push({ name: 'callLog' })
  if (key === 'route') return router.push({ name: 'smartRouteList' })
  if (key === 'ranking') return router.push({ name: 'modelRanking' })
  if (key === 'projects') return router.push({
    name: 'workspace',
    params: { workspaceId: workspaceState.value.lastProject, view: 'projects' },
    query: { scope: 'global' }
  })
}
</script>

<style scoped>
.global-nav__filter :deep(.haloe-tooltip-rel) { display: block; }

.global-nav__filter-trigger {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  height: 32px;
  padding: 0 8px;
  border: 1px solid var(--gn-line);
  border-radius: 4px;
  background: #fff;
  color: #3c4257;
  font: inherit;
  font-size: 13px;
  text-align: left;
  cursor: pointer;
  user-select: none;
  transition: background .15s ease, border-color .15s ease, color .15s ease;
}

.global-nav__filter-trigger:hover { background: var(--gn-hover); }
.global-nav__filter-trigger.open { border-color: #c9d9ff; color: var(--gn-blue); }

.global-nav__filter-label {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.global-nav__filter-arrow {
  flex: 0 0 12px;
  width: 12px;
  height: 12px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
  transition: transform .15s ease;
}

.global-nav__filter-trigger.open .global-nav__filter-arrow { transform: rotate(180deg); }

.gn-filter-panel {
  position: fixed;
  z-index: 3000;
  box-sizing: border-box;
  max-height: min(420px, calc(100vh - 80px));
  overflow-y: auto;
  padding: 6px;
  border: 1px solid #eaebee;
  border-radius: 8px;
  background: #fff;
  box-shadow: 0 8px 24px rgba(31, 31, 33, .12);
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-family: var(--xa-font-family, "PingFang SC", "Microsoft YaHei", sans-serif);
}

.gn-filter-option {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 32px;
  padding: 0 8px;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: #3c4257;
  font: inherit;
  font-size: 13px;
  text-align: left;
  cursor: pointer;
  user-select: none;
}

.gn-filter-option:hover { background: #f3f5fb; }
.gn-filter-option.checked { color: #1a6aff; }

.gn-filter-check {
  position: relative;
  flex: 0 0 14px;
  width: 14px;
  height: 14px;
  box-sizing: border-box;
  border: 1px solid #c9cdd8;
  border-radius: 3px;
  background: #fff;
}

.gn-filter-option.checked .gn-filter-check { border-color: #1a6aff; background: #1a6aff; }

.gn-filter-option.checked .gn-filter-check::after {
  content: '';
  position: absolute;
  left: 4px;
  top: 1px;
  width: 4px;
  height: 7px;
  border: solid #fff;
  border-width: 0 1.5px 1.5px 0;
  transform: rotate(45deg);
}

.gn-filter-name {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.gn-filter-divider {
  height: 1px;
  margin: 4px 4px;
  background: #eaebee;
}

.gn-filter-empty {
  margin: 0;
  padding: 14px 8px;
  text-align: center;
  font-size: 12px;
  color: #8586a7;
}

.gn-filter-footer {
  display: flex;
  justify-content: flex-end;
  padding: 6px 4px 2px;
  margin-top: 2px;
  border-top: 1px solid #eaebee;
}

.gn-filter-done {
  height: 26px;
  padding: 0 12px;
  border: 0;
  border-radius: 4px;
  background: #1a6aff;
  color: #fff;
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}

.gn-filter-done:hover { background: #1457d6; }
</style>
