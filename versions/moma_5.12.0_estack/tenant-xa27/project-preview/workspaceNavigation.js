import { computed, onMounted, onUnmounted, ref } from 'vue'
import { onBeforeRouteLeave, onBeforeRouteUpdate } from 'vue-router'
import { t } from '@/i18n'
import { isTenantMarketplaceRoute } from '@prototype/tenant-xa27-navigation.mjs'
import { accessibleProjects, ownsBusinessKey, projectRole } from './demo'
import { currentWorkspace as fetchWorkspace, marketRequest } from '../tenant-preview/live.js'
import { workspaceSnapshot } from './live-data.mjs'
import { runApprovalCommand } from '../tenant-preview/approvals.js'

export const workspaceState = ref({ projects: [], keys: [], records: [], enabled: {}, assigned: {} })
export const workspaceSession = ref(null)
export const customerType = computed(() => workspaceState.value.identity?.spaceId === 'personal' ? 'personal' : 'enterprise')
export const isEnterprise = computed(() => customerType.value === 'enterprise')
export const canViewGlobal = computed(() => isTenantAdmin.value)
export const isTenantAdmin = computed(() => workspaceState.value.isTenantAdmin === true)
export const canPlaceOrder = computed(() => !workspaceState.value.internal && (!isEnterprise.value || isTenantAdmin.value))
// 项目管理员也能回到一级控制台，只是不可见订购入口
export const isProjectAdmin = computed(() => isEnterprise.value &&
  !isTenantAdmin.value &&
  availableWorkspaces.value.some(project => projectRole(workspaceState.value, project) === 'admin'))
export const canEnterConsole = computed(() => !isEnterprise.value || isTenantAdmin.value || isProjectAdmin.value)
export const availableWorkspaces = computed(() => accessibleProjects(workspaceState.value))

const preferencesKey = () => `moma:xa27:${import.meta.env.BASE_URL}:${workspaceState.value.identity?.key}`
const projectFilterStorageKey = () => preferencesKey() + ':project-filter'

function normalizeProjectFilter(next) {
  const accessibleIds = availableWorkspaces.value.map(project => project.id)
  const picked = (Array.isArray(next) ? next : [next])
    .filter(id => typeof id === 'string' && accessibleIds.includes(id))
  const ids = [...new Set(picked)]
  return !ids.length || ids.length === accessibleIds.length ? 'all' : ids
}

function readProjectFilter() {
  try {
    const raw = sessionStorage.getItem(projectFilterStorageKey())
    if (!raw) return 'all'
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? normalizeProjectFilter(parsed) : 'all'
  } catch {
    return 'all'
  }
}

export const projectFilter = ref('all')

export const filteredProjects = computed(() => {
  if (projectFilter.value === 'all') return availableWorkspaces.value
  const selected = new Set(projectFilter.value)
  return availableWorkspaces.value.filter(project => selected.has(project.id))
})

export const projectFilterLabel = computed(() => {
  if (projectFilter.value === 'all') return t('xaSidebar.allProjects')
  const selected = filteredProjects.value
  if (selected.length === 1) return selected[0].name
  return t('xaSidebar.selectedProjects', { count: selected.length })
})

export function setProjectFilter(next) {
  const normalized = normalizeProjectFilter(next)
  projectFilter.value = normalized
  try { sessionStorage.setItem(projectFilterStorageKey(), JSON.stringify(normalized)) } catch { /* Current view keeps its selection. */ }
  return normalized
}

function ensureProjectFilterAccessible() {
  if (projectFilter.value === 'all') return
  const normalized = normalizeProjectFilter(projectFilter.value)
  if (normalized !== 'all' && normalized.length === projectFilter.value.length) return
  projectFilter.value = normalized
  setProjectFilter(normalized)
}

export const currentWorkspace = computed(() => {
  const active = availableWorkspaces.value.filter(project => project.status === '正常')
  return active.find(project => project.id === workspaceState.value.lastProject) || active[0]
})
// 二级（项目空间）侧栏 ProjectNav 挂载时置为 true、卸载后按路由回填；
// 一级控制台为 false，用量统计与调用日志跟随项目空间筛选。
const activityProjectScope = ref(false)

export function setActivityProjectScope(next) {
  activityProjectScope.value = !!next
}

export const activityProjectScopeActive = computed(() => activityProjectScope.value)

export const activityProjects = computed(() => activityProjectScope.value
  ? (currentWorkspace.value ? [currentWorkspace.value] : [])
  : filteredProjects.value)

export const activityScopeKey = computed(() => isEnterprise.value
  ? [currentWorkspace.value?.id, workspaceState.value.actorId, projectRole(workspaceState.value, currentWorkspace.value)].join('/')
  : 'personal')

