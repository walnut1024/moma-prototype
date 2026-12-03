<template>
  <nav v-if="isEnterprise" class="home-view-tabs workspace-ui"
    :aria-label="t('homeViews')">
    <router-link v-if="canViewGlobal" :to="accountLocation" aria-current="page">
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35"
        stroke-linejoin="round" aria-hidden="true" focusable="false">
        <path d="M2.6 2.6h4.1v4.1H2.6z M9.3 2.6h4.1v4.1H9.3z M2.6 9.3h4.1v4.1H2.6z M9.3 9.3h4.1v4.1H9.3z" />
      </svg>
      {{ t('overview') }}
    </router-link>
    <router-link :to="projectLocation">
      <e-icon type="folder" :size="16" aria-hidden="true" />
      {{ t('projectSpace') }}
    </router-link>
  </nav>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { canViewGlobal, isEnterprise, workspaceLocation } from './workspaceNavigation'

const route = useRoute()
const { t } = useI18n({
  useScope: 'local',
  messages: {
    'zh-CN': {
      homeViews: '首页视图', overview: '全局总览', projectSpace: '项目空间'
    },
    'zh-HK': {
      homeViews: '首頁視圖', overview: '全局總覽', projectSpace: '項目空間'
    },
    'en-US': {
      homeViews: 'Home views', overview: 'Global Overview', projectSpace: 'Project Space'
    }
  }
})

const accountLocation = computed(() => route.fullPath)
const projectLocation = computed(() => workspaceLocation('overview'))
</script>
