<template>
  <span v-if="showLabel" class="xa-activity-scope" :title="label">{{ label }}</span>
  <div v-else-if="showFilter" class="xa-activity-filter">
    <button ref="filterTrigger" class="xa-activity-filter__trigger" :class="{ open: filterOpen }" type="button"
      title="项目空间筛选" :aria-expanded="filterOpen ? 'true' : 'false'" aria-haspopup="dialog" @click="toggleFilter">
      <span class="xa-activity-filter__label" :title="projectFilterLabel">{{ projectFilterLabel }}</span>
      <svg class="xa-activity-filter__arrow" viewBox="0 0 24 24" aria-hidden="true">
        <path d="m6.5 9.5 5.5 5.5 5.5-5.5" />
      </svg>
    </button>
  </div>

  <Teleport to="body">
    <div v-if="filterOpen" ref="filterPanel" class="xa-activity-filter-panel" :style="panelStyle" role="dialog"
      aria-label="项目空间筛选">
      <button class="xa-activity-filter-option" :class="{ checked: draftAllSelected }" type="button"
        @click="selectAllProjects">
        <span class="xa-activity-filter-check" aria-hidden="true"></span>
        <span class="xa-activity-filter-name">全部项目空间</span>
      </button>
      <div class="xa-activity-filter-divider"></div>
      <button v-for="project in availableWorkspaces" :key="project.id" class="xa-activity-filter-option"
        :class="{ checked: draftIds.includes(project.id) }" type="button" @click="toggleProject(project.id)">
        <span class="xa-activity-filter-check" aria-hidden="true"></span>
        <span class="xa-activity-filter-name" :title="project.name">{{ project.name }}</span>
      </button>
      <p v-if="!availableWorkspaces.length" class="xa-activity-filter-empty">暂无可访问的项目空间</p>
      <div class="xa-activity-filter-footer">
        <button class="xa-activity-filter-done" type="button" @click="applyFilter">完成</button>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { canManage } from './demo'
import {
  activityProjectScopeActive, availableWorkspaces, currentWorkspace, isEnterprise,
  projectFilter, projectFilterLabel, setProjectFilter, workspaceState
} from './workspaceNavigation'

const { t } = useI18n()
const route = useRoute()

// 一级态（全局控制台）用项目空间筛选；二级态（项目空间侧栏）固定当前项目。
const inProjectScope = computed(() => activityProjectScopeActive.value ||
  route.name === 'workspace' || route.query.scope === 'project')

// 用量统计与调用日志才跟随项目筛选；模型体验等其他一级页面仍只显示当前项目范围。
const filterableRoute = computed(() => ['welcome', 'statisticsList', 'callLog', 'callLogs'].includes(route.name))
const showFilter = computed(() => isEnterprise.value && filterableRoute.value && !inProjectScope.value)
const showLabel = computed(() => isEnterprise.value && (inProjectScope.value || !filterableRoute.value))

const label = computed(() => {
  const project = currentWorkspace.value
  if (!project) return t('xaSidebar.noProjects')
  // 二级项目空间统一只看本人记录；一级按角色区分项目记录/本人记录。
  const scope = !inProjectScope.value && canManage(workspaceState.value, project) ? 'projectRecords' : 'ownRecords'
  return t('xaActivity.projectScope', { name: project.name, scope: t('xaActivity.' + scope) })
})

const filterOpen = ref(false)
const filterTrigger = ref(null)
const filterPanel = ref(null)
const panelStyle = ref({})
const draftIds = ref([])
const selectedProjectIds = computed(() => projectFilter.value === 'all'
  ? availableWorkspaces.value.map(project => project.id)
  : projectFilter.value)
const draftAllSelected = computed(() => {
  const ids = availableWorkspaces.value.map(project => project.id)
  return ids.length > 0 && ids.every(id => draftIds.value.includes(id))
})

function positionPanel() {
  const trigger = filterTrigger.value
  if (!trigger) return
  const rect = trigger.getBoundingClientRect()
  const width = 208
  const left = Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8))
  panelStyle.value = { left: left + 'px', top: rect.bottom + 4 + 'px', width: width + 'px' }
}

function toggleFilter() {
  if (filterOpen.value) {
    filterOpen.value = false
    return
  }
  draftIds.value = selectedProjectIds.value.slice()
  positionPanel()
  filterOpen.value = true
}

function closeFilter() {
  filterOpen.value = false
}

function selectAllProjects() {
  draftIds.value = availableWorkspaces.value.map(project => project.id)
}

function toggleProject(id) {
  const current = draftIds.value
  const total = availableWorkspaces.value.length
  if (draftAllSelected.value || (total > 0 && current.length === total)) {
    draftIds.value = [id]
    return
  }
  draftIds.value = current.includes(id) ? current.filter(item => item !== id) : [...current, id]
}

// 点“完成”才应用筛选：应用会重建统计页以重新拉取数据，避免勾选过程中列表被重置。
function applyFilter() {
  setProjectFilter(draftIds.value)
  filterOpen.value = false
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
</script>

<style scoped>
.xa-activity-scope {
  display: inline-block;
  max-width: 100%;
  color: #434f67;
  font-size: 13px;
  line-height: 20px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.xa-activity-filter {
  display: inline-flex;
  align-items: center;
}

.xa-activity-filter__trigger {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  max-width: 160px;
  padding: 0 8px;
  border: 1px solid #e1e4ec;
  border-radius: 4px;
  background: #fff;
  color: #3c4257;
  font: inherit;
  font-size: 12px;
  text-align: left;
  cursor: pointer;
  user-select: none;
  transition: background .15s ease, border-color .15s ease, color .15s ease;
}

.xa-activity-filter__trigger:hover { background: #f3f5fb; }
.xa-activity-filter__trigger.open { border-color: #c9d9ff; color: #1a6aff; }

.xa-activity-filter__label {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.xa-activity-filter__arrow {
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

.xa-activity-filter__trigger.open .xa-activity-filter__arrow { transform: rotate(180deg); }

.xa-activity-filter-panel {
  position: fixed;
  z-index: 3001;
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

.xa-activity-filter-option {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 30px;
  padding: 0 8px;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: #3c4257;
  font: inherit;
  font-size: 12px;
  text-align: left;
  cursor: pointer;
  user-select: none;
}

.xa-activity-filter-option:hover { background: #f3f5fb; }
.xa-activity-filter-option.checked { color: #1a6aff; }

.xa-activity-filter-check {
  position: relative;
  flex: 0 0 14px;
  width: 14px;
  height: 14px;
  box-sizing: border-box;
  border: 1px solid #c9cdd8;
  border-radius: 3px;
  background: #fff;
}

.xa-activity-filter-option.checked .xa-activity-filter-check { border-color: #1a6aff; background: #1a6aff; }

.xa-activity-filter-option.checked .xa-activity-filter-check::after {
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

.xa-activity-filter-name {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.xa-activity-filter-divider {
  height: 1px;
  margin: 4px 4px;
  background: #eaebee;
}

.xa-activity-filter-empty {
  margin: 0;
  padding: 14px 8px;
  text-align: center;
  font-size: 12px;
  color: #8586a7;
}

.xa-activity-filter-footer {
  display: flex;
  justify-content: flex-end;
  padding: 6px 4px 2px;
  margin-top: 2px;
  border-top: 1px solid #eaebee;
}

.xa-activity-filter-done {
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

.xa-activity-filter-done:hover { background: #1457d6; }
</style>
