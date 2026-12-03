<template>
  <div v-if="!detailOnly" class="workspace-ui workspace-navigation" :class="{ 'workspace-navigation-collapsed': collapsed }">
    <div class="workspace-links">
      <a :href="router.resolve(managementLocation()).href" aria-haspopup="dialog" :aria-expanded="!!panel"
        :title="projectManagementLabel" :aria-label="projectManagementLabel" @click.exact.prevent="openWorkspaceManagement()">
        <span class="workspace-sidebar-icon workspace-icon-settings" aria-hidden="true"></span>
        <span v-if="!collapsed" class="workspace-management-label">{{ projectManagementLabel }}</span>
      </a>
    </div>
    <div class="project-switcher">
      <e-dropdown trigger="click" placement="top-start" :transfer="collapsed"
        transfer-class-name="workspace-project-popup" @on-click="switchWorkspace(router, $event)">
        <e-button class="project-trigger" :aria-label="t('xaSidebar.currentProject', { name: projectName })"
          :title="collapsed ? t('xaSidebar.switchProject', { name: projectName }) : undefined">
          <span class="workspace-sidebar-icon workspace-icon-folder" aria-hidden="true"></span>
          <span v-if="!collapsed" class="project-name">{{ projectName }}</span>
          <span v-if="!collapsed" class="project-chevron" aria-hidden="true"></span>
        </e-button>
        <template #list>
          <e-dropdown-menu>
            <e-dropdown-item v-for="option in projects" :key="option.id" :name="option.id" :selected="project?.id === option.id" :title="option.name">
              {{ option.name }}
            </e-dropdown-item>
          </e-dropdown-menu>
        </template>
      </e-dropdown>
    </div>
  </div>

  <e-modal :model-value="!!panel" :class-name="detailOnly ? 'project-management-modal xa-card-dialog' : 'project-management-modal'" role="dialog" aria-modal="true"
    aria-labelledby="project-management-title" :width="detailOnly ? 1040 : 1160" :mask-closable="false" footer-hide
    @update:model-value="closeManagement" @keydown.tab="containFocus" @keydown.esc="closeDrawer">
    <template #header>
      <h1 id="project-management-title"><span class="workspace-sidebar-icon workspace-icon-settings" aria-hidden="true"></span>{{ detailOnly ? detail?.name : '项目空间管理' }}</h1>
      <button ref="closeButton" type="button" class="dialog-icon" aria-label="关闭项目空间管理" @click="closeManagement">
        <e-icon type="close" />
      </button>
    </template>
    <div v-if="panel" class="workspace-ui management-layout">
      <nav class="management-rail" aria-label="项目空间设置">
        <button v-if="!detailOnly" type="button" :aria-current="listView ? 'page' : undefined" @click="openList()">
          <e-icon type="folder" aria-hidden="true" />项目列表
        </button>
        <template v-if="detail">
          <p class="management-rail-label">项目设置</p>
          <button v-for="tab in tabs" :key="tab.id" type="button"
            :aria-current="panel.view === 'settings' && activeTab === tab.id ? 'page' : undefined"
            @click="navigate('settings', { tab: tab.id }, detail.id)">{{ tab.label }}</button>
        </template>
      </nav>
      <section class="management-main" aria-labelledby="management-view-title">
        <header class="management-view-header">
          <div>
            <nav v-if="detail && !detailOnly" class="management-crumb" aria-label="项目空间面包屑">
              <button type="button" @click="openList()">项目列表</button>
              <span aria-hidden="true">/</span>
              <span>{{ detail.name }}</span>
            </nav>
            <h2 id="management-view-title" ref="viewTitle" tabindex="-1">{{ viewTitleText }}</h2>
          </div>
          <div v-if="detail" class="management-actions">
            <e-tag v-if="!manager">只读</e-tag>
            <e-button v-if="returnTo.length" @click="back">返回</e-button>
            <e-button v-else-if="detailOnly || detail.id !== project?.id" @click="navigate('overview', {}, detail.id)">进入项目</e-button>
          </div>
        </header>
        <div ref="scroller" class="management-scroll">
          <WorkspaceView :panel="panel" :tab="activeTab" @navigate="navigate" />
        </div>
      </section>
    </div>
  </e-modal>
</template>

