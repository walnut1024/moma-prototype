<template>
  <div class="system-manage-page">
    <div class="page-header">
      <h2>{{ $t('menu.systemSettingsPage') }}</h2>
    </div>

    <div class="settings-card">
      <div class="settings-section">
        <div class="section-label">{{ $t('menu.projectSpace') }}</div>
        <e-select
          :model-value="selectedProjectId"
          transfer
          :placeholder="$t('common.selectPlaceholder')"
          :disabled="projectList.length < 2"
          @on-change="onProjectChange"
        >
          <e-option
            v-for="project in projectList"
            :key="project.id"
            :value="project.id"
          >
            {{ project.name }}
          </e-option>
        </e-select>
      </div>

      <div class="settings-section">
        <div class="section-label">{{ $t('menu.resourcePool') }}</div>
        <e-select disabled :placeholder="resourcePoolLabel" />
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { availableWorkspaces, currentWorkspace, switchWorkspace } from '@workspace/workspaceNavigation'

const router = useRouter()
const projectList = computed(() => availableWorkspaces.value.filter(project => project.status === '正常'))
const selectedProjectId = computed(() => currentWorkspace.value?.id || '')
const resourcePoolLabel = computed(() => currentWorkspace.value?.resourcePool || '—')
const onProjectChange = projectId => switchWorkspace(router, projectId)
</script>

<style lang="scss" scoped>
.system-manage-page {
  padding: 24px;
}

.page-header {
  margin-bottom: 24px;

  h2 {
    margin: 0;
    font-size: 20px;
    font-weight: 600;
    color: #1f1f21;
  }
}

.settings-card {
  background: #ffffff;
  border: 1px solid #e7edf5;
  border-radius: 8px;
  padding: 32px;
  max-width: 560px;
}

.settings-section {
  & + & {
    margin-top: 24px;
  }

  .section-label {
    margin-bottom: 8px;
    font-size: 14px;
    color: #35506e;
    font-weight: 500;
  }

  :deep(.haloe-select) {
    width: 100%;
  }
}
</style>
