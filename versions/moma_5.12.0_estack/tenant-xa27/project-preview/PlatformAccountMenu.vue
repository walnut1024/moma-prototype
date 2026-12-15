<template>
  <e-dropdown class="platform-account" trigger="custom" placement="bottom-end"
    :visible="open" :transfer="false" events-enabled
    @on-clickoutside="close" @keydown.esc="dismiss">
    <button ref="trigger" class="moma-account-trigger" type="button" :title="name"
      :aria-label="(english ? 'Account menu, ' : '账户菜单，') + name"
      :aria-expanded="open" :aria-controls="panelId" @click="open ? close() : open = true">
      <span class="moma-account-avatar" aria-hidden="true">{{ initial }}</span>
      <span class="moma-account-name">{{ name }}</span>
      <e-icon type="chevron-down" :size="12" aria-hidden="true" />
    </button>
    <template #list>
      <div :id="panelId" class="moma-account-panel" :aria-label="english ? 'Account menu' : '账户菜单'">
        <template v-if="choosingSpace">
          <div class="space-heading">
            <button ref="spaceBack" type="button" class="space-back"
              :aria-label="english ? 'Back to account menu' : '返回账户菜单'" @click="showAccount">
              <e-icon type="chevron-left" :size="16" aria-hidden="true" />
            </button>
            <strong>{{ english ? 'Switch workspace' : '切换使用空间' }}</strong>
          </div>
          <div class="moma-account-actions">
            <button v-for="space in spaces" :key="space.id" type="button" class="space-option"
              :aria-current="space.id === activeSpaceId || undefined"
              :disabled="switching || space.id === activeSpaceId" @click="$emit('switch-space', space.id)">
              <span class="moma-account-copy">
                <strong>{{ spaceName(space) }}</strong>
                <small class="moma-account-meta">{{ space.type === '个人' ? (english ? 'Personal workspace' : '仅自己可访问') : spaceRole(space.role) }}</small>
              </span>
              <span v-if="space.id === activeSpaceId" class="space-check">
                <span aria-hidden="true">✓</span>
                <span class="account-visually-hidden">{{ english ? 'Current workspace' : '当前空间' }}</span>
              </span>
            </button>
          </div>
        </template>
        <template v-else>
          <div class="moma-account-identity">
            <span class="moma-account-avatar" aria-hidden="true">{{ initial }}</span>
            <div>
              <strong>{{ name }}</strong>
              <span v-if="identityDetail" class="moma-account-meta">{{ identityDetail }}</span>
            </div>
          </div>
          <button v-if="spaces.length > 1" ref="spaceTrigger" class="moma-account-space" type="button"
            :disabled="signingOut || switching" @click="showSpaces">
            <span class="space-tile"><e-icon type="folder" :size="16" aria-hidden="true" /></span>
            <span class="moma-account-copy">
              <small class="moma-account-meta">{{ english ? 'Switch workspace' : '切换使用空间' }}</small>
              <strong>{{ currentSpaceName }}</strong>
            </span>
            <e-icon type="chevron-right" :size="14" aria-hidden="true" />
          </button>
          <div v-else-if="currentSpaceName" class="moma-account-space">
            <span class="space-tile"><e-icon type="folder" :size="16" aria-hidden="true" /></span>
            <span class="moma-account-copy">
              <small class="moma-account-meta">{{ english ? 'Workspace' : '使用空间' }}</small>
              <strong>{{ currentSpaceName }}</strong>
            </span>
          </div>
          <nav class="moma-account-actions" :aria-label="english ? 'Account shortcuts' : '账号快捷入口'">
            <a :href="appBase + '?page=account-certification'">{{ english ? 'Account center' : '账号中心' }}</a>
            <RouterLink v-if="approvalRoute" :to="approvalRoute" @click="close">
              {{ english ? 'Approval center' : '审批中心' }}
              <span v-if="pendingCount" class="approval-count"
                :aria-label="english ? pendingCount + ' pending' : pendingCount + ' 项待办'">{{ pendingCount }}</span>
            </RouterLink>
            <RouterLink v-if="isTenantAdmin || currentWorkspace" :to="usageRoute" @click="close">
              {{ english ? 'Usage and costs' : '用量与费用' }}
            </RouterLink>
            <template v-if="workspaceState.canManageOrganization">
              <button v-if="workspaceState.sampleOrganization" type="button" @click="preview('organization')">{{ english ? 'Organization' : '企业中心' }}</button>
              <a v-else :href="appBase + '?page=organization-members'">{{ english ? 'Organization' : '企业中心' }}</a>
            </template>
            <RouterLink v-if="approvalSettings" :to="{ name: 'tenantApprovalSettings', query: { scope: 'space' } }" @click="close">
              {{ english ? 'Approval settings' : '审批设置' }}
            </RouterLink>
          </nav>
          <div class="moma-account-footer">
            <button type="button" :disabled="signingOut || switching" @click="signOut">
              {{ english ? 'Sign out' : '退出登录' }}
            </button>
            <p v-if="signOutError" role="alert">{{ signOutError }}</p>
          </div>
        </template>
      </div>
    </template>
  </e-dropdown>
  <SampleOrganization v-if="workspaceState.sampleOrganization" :page="samplePage" @close="samplePage = ''" />
</template>

