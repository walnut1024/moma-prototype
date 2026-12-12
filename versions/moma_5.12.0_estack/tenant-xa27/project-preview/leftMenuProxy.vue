<template>
  <aside v-if="route.name !== 'welcome' || !isEnterprise" class="tenant-rail" :class="{ collapsed }">
    <div v-if="!collapsed" class="tenant-rail-title">{{ $t('xaSidebar.console') }}</div>
    <GlobalNav v-if="route.name === 'tenantApprovalSettings'" :collapsed="collapsed" />
    <ProjectNav v-else :collapsed="collapsed" />
    <div class="tenant-rail-footer">
      <e-tooltip v-if="langSwitchEnabled" :content="languageLabel" theme="light" placement="top-start" transfer>
        <button type="button" class="tenant-rail-control" :aria-label="languageLabel" @click="toggleLanguage">
          <LangSwitch />
        </button>
      </e-tooltip>
      <e-tooltip class="tenant-rail-collapse-hint" :content="collapseLabel" theme="light" placement="top" transfer>
        <button type="button" class="tenant-rail-control" :aria-expanded="!collapsed"
          :aria-label="collapseLabel" @click="toggleRail">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75"
            stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
            <path d="M3.8 3h8.4a1.2 1.2 0 0 1 1.2 1.2v7.6a1.2 1.2 0 0 1-1.2 1.2H3.8a1.2 1.2 0 0 1-1.2-1.2V4.2A1.2 1.2 0 0 1 3.8 3z M6 3v10" />
            <path :d="collapsed ? 'M8.8 6.2 10.6 8 8.8 9.8' : 'M10.6 6.2 8.8 8l1.8 1.8'" />
          </svg>
        </button>
      </e-tooltip>
    </div>
  </aside>
</template>

<script setup>
import { computed, ref } from 'vue'
import { EMessage } from '@cmss-bfs/haloe'
import LangSwitch from '@moma/shared/src/components/LangSwitch.vue'
import { getCurrentLocale, setLocale, t } from '@/i18n'
import { useAppConfig } from '@/utils/appConfig'
import { useRoute } from 'vue-router'
import ProjectNav from '@workspace/ProjectNav.vue'
import GlobalNav from '@workspace/GlobalNav.vue'
import { isEnterprise } from '@workspace/workspaceNavigation'

const collapseStorageKey = `moma:xa27:${import.meta.env.BASE_URL}:nav-collapsed`
const collapsed = ref(localStorage.getItem(collapseStorageKey) === 'true')
const collapseLabel = computed(() => t(collapsed.value ? 'xaSidebar.expand' : 'xaSidebar.collapse'))
const languageLabel = computed(() => t('xaSidebar.switchLanguage'))
const langSwitchEnabled = computed(() => useAppConfig().features?.enableLanguageSwitch !== false)

async function toggleLanguage() {
  const next = getCurrentLocale() === 'en-US' ? 'zh-CN' : 'en-US'
  try {
    if (!await setLocale(next)) return
  } catch {
    EMessage.error(t('request.networkError'))
    return
  }
  const url = new URL(window.location.href)
  if (url.protocol === 'file:') {
    localStorage.setItem('xa25-preview-language', next)
  }
  if (url.searchParams.has('lang')) {
    url.searchParams.set('lang', next)
    if (url.protocol === 'file:') window.location.replace(url.href)
    else window.history.replaceState(window.history.state, '', url)
  }
}

function toggleRail() {
  collapsed.value = !collapsed.value
  localStorage.setItem(collapseStorageKey, String(collapsed.value))
}

const route = useRoute()
</script>