// 一级态额外带上项目空间筛选，供用量统计与调用日志按筛选重建并重新取数。
export const activityDataKey = computed(() => activityProjectScope.value
  ? activityScopeKey.value
  : activityScopeKey.value + '/' + activityProjects.value.map(project => project.id).join(','))
export const workspaceMenuByPage = { overview: 'welcome', keys: 'apiKeyManage' }
export const workspacePagesByMenu = { apiKeyManage: 'keys' }
export const activityPages = { call: 'experienceCenter', usage: 'statisticsList', logs: 'callLog' }

export const managementViews = ['projects', 'settings']
export const workspacePanel = ref(null)
export const workspaceModelName = id => workspaceState.value.projectModelNames?.get(id) || id
export const currentWorkspaceVersion = () => ({
  key: workspaceState.value.identity?.key,
  revision: workspaceState.value.revision
})

export function initializeWorkspace(workspace, catalogue) {
  const changed = workspaceState.value.identity?.key !== workspace.identity?.key
  const previous = changed ? '' : workspaceState.value.lastProject
  workspaceState.value = workspaceSnapshot(workspace, previous)
  if (catalogue) workspaceSession.value = catalogue
  if (changed) {
    workspacePanel.value = null
    try { selectWorkspace(sessionStorage.getItem(preferencesKey() + ':project')) } catch { /* No browser preference. */ }
    projectFilter.value = readProjectFilter()
  } else ensureProjectFilterAccessible()
}

function selectWorkspace(id) {
  if (!workspaceState.value.projects.some(row => row.id === id && row.status === '正常')) return
  workspaceState.value.lastProject = id
  try { sessionStorage.setItem(preferencesKey() + ':project', id) } catch { /* Current view keeps its selection. */ }
}

export async function reloadWorkspace() {
  const previous = workspaceState.value.identity?.key
  const next = await fetchWorkspace()
  if (workspaceState.value.identity?.key === previous) initializeWorkspace(next)
}

let pendingCommand
let runningCommand = false
export async function workspaceCommand(action, data, version) {
  const current = currentWorkspaceVersion()
  if (!version?.key || current.key !== version.key) throw Error('当前使用空间已变化，请重新打开操作')
  if (current.revision !== version.revision) throw Error('数据已更新，请重新打开操作后再试')
  if (runningCommand) throw Error('上一项操作正在保存，请稍后重试')
  const body = { tenantId: workspaceState.value.identity.tenantId, expectedRevision: version.revision, action, data }
  const signature = JSON.stringify(body)
  if (pendingCommand?.signature !== signature) pendingCommand = { signature, id: crypto.randomUUID() }
  runningCommand = true
  try {
    const operationId = pendingCommand.id
    const result = await runApprovalCommand(approvalReason => {
      if (currentWorkspaceVersion().key !== version.key) throw Error('当前使用空间已变化，请重新打开操作')
      return marketRequest('commands', { ...body, operationId, approvalReason })
    })
    if (!result.approval && !result.cancelled) await reloadWorkspace()
    pendingCommand = undefined
    return result
  } catch (error) {
    if (error.status >= 400 && error.status < 500) pendingCommand = undefined
    if (error.status === 409) await reloadWorkspace().catch(() => {})
    throw error
  } finally {
    runningCommand = false
  }
}

export const updateWorkspaceProject = (projectId, type, input, version) =>
  workspaceCommand('projectUpdate', { projectId, type, input }, version)

export function useWorkspaceDraft(dirty) {
  const unload = event => {
    if (!dirty()) return
    event.preventDefault()
    event.returnValue = ''
  }
  onMounted(() => addEventListener('beforeunload', unload))
  onUnmounted(() => removeEventListener('beforeunload', unload))
  const confirmLeave = () => !dirty() || window.confirm('放弃未保存的修改？')
  onBeforeRouteLeave(confirmLeave)
  onBeforeRouteUpdate(confirmLeave)
}

export function openWorkspaceManagement(view = 'projects', projectId = currentWorkspace.value?.id, query = {}) {
  workspacePanel.value = view === 'models'
    ? { view: 'settings', projectId, query: { tab: 'models', modelTab: query.tab } }
    : { view, projectId, query }
}