<script setup>
import { computed, nextTick, ref, useId } from 'vue'
import { RouterLink } from 'vue-router'
import { API_PREFIX } from '../../api-path.js'
import { LOGIN_BASE, openLogin } from '../../src/login-navigation.mjs'
import { appBase } from '../../src/prototype-ui.mjs'
import { currentWorkspace, isEnterprise, isTenantAdmin, workspaceState } from './workspaceNavigation'
import SampleOrganization from './SampleOrganization.vue'

const props = defineProps({
  english: Boolean,
  spaces: { type: Array, required: true },
  switching: Boolean,
  approvalRoute: Object,
  approvalSettings: Boolean,
  pendingCount: Number
})
defineEmits(['switch-space'])

const panelId = useId()
const samplePage = ref('')
const open = ref(false)
const trigger = ref(null)
const choosingSpace = ref(false)
const spaceTrigger = ref(null)
const spaceBack = ref(null)
const signingOut = ref(false)
const signOutError = ref('')
const activeSpaceId = computed(() => workspaceState.value.identity?.tenantId)
const currentSpace = computed(() => props.spaces.find(space => space.id === activeSpaceId.value))
const currentSpaceName = computed(() => currentSpace.value ? spaceName(currentSpace.value) : '')
const name = computed(() => workspaceState.value.identity?.name || (props.english ? 'Account' : '账号'))
const initial = computed(() => Array.from(name.value.trim())[0] || '·')
const role = computed(() => {
  if (workspaceState.value.systemAdministrator) return props.english ? 'Platform admin' : '平台管理员'
  if (currentSpace.value?.role) return spaceRole(currentSpace.value.role)
  if (isEnterprise.value) return props.english ? 'Enterprise account' : '企业账号'
  return props.english ? 'Personal account' : '个人账号'
})
const certificationStatus = computed(() => {
  if (workspaceState.value.applications?.at(-1)?.status === '已开通') return '已认证'
  const profile = workspaceState.value.profile
  return profile && (profile.realNameCertification?.status || '未认证')
})
const certification = computed(() => props.english
  ? ({ '已认证': 'Verified', '审核中': 'Pending review', '未认证': 'Unverified', '未通过': 'Not approved' }[certificationStatus.value])
  : certificationStatus.value)
const identityDetail = computed(() => [role.value, certification.value].filter(Boolean).join(' · '))
const usageRoute = computed(() => ({
  name: 'statisticsList',
  query: isTenantAdmin.value ? { scope: 'space' } : { scope: 'project' }
}))

function spaceRole(role) {
  if (!props.english) return role
  return ({ '企业管理员': 'Enterprise admin', '租户管理员': 'Tenant admin', '企业成员': 'Enterprise member', '个人用户': 'Personal account' })[role] || role
}

function spaceName(space) {
  return space.type === '个人' ? (props.english ? 'Personal workspace' : '个人空间') : space.name
}

async function showSpaces() {
  choosingSpace.value = true
  await nextTick()
  spaceBack.value?.focus()
}

async function showAccount() {
  choosingSpace.value = false
  await nextTick()
  spaceTrigger.value?.focus()
}

function close() {
  open.value = false
  choosingSpace.value = false
}

function preview(page) {
  close()
  samplePage.value = page
}

function dismiss(event) {
  if (!open.value) return
  event.stopPropagation()
  close()
  trigger.value?.focus()
}

async function signOut() {
  if (signingOut.value || props.switching) return
  signingOut.value = true
  signOutError.value = ''
  try {
    const response = await fetch(API_PREFIX + '/auth/logout', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'X-MoMA-Request': '1' },
      body: '{}'
    })
    if (!response.ok || !(await response.json()).loggedOut) throw Error('Sign-out request failed')
    openLogin(LOGIN_BASE)
  } catch {
    signOutError.value = props.english ? 'Could not sign out. Try again.' : '退出登录失败，请重试。'
  } finally {
    signingOut.value = false
  }
}
</script>

<style scoped>
.platform-account { min-inline-size: 0; }
.platform-account :deep(.haloe-select-dropdown) {
  max-block-size: min(510px, calc(100dvh - var(--moma-header-height) - 16px));
  overflow-y: auto;
  padding: 0;
  border: 1px solid #e3e9f2;
  border-radius: 12px;
  background: #fff;
  box-shadow: 0 12px 32px rgb(19 36 61 / 16%);
}
.space-tile {
  display: grid;
  flex: none;
  place-items: center;
  inline-size: 34px;
  block-size: 34px;
  border-radius: 8px;
  background: #eaf2ff;
  color: #1757c1;
}
.space-heading { display: flex; align-items: center; gap: 6px; padding: 9px 8px 6px; }
.space-back {
  display: grid;
  place-items: center;
  inline-size: 36px;
  block-size: 36px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: #13243d;
}
.space-back:hover { color: #1757c1; background: #eaf2ff; }
.moma-account-panel .space-option { padding-block: 9px; }
.moma-account-panel .space-option[aria-current] { background: #f2f6fc; }
.space-check, .approval-count { color: #1757c1; }
.approval-count { margin-inline-start: auto; padding: 0 6px; border-radius: 10px; background: #eaf2ff; font-size: 12px; }
.account-visually-hidden { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); }
.moma-account-footer p { margin: 4px 10px; color: #ad2424; font-size: 12px; }
</style>
