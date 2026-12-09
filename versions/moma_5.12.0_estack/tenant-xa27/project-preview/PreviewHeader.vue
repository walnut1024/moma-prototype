<template>
  <header class="xa-preview-header">
    <a class="xa-preview-brand" href="/" :aria-label="brandName">
      <span class="xa-preview-brand-mark"><img :src="brand?.logo || xionganLogo" alt="" @error="restoreLogo" /></span>
      <span>{{ brandName }}</span>
    </a>
    <nav class="xa-platform-nav" :aria-label="english ? 'Platform navigation' : '平台导航'">
      <template v-for="item in platformLinks" :key="item.id">
        <RouterLink v-if="item.id === 'market' || item.id === 'console'" :to="item.href.split('#')[1]" custom v-slot="{ navigate }">
          <a :href="item.href" :aria-current="item.current ? 'page' : undefined" @click="navigate">{{ item.label }}</a>
        </RouterLink>
        <a v-else :href="item.href">{{ item.label }}</a>
      </template>
    </nav>
    <div class="xa-header-controls">
      <nav class="xa-edition-switch" aria-label="版本切换">
        <template v-for="[href, name] in editions" :key="href">
          <span v-if="href === base" aria-current="true">{{ name }}</span>
          <a v-else :href="href + 'tenant/#' + route.fullPath">{{ name }}</a>
        </template>
      </nav>
      <label v-if="spaces.length > 1" class="xa-customer-switch">
        <span>{{ spaceLabel }}</span>
        <e-select :model-value="workspaceState.identity.tenantId" size="small" transfer :aria-label="spaceLabel" :disabled="switching"
          @on-change="switchSpace">
          <e-option v-for="space in spaces" :key="space.id" :value="space.id" :label="space.name" />
        </e-select>
      </label>
      <label v-if="workspaceState.canManageOrganization" class="xa-customer-switch xa-identity-switch">
        <span>{{ accountLabel }}</span>
        <e-select :placeholder="workspaceState.identity?.name || accountLabel" size="small" transfer
          :aria-label="accountLabel" @on-change="openAccountPage">
          <e-option value="account-certification">{{ accountLabel }}</e-option>
          <e-option value="organization-members">{{ $t('xaSidebar.organizationMembers') }}</e-option>
        </e-select>
      </label>
      <a v-else class="xa-account-link" :href="base + '?page=account-certification'">{{ accountLabel }}</a>
    </div>
  </header>
</template>

<script setup>
import { computed, getCurrentInstance, onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import xionganLogo from '../logos/xiongan-logo.png'
import { API_PREFIX } from '../../api-path.js'
import { DEMO_BASE, PLANNING_BASE } from '../../src/prototype-ui.mjs'
import { PLATFORM_NAME, platformNavigation } from '../../src/platform-navigation.mjs'
import { tenantXa27EditionBase } from '../../src/tenant-xa27-navigation.mjs'
import { workspaceSession, workspaceState } from './workspaceNavigation'
import { marketRequest } from '../tenant-preview/live.js'

const props = defineProps({ brand: Object })
function restoreLogo(event) {
  const image = event.currentTarget
  if (image.getAttribute('src') !== xionganLogo) image.src = xionganLogo
}

const route = useRoute()
const { locale } = useI18n({ useScope: 'global' })
const english = computed(() => locale.value === 'en-US')
const accountLabel = computed(() => english.value ? 'Account' : '账户管理')
const spaceLabel = computed(() => english.value ? 'Workspace' : '使用空间')
const { proxy } = getCurrentInstance()
const base = tenantXa27EditionBase(window.location.pathname)
const editions = [[PLANNING_BASE, '规划版'], [DEMO_BASE, '演示版']]
const brandName = computed(() => props.brand?.userConsoleName || PLATFORM_NAME)
const marketRoutes = ['modelSquareList', 'modelSquareDetails', 'modelDetail', 'modelRanking']
const workbenchAccount = ref(null)
const platformLinks = computed(() => platformNavigation(base, marketRoutes.includes(route.name) ? 'market' : 'console', {
  english: english.value,
  canAccessWorkbench: Boolean(workbenchAccount.value),
  workbenchRole: workbenchAccount.value?.role
}))
const spaces = computed(() => workspaceSession.value?.spaces || [])
const switching = ref(false)
let workbenchSessionRequest

function openAccountPage(page) {
  if (page === 'account-certification' || (page === 'organization-members' && workspaceState.value.canManageOrganization)) {
    window.location.assign(base + '?page=' + page)
  }
}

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
  else void refreshWorkbenchAccount()
}

onMounted(() => {
  void refreshWorkbenchAccount()
  window.addEventListener('focus', refreshWorkbenchAccount)
  document.addEventListener('visibilitychange', handleWorkbenchVisibility)
})

onBeforeUnmount(() => {
  window.removeEventListener('focus', refreshWorkbenchAccount)
  document.removeEventListener('visibilitychange', handleWorkbenchVisibility)
  cancelWorkbenchSessionRequest()
})

async function switchSpace(id) {
  if (switching.value || id === workspaceState.value.identity?.tenantId || !spaces.value.some(space => space.id === id)) return
  switching.value = true
  try {
    await marketRequest('switch', { tenantId: id })
    window.location.assign(base + '?page=home')
  } catch (error) {
    proxy.$Message.error(error.message)
  } finally {
    switching.value = false
  }
}
</script>
