<template>
  <header class="xa-preview-header">
    <div class="xa-preview-brand">
      <span class="xa-preview-brand-mark"><img :src="brand?.logo || logo" alt="" @error="restoreLogo" /></span>
      <span>{{ brand?.userConsoleName || '雄安国际TOKEN服务平台' }}</span>
    </div>
    <div class="xa-header-controls">
      <nav class="xa-edition-switch" aria-label="版本切换">
        <template v-for="[href, name] in editions" :key="href">
          <span v-if="href === base" aria-current="true">{{ name }}</span>
          <a v-else :href="href + 'tenant/#' + route.fullPath">{{ name }}</a>
        </template>
      </nav>
      <a :href="base + '#/admin-2/dashboard'">管理控制台</a>
      <a v-if="workspaceState.canManageOrganization" :href="base + '?page=organization-members'">组织及成员</a>
      <a :href="base + '?page=account-certification'">账户管理</a>
      <label v-if="spaces.length > 1" class="xa-customer-switch">
        <span>使用空间</span>
        <e-select :model-value="workspaceState.identity.tenantId" size="small" transfer aria-label="使用空间" :disabled="switching"
          @on-change="switchSpace">
          <e-option v-for="space in spaces" :key="space.id" :value="space.id" :label="space.name" />
        </e-select>
      </label>
      <span class="xa-account-name">{{ workspaceState.identity?.name }}</span>
      <e-button type="text" :disabled="switching" @click="logout">退出</e-button>
    </div>
  </header>
</template>

<script setup>
import { computed, getCurrentInstance, ref } from 'vue'
import { useRoute } from 'vue-router'
import logo from '../logos/xiongan-logo.png'
import { DEMO_BASE, PLANNING_BASE } from '../../src/prototype-ui.mjs'
import { tenantXa27EditionBase } from '../../src/tenant-xa27-navigation.mjs'
import { workspaceSession, workspaceState } from './workspaceNavigation'
import { marketRequest } from '../tenant-preview/live.js'

defineProps({ brand: Object })
function restoreLogo(event) {
  const image = event.currentTarget
  if (image.getAttribute('src') !== logo) image.src = logo
}

const route = useRoute()
const { proxy } = getCurrentInstance()
const base = tenantXa27EditionBase(window.location.pathname)
const editions = [[PLANNING_BASE, '规划版'], [DEMO_BASE, '演示版']]
const spaces = computed(() => workspaceSession.value?.spaces || [])
const switching = ref(false)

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

async function logout() {
  if (switching.value) return
  switching.value = true
  try {
    await marketRequest('logout', {})
    window.location.assign(base + '#/auth/login')
  } catch (error) {
    proxy.$Message.error(error.message)
    switching.value = false
  }
}
</script>

<style scoped>
.xa-edition-switch { display: inline-flex; align-items: center; gap: 2px; padding: 2px; border: 1px solid #dce2ec; border-radius: 6px; white-space: nowrap; }
.xa-edition-switch > * { display: inline-flex; align-items: center; min-height: 24px; padding-inline: 8px; border-radius: 4px; }
.xa-edition-switch [aria-current] { color: #154eba; font-weight: 600; background: #e9f1ff; }
.xa-header-controls a:focus-visible { outline: 2px solid #1a6aff; outline-offset: 2px; }
.xa-header-controls { min-width: 0; overflow-x: auto; white-space: nowrap; }
.xa-account-name { overflow: hidden; text-overflow: ellipsis; }
@media (max-width: 600px) {
  .xa-preview-brand > span:last-child { display: none; }
  .xa-header-controls { gap: 8px; }
}
</style>
