<template>
  <header class="moma-header-frame xa-preview-header">
    <a class="moma-header-brand" href="/" :aria-label="brandName">
      <img class="moma-header-logo" :src="brand?.logo || PLATFORM_LOGO" alt="" @error="restoreLogo" />
      <span class="moma-header-name">
        <span>{{ brandName }}</span>
        <small v-if="brandName === PLATFORM_NAME" lang="en">{{ PLATFORM_EN_NAME }}</small>
      </span>
    </a>
    <nav class="moma-header-nav" :lang="english ? 'en' : 'zh-CN'" :aria-label="english ? 'Platform navigation' : '平台导航'">
      <template v-for="item in platformLinks" :key="item.id">
        <RouterLink v-if="['market', 'ranking', 'console'].includes(item.id)" :to="item.href.split('#')[1]" custom v-slot="{ navigate }">
          <a :data-entry="item.id" :href="item.href" :aria-current="item.current ? 'page' : undefined" @click="navigate">{{ item.label }}</a>
        </RouterLink>
        <a v-else :data-entry="item.id" :href="item.href">{{ item.label }}</a>
      </template>
    </nav>
    <div class="moma-header-controls xa-header-controls">
      <a v-if="!workspaceState.identity && !workbenchAccount" class="moma-login" :href="loginLocation(tenantBase + '#' + route.fullPath)">{{ english ? 'Sign in' : '登录' }}</a>
      <PlatformNotifications v-if="workspaceState.identity" :english="english" />
      <PlatformAccountMenu v-if="workspaceState.identity" :english="english" :spaces="spaces" :switching="switching"
        :approval-route="approvalRoute" :approval-settings="canManageApprovals" :pending-count="pendingCount"
        @switch-space="switchSpace" />
    </div>
    <ApprovalRequestDialog />
  </header>
</template>