<script setup>
import { computed, defineAsyncComponent, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { canManage } from './demo'
import {
  enterWorkspace, activityPages, availableWorkspaces as projects, currentWorkspace as project, managementLocation, managementViews,
  openWorkspaceManagement, switchWorkspace, workspaceLocation, workspacePanel as panel, workspaceState
} from './workspaceNavigation'

const props = defineProps({ collapsed: Boolean, detailOnly: Boolean })
const { t } = useI18n()
const projectManagementLabel = computed(() => t('xaSidebar.projectManagement'))
const projectName = computed(() => project.value?.name || t('xaSidebar.noProjects'))
const WorkspaceView = defineAsyncComponent(() => import('./App.vue'))
const route = useRoute()
const router = useRouter()
const closeButton = ref(null)
const viewTitle = ref(null)
const scroller = ref(null)
const returnTo = ref([])
const listView = computed(() => panel.value?.view === 'projects')
const detail = computed(() => !listView.value && projects.value.find(item => item.id === panel.value?.projectId))
const manager = computed(() => !!detail.value && canManage(workspaceState.value, detail.value))
const tabs = computed(() => [
  { id: 'general', label: '基本信息' },
  { id: 'models', label: '模型权限' },
  { id: 'members', label: '成员与权限' },
  { id: 'budget', label: '预算' },
  { id: 'logs', label: '日志设置' }
])
const activeTab = computed(() => tabs.value.find(item => item.id === panel.value?.query.tab)?.id || 'general')
const viewTitles = { overview: '项目总览', keys: 'API Key 管理' }
const viewTitleText = computed(() => {
  if (listView.value) return '项目列表'
  if (panel.value?.view === 'settings') return tabs.value.find(tab => tab.id === activeTab.value)?.label
  return viewTitles[panel.value?.view]
})
const legacyRoute = computed(() => route.name === 'workspace' && managementViews.includes(route.params.view))
let previousFocus

function openList() {
  navigate('projects', {}, project.value?.id)
}
async function navigate(view, query, id) {
  if (props.detailOnly && view === 'projects') return closeManagement()
  if (props.detailOnly && (view === 'overview' || view === 'keys')) {
    closeManagement()
    return enterWorkspace(router, id, view, { scope: 'project' })
  }
  if (activityPages[view]) {
    if (id && id !== project.value?.id) await switchWorkspace(router, id)
    panel.value = null
    return router.push(workspaceLocation(view, id, query))
  }
  if (managementViews.includes(view) || view === 'models') returnTo.value = []
  else returnTo.value.push(panel.value)
  openWorkspaceManagement(view, id, query)
}
async function back() {
  panel.value = returnTo.value.pop()
}
function closeManagement() {
  panel.value = null
  if (legacyRoute.value) return router.replace({ name: 'welcome' })
  if (route.name === 'workspace' && project.value && !projects.value.some(item => item.id === route.params.workspaceId)) {
    return router.replace(workspaceLocation(route.params.view))
  }
}
watch(() => workspaceState.value.actorId, () => {
  if (panel.value) props.detailOnly ? closeManagement() : openList()
})
watch(() => !!panel.value, async open => {
  const app = document.getElementById('app')
  if (open) {
    previousFocus = document.activeElement
    app.inert = true
    await nextTick()
    closeButton.value?.focus()
  } else {
    app.inert = false
    returnTo.value = []
    previousFocus?.focus()
  }
}, { flush: 'post' })
watch(panel, (next, previous) => {
  if (!next || !previous) return
  scroller.value?.scrollTo(0, 0)
  if (!closeButton.value?.closest('[role="dialog"]')?.contains(document.activeElement)) viewTitle.value?.focus()
}, { flush: 'post' })
onBeforeUnmount(() => {
  document.getElementById('app').inert = false
  panel.value = null
})
watch(() => route.fullPath, () => {
  returnTo.value = []
  if (legacyRoute.value) openWorkspaceManagement(route.params.view, route.params.workspaceId, route.query)
  else panel.value = null
}, { immediate: true })

function containFocus(event) {
  const dialog = event.currentTarget
  const top = [...dialog.querySelectorAll('.workspace-overlay .haloe-modal, .haloe-drawer')]
    .findLast(node => node.getClientRects().length) || dialog
  const focusable = [...top.querySelectorAll('button:not(:disabled), a[href], input:not(:disabled), textarea:not(:disabled), select:not(:disabled), [tabindex="0"]')]
    .filter(node => node.tabIndex >= 0 && node.getClientRects().length)
  const first = focusable[0]
  const last = focusable.at(-1)
  const target = event.target
  if (!focusable.includes(target) || (event.shiftKey ? target === first : target === last)) {
    event.preventDefault()
    const next = event.shiftKey ? last : first
    next?.focus()
  }
}

function closeDrawer(event) {
  const close = event.currentTarget.querySelector('.haloe-drawer-wrap:not(.haloe-drawer-hidden) .haloe-drawer-close')
  if (!close) return
  event.stopPropagation()
  close.click()
}
</script>

<style lang="scss">
.project-management-modal.haloe-modal-wrap:not(.haloe-modal-hidden) {
  display: grid;
  grid-template: minmax(0, 1fr) / minmax(0, 1fr);
  place-items: center;
  padding: 24px;
  overflow: hidden;
}
.project-management-modal > .haloe-modal {
  top: auto;
  margin: 0;
  max-width: 100%;
  padding: 0;
}
.project-management-modal > .haloe-modal > .haloe-modal-content {
  position: relative;
  border-radius: var(--xa-card-radius);
  box-shadow: 0 24px 70px rgba(25, 36, 59, .22);
  overflow: hidden;
}
.project-management-modal > .haloe-modal > .haloe-modal-content > .haloe-modal-close { display: none; }
.project-management-modal > .haloe-modal > .haloe-modal-content > .haloe-modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 20px;
  min-height: 56px;
  border-color: #e1e5ee;
}
.project-management-modal > .haloe-modal > .haloe-modal-content > .haloe-modal-body { padding: 0; }
.project-management-modal #project-management-title {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0;
  font-size: var(--xa-title-size, 18px);
  font-weight: 600;
}
.project-management-modal #project-management-title .workspace-sidebar-icon { color: #5c6a87; }
.project-management-modal .dialog-icon,
.management-rail button,
.management-crumb button {
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
}
.project-management-modal .dialog-icon {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  color: #5c6a87;
  border-radius: 4px;
  font-size: 18px;
}
.project-management-modal .dialog-icon:hover { background: #f2f4f9; }
.management-layout {
  display: grid;
  grid-template-columns: 180px minmax(0, 1fr);
  height: min(720px, calc(100dvh - 106px));
  color: var(--workspace-text);
}
.management-rail {
  padding: 16px 12px;
  overflow: auto;
  background: var(--workspace-page);
  border-right: 1px solid var(--workspace-border);
}
.management-rail button {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 36px;
  border-radius: 8px;
  padding: 6px 10px;
  text-align: left;
}
.management-rail button + button { margin-top: 4px; }
.management-rail button:hover { background: #ebeff6; }
.management-rail button[aria-current] { color: var(--workspace-blue); background: #e5eeff; font-weight: 600; }
.management-rail-label { margin: 20px 10px 6px; font-size: var(--xa-helper-size); color: var(--workspace-muted); }
.management-main { display: flex; flex-direction: column; min-width: 0; min-height: 0; background: var(--workspace-panel); }
.management-view-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  padding: 22px 24px 14px;
}
.management-view-header h2 { margin: 0; font-size: 20px; line-height: 28px; font-weight: 600; }
.management-view-header h2:focus { outline: 0; }
.management-crumb, .management-actions { display: flex; align-items: center; gap: 8px; }
.management-crumb { margin-bottom: 5px; color: var(--workspace-muted); font-size: var(--xa-control-size); }
.management-crumb button { padding: 0; }
.management-crumb button:hover { color: var(--workspace-link); }
.management-scroll { flex: 1; min-height: 0; overflow: auto; overscroll-behavior: contain; }
.management-scroll .workspace-embedded { padding: 0 24px 24px; min-width: 0; }
.management-scroll .xa-list { padding: 0; }
.management-scroll .home-overview .xa-list { padding: 16px; }
.management-scroll .project-management .list-toolbar { flex-wrap: wrap; }
.project-management-modal .haloe-modal-mask,
.project-management-modal .haloe-drawer-mask,
.project-management-modal .haloe-drawer-wrap,
.project-management-modal .haloe-drawer,
.project-management-modal .workspace-overlay.haloe-modal-wrap { position: absolute; }
.project-management-modal .haloe-drawer { max-width: 100%; }
.project-management-modal .workspace-overlay.haloe-modal-wrap:not(.haloe-modal-hidden) {
  display: grid;
  grid-template: minmax(0, 1fr) / minmax(0, 1fr);
  place-items: center;
  padding: 16px;
}
.project-management-modal .workspace-overlay > .haloe-modal { top: auto; margin: 0; max-width: 100%; padding: 0; }
.project-management-modal .workspace-overlay > .haloe-modal > .haloe-modal-content {
  display: flex;
  flex-direction: column;
  max-height: calc(100dvh - 90px);
}
.project-management-modal .workspace-overlay > .haloe-modal > .haloe-modal-content > .haloe-modal-body { overflow: auto; }
@media (max-width: 740px) {
  .project-management-modal.haloe-modal-wrap:not(.haloe-modal-hidden) { padding: 12px; }
  .management-layout { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr); height: calc(100dvh - 82px); }
  .management-rail { display: flex; gap: 4px; padding: 8px 12px; border-right: 0; border-bottom: 1px solid var(--workspace-border); }
  .management-rail button { width: auto; flex: none; }
  .management-rail button + button { margin-top: 0; }
  .management-rail-label { display: none; }
  .management-view-header { padding: 14px 16px 12px; }
  .management-scroll .workspace-embedded { padding-inline: 16px; }
}
@media (max-width: 500px) {
  .management-scroll .project-facts,
  .management-scroll .budget-fields { grid-template-columns: minmax(0, 1fr); }
}
</style>