export function workspaceLocation(view, workspaceId = workspaceState.value.lastProject, query = {}) {
  if (view === 'routes') {
    return {
      name: 'smartRouteList',
      query: isEnterprise.value ? { ...query, scope: 'project', workspaceId } : query
    }
  }
  if (view === 'keys' && !isEnterprise.value) return { name: 'apiKeyManage', query }
  if (activityPages[view]) {
    const { mode, key, model, ...filters } = query
    if (view === 'usage') {
      if (key) filters.key = key
      if (model) filters.model = workspaceModelName(model)
    }
    if (view === 'call' && model) filters.inferenceId = model
    if (!filters.scope && isEnterprise.value && workspaceId) {
      filters.scope = 'project'
      filters.workspaceId = workspaceId
    }
    return { name: activityPages[view], query: filters }
  }
  if (view === 'models') {
    const { tab, ...rest } = query
    query = { ...rest, tab: 'models', ...(tab ? { modelTab: tab } : {}) }
    view = 'settings'
  }
  const accessible = accessibleProjects(workspaceState.value)
  const project = accessible.find(item => item.id === workspaceId) ||
    accessible.find(item => item.id === workspaceState.value.lastProject) || accessible[0]
  return {
    name: 'workspace',
    params: { workspaceId: project?.id || 'no-project', view: project ? view : 'projects' },
    query
  }
}

export function managementLocation() {
  return workspaceLocation('projects')
}

export async function enterWorkspace(router, projectId, view = 'overview', query = {}) {
  if (!isEnterprise.value || !availableWorkspaces.value.some(project => project.id === projectId && project.status === '正常')) return
  const location = workspaceLocation(view, projectId, query)
  const path = router.resolve(location).fullPath
  const failure = await router.push(location)
  if (!failure && router.currentRoute.value.fullPath === path) selectWorkspace(projectId)
}

export function switchWorkspace(router, projectId) {
  if (!isEnterprise.value || currentWorkspace.value?.id === projectId ||
    !availableWorkspaces.value.some(project => project.id === projectId && project.status === '正常')) return
  const route = router.currentRoute.value
  if (route.name === 'workspace') {
    const view = managementViews.includes(route.params.view) ? 'overview' : route.params.view
    return enterWorkspace(router, projectId, view, route.query.scope === 'project' ? { scope: 'project' } : {})
  }
  if (route.query.scope === 'project') {
    const query = { ...route.query, workspaceId: projectId }
    // These deep links point to records or selections belonging to the previous project.
    for (const field of ['key', 'model', 'request', 'editKey', 'inferenceId', 'chaGroupName']) delete query[field]
    if (route.name === 'smartRouteDetail') {
      return router.replace({ name: 'smartRouteList', query: { scope: 'project', workspaceId: projectId } })
    }
    return router.replace({ path: route.path, query, hash: route.hash })
  }
  selectWorkspace(projectId)
}

export function backToGlobal(router) {
  return router.push({ name: 'welcome' })
}

export function goProjectNav(router, projectId, view = 'overview') {
  return enterWorkspace(router, projectId, view)
}

function enterpriseAccountRedirect(route) {
  const state = workspaceState.value
  const tenantAdmin = isTenantAdmin.value
  if (route.name === 'workspaceOrder' && !isTenantAdmin.value) return { name: 'welcome' }
  if (route.name === 'welcome' && !canEnterConsole.value) return workspaceLocation('overview', undefined, route.query)
  if (route.name === 'quotaCreate') {
    const key = state.keys.find(item => !item.deletedAt && item.id === route.query.id)
    if (key || !tenantAdmin) {
      const project = state.projects.find(item => item.id === state.lastProject)
      return workspaceLocation('keys', undefined,
        key?.projectId === project?.id && projectRole(state, project) && ownsBusinessKey(state, key) ? { editKey: key.id } : {})
    }
  }
  if (route.name === 'apiKeyManage') return workspaceLocation('keys')
  if (tenantAdmin || route.name === 'workspace') return
  if (route.name === 'quotaList') return workspaceLocation('keys')
  const projectRouteList = route.name === 'smartRouteList' && route.query.scope === 'project'
  if (route.name === 'tokenPlanApiKey' || (!projectRouteList && route.matched.some(record => record.name === 'smartRoute'))) {
    return workspaceLocation('overview')
  }
}