<script setup>
import { computed, getCurrentInstance, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { displayLabel } from '@prototype/display-label.mjs'
import { useI18n } from 'vue-i18n'
import '../../../../portal/styles/platform-header.css'
import { API_PREFIX } from '../../api-path.js'
import { appBase } from '../../src/prototype-ui.mjs'
import { PLATFORM_EN_NAME, PLATFORM_LOGO, PLATFORM_NAME, platformNavigation } from '../../src/platform-navigation.mjs'
import { isTenantMarketplaceRoute } from '../../src/tenant-xa27-navigation.mjs'
import { workspaceSession, workspaceState } from './workspaceNavigation'
import { loginLocation, marketRequest, tenantBase } from '../tenant-preview/live.js'
import PlatformAccountMenu from './PlatformAccountMenu.vue'
import PlatformNotifications from './PlatformNotifications.vue'
import ApprovalRequestDialog from './ApprovalRequestDialog.vue'
import { approvalRequest, approvalsChanged, approvalStatuses, closeApprovalPrompt, executionStatuses, tenantApprovals } from '../tenant-preview/approvals.js'

const props = defineProps({ brand: Object })
function restoreLogo(event) {
  const image = event.currentTarget
  if (image.getAttribute('src') !== PLATFORM_LOGO) image.src = PLATFORM_LOGO
}

const route = useRoute()
const { locale } = useI18n({ useScope: 'global' })
const english = computed(() => locale.value === 'en-US')
const { proxy } = getCurrentInstance()
const brandName = computed(() => props.brand?.userConsoleName || PLATFORM_NAME)
const isRanking = computed(() => route.name === 'modelRanking')
const workbenchAccount = ref(null)
const platformLinks = computed(() => {
  const active = isRanking.value ? 'ranking' : isTenantMarketplaceRoute(route.name) ? 'market' : 'console'
  return platformNavigation(active, {
    english: english.value,
    canAccessWorkbench: Boolean(workbenchAccount.value),
    workbenchRole: workbenchAccount.value?.role
  })
})
const spaces = computed(() => workspaceSession.value?.spaces || [])
const switching = ref(false)
let workbenchSessionRequest
let approvalController
let approvalPoll
let previouslySeen
const pendingCount = computed(() => tenantApprovals.value?.pendingCount || 0)
const canManageApprovals = computed(() => tenantApprovals.value?.canManage === true)
const hasApprovalHistory = computed(() => Boolean(tenantApprovals.value?.records?.length))
const showApprovals = computed(() => Boolean(pendingCount.value || tenantApprovals.value?.available?.length ||
  tenantApprovals.value?.records?.some(row => row.mine && (row.approvalStatus === 'pending' ||
    (row.approvalStatus === 'approved' && ['ready', 'running'].includes(row.executionStatus))))))
const approvalRoute = computed(() => showApprovals.value || hasApprovalHistory.value
  ? { name: 'tenantApprovals', query: { scope: 'space', tab: pendingCount.value ? 'review' : 'mine' } }
  : null)
async function refreshApprovals(quiet = false) {
  if (document.hidden || !workspaceState.value.identity?.key || workspaceState.value.identity?.spaceId === 'personal') return
  approvalController?.abort()
  const controller = approvalController = new AbortController()
  try {
    const data = await approvalRequest(undefined, { signal: controller.signal })
    if (controller.signal.aborted) return
    const previous = previouslySeen
    const records = data.records || []
    previouslySeen = new Map(records.map(row => [row.id, row]))
    tenantApprovals.value = data
    if (!previous || quiet) return
    const changed = records.find(row => {
      const last = previous.get(row.id)
      return (row.canApprove && !last?.canApprove) || (row.canApply && !last?.canApply) ||
        (row.mine && last && (row.approvalStatus !== last.approvalStatus || row.executionStatus !== last.executionStatus))
    })
    if (changed) {
      const last = previous.get(changed.id)
      const status = changed.canApprove && !last?.canApprove ? '待你审批' : changed.canApply && !last?.canApply ? '待你确认生效' :
        changed.executionStatus !== last?.executionStatus && changed.executionStatus !== 'none'
          ? executionStatuses[changed.executionStatus]?.[0] : approvalStatuses[changed.approvalStatus]?.[0]
      if (status) proxy.$Message.info(displayLabel(changed.title, status, english.value))
    }
  } catch {
    // Unavailable approval data does not interfere with the existing console.
  }
}
watch(() => workspaceState.value.identity?.key, () => {
  closeApprovalPrompt()
  approvalController?.abort()
  tenantApprovals.value = null
  previouslySeen = undefined
  void refreshApprovals(true)
}, { immediate: true })

const refreshApprovalNotices = () => void refreshApprovals()
const refreshApprovalAfterWrite = () => void refreshApprovals(true)

async function refreshWorkbenchAccount() {
  if (document.hidden || workbenchSessionRequest) return
  const request = new AbortController()
  workbenchSessionRequest = request
  try {
    const response = await fetch(API_PREFIX + '/auth/me', { cache: 'no-store', signal: request.signal })
    const { account } = response.ok ? await response.json() : {}
    if (!request.signal.aborted) workbenchAccount.value = account?.id ? account : null
  } catch {
    if (!request.signal.aborted) workbenchAccount.value = null
  } finally {
    if (workbenchSessionRequest === request) workbenchSessionRequest = null
  }
}

function cancelWorkbenchSessionRequest() {
  workbenchSessionRequest?.abort()
  workbenchSessionRequest = null
}

function handleWorkbenchVisibility() {
  if (document.hidden) cancelWorkbenchSessionRequest()
  else {
    void refreshWorkbenchAccount()
    refreshApprovalNotices()
  }
}

onMounted(() => {
  void refreshWorkbenchAccount()
  window.addEventListener('focus', refreshWorkbenchAccount)
  window.addEventListener('focus', refreshApprovalNotices)
  window.addEventListener(approvalsChanged, refreshApprovalAfterWrite)
  if (workspaceState.value.identity) approvalPoll = window.setInterval(refreshApprovalNotices, 30000)
  document.addEventListener('visibilitychange', handleWorkbenchVisibility)
})

onBeforeUnmount(() => {
  window.removeEventListener('focus', refreshWorkbenchAccount)
  window.removeEventListener('focus', refreshApprovalNotices)
  window.removeEventListener(approvalsChanged, refreshApprovalAfterWrite)
  window.clearInterval(approvalPoll)
  approvalController?.abort()
  document.removeEventListener('visibilitychange', handleWorkbenchVisibility)
  cancelWorkbenchSessionRequest()
})

async function switchSpace(id) {
  if (switching.value || id === workspaceState.value.identity?.tenantId || !spaces.value.some(space => space.id === id)) return
  switching.value = true
  try {
    await marketRequest('switch', { tenantId: id })
    window.location.assign(appBase + '?page=home')
  } catch (error) {
    proxy.$Message.error(error.message)
  } finally {
    switching.value = false
  }
}
</script>