export function registerWorkspaceRoutes(router) {
  const smartRouteList = router.getRoutes().find(record => record.name === 'smartRouteList')
  smartRouteList.meta.previewCanManageSmartRoutes = () => !isEnterprise.value || isTenantAdmin.value
  router.addRoute('consoleIndex', {
    path: 'approvals',
    name: 'tenantApprovals',
    component: () => import('./TenantApprovals.vue')
  })
  router.addRoute('consoleIndex', {
    path: 'systemSettings/approvals',
    name: 'tenantApprovalSettings',
    component: () => import('./TenantApprovals.vue')
  })
  router.addRoute('consoleIndex', {
    path: 'welcome',
    name: 'welcome',
    component: () => import('./GlobalHome.vue')
  })
  router.addRoute('consoleIndex', {
    path: 'experienceCenter',
    name: 'experienceCenter',
    component: () => import('./CallWorkbench.vue')
  })
  router.addRoute('consoleIndex', {
    path: 'project/:workspaceId/:view(overview|models|call|keys|usage|logs|projects|settings)',
    name: 'workspace',
    component: () => import('./App.vue')
  })
  router.addRoute({
    path: '/order/project/:workspaceId',
    name: 'workspaceOrder',
    component: () => import('@/views/static/serviceOrder/index.vue'),
    props: to => ({ project: availableWorkspaces.value.find(project => project.id === to.params.workspaceId) })
  })
  // 二级态以进入项目空间的侧栏为准；直接通过 URL 打开统计页时按路由回填。
  const projectScopeRoute = to => Boolean(to) && (to.query.scope === 'project' ||
    (to.name === 'workspace' && to.query.scope !== 'space'))
  router.afterEach((to, _from, failure) => {
    if (failure) return
    const projectId = to.name === 'workspace' && !managementViews.includes(to.params.view) ? to.params.workspaceId :
      to.query.scope === 'project' ? to.query.workspaceId : null
    if (projectId && projectId !== currentWorkspace.value?.id && isEnterprise.value) {
      selectWorkspace(projectId)
    }
    setActivityProjectScope(projectScopeRoute(to))
  })
  setActivityProjectScope(projectScopeRoute(router.currentRoute.value))
  router.beforeEach((to, from) => {
    if (to.name === 'modelRanking') {
      const { scope, workspaceId, projectId, project, ...query } = to.query
      if (scope === 'space' && workspaceId === undefined && projectId === undefined && project === undefined) return
      return { path: to.path, query: { ...query, scope: 'space' }, hash: to.hash }
    }
    if ((to.matched.some(record => record.name === 'orderManage' || record.name === 'order') || to.name === 'workspaceOrder') &&
      !canPlaceOrder.value) return { name: 'welcome' }
    if (to.name === 'workspaceOrder') {
      return availableWorkspaces.value.some(project => project.id === to.params.workspaceId && project.status === '正常')
        ? undefined : { name: 'welcome' }
    }
    const state = workspaceState.value
    if (!isEnterprise.value) {
      if (['tenantApprovals', 'tenantApprovalSettings'].includes(to.name)) return { name: 'welcome' }
      if (to.name === 'workspace' || to.query.scope === 'global') return { name: 'welcome' }
      if (to.name === 'quotaCreate' && state.keys.some(key => key.id === to.query.id)) return { name: 'quotaList' }
      if (to.query.scope === 'project') {
        const { scope, workspaceId, ...query } = to.query
        return { path: to.path, query, hash: to.hash }
      }
      return
    }
    if (isTenantMarketplaceRoute(to.name) && currentWorkspace.value && to.query.scope !== 'project') {
      return { path:to.path, query:{...to.query, scope:'project', workspaceId:currentWorkspace.value.id}, hash:to.hash }
    }
    const scopeProject = to.query.scope === 'project' ? to.query.workspaceId : null
    if (scopeProject && !availableWorkspaces.value.some(project => project.id === scopeProject && project.status === '正常')) return { name: 'welcome' }
    if (to.query.scope === 'global') return { path: to.path, query: { ...to.query, scope: 'space' }, hash: to.hash }
    if (to.query.scope === 'project' && !scopeProject && currentWorkspace.value?.id && to.name !== 'workspace') {
      return { path: to.path, query: { ...to.query, workspaceId: currentWorkspace.value.id }, hash: to.hash }
    }
    if (to.name !== 'workspace' && to.name !== 'welcome' &&
      to.matched.some(record => record.name === 'consoleIndex') && !to.query.scope) {
      if (!projectScopeRoute(from)) return { path: to.path, query: { ...to.query, scope: 'space' }, hash: to.hash }
      return { name: to.name, params: to.params, hash: to.hash,
        query: { ...to.query, scope: 'project', workspaceId: currentWorkspace.value?.id } }
    }
    if (to.name === 'workspace' && activityPages[to.params.view]) {
      const { workspaceId, view } = to.params
      if (!availableWorkspaces.value.some(project => project.id === workspaceId && project.status === '正常')) return { name: 'welcome' }
      return workspaceLocation(view, workspaceId, to.query)
    }
    const accountRedirect = enterpriseAccountRedirect(to)
    if (accountRedirect) return accountRedirect
    if (to.name !== 'workspace') return
    const { view, workspaceId } = to.params
    const accessible = accessibleProjects(state)
    if (view === 'projects') return
    if (view === 'keys' && to.query.scope === 'space') return
    const project = accessible.find(item => item.id === workspaceId)
    if (!project) {
      return view === 'settings' || view === 'models' ? managementLocation() : workspaceLocation('overview')
    }
    if (view === 'models') return workspaceLocation('models', workspaceId, to.query)
    if (view === 'settings' && to.query.tab === 'audit') {
      return workspaceLocation('settings', workspaceId, { ...to.query, tab: 'general' })
    }
    if (!managementViews.includes(view) && project.status !== '正常') return { name: 'welcome' }
  })
}
