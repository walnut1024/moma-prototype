<template>
  <TextExperience v-if="!isEnterprise || enabledModels.length" :key="experienceKey" ref="experience"
    :project-experience="online" @busy="busy = $event">
    <template #toolbar>
      <ExperienceModes :project-id="project?.id" />
      <ProjectActivityScope v-if="isEnterprise" />
    </template>
  </TextExperience>
  <div v-else class="right-container workspace-ui workspace-content">
    <section class="xa-list">
      <ExperienceModes :project-id="project?.id" />
      <ProjectActivityScope />
      <div class="table-empty experience-empty">
        <img :src="emptyIllustration" alt="" />
        <p>{{ t('xaActivity.noModels') }}</p>
        <e-button v-if="manager" type="primary" @click="openWorkspaceManagement('models', project.id, { tab: 'available' })">
          {{ t('xaActivity.openModels') }}
        </e-button>
      </div>
    </section>
  </div>
</template>

<script setup>
import { computed, getCurrentInstance, onUnmounted, ref, watch } from 'vue'
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import TextExperience from '@/views/console/explore/newExperienceCenter/index.vue'
import emptyIllustration from '@/assets/img/experience/model-empty.svg'
import { experienceModelOptions, streamExperience } from '@preview/projectExperience.js'
import { canManage } from './demo'
import { activityScopeKey, currentWorkspace as project, isEnterprise, openWorkspaceManagement, workspaceState } from './workspaceNavigation'
import ProjectActivityScope from './ProjectActivityScope.vue'
import ExperienceModes from './ExperienceModes.vue'

const route = useRoute()
const { t } = useI18n()
const { proxy } = getCurrentInstance()
const experience = ref(null)
const busy = ref(false)
const manager = computed(() => canManage(workspaceState.value, project.value))
const experienceKey = computed(() => activityScopeKey.value + '/' + (route.query.inferenceId || ''))
const enabledModels = computed(() => {
  activityScopeKey.value
  workspaceState.value
  return Object.values(experienceModelOptions({})).flatMap(group => Object.values(group).flat())
})
watch(experienceKey, () => { busy.value = false })

function protectDraft(event) {
  event.preventDefault()
  event.returnValue = true
}
watch(() => experience.value?.hasDraft(), hasDraft => {
  if (hasDraft) window.addEventListener('beforeunload', protectDraft)
  else window.removeEventListener('beforeunload', protectDraft)
})
onUnmounted(() => window.removeEventListener('beforeunload', protectDraft))

const online = computed(() => ({
  initialModel: enabledModels.value.find(row => [row.id, row.modelId, row.inferenceId].includes(route.query.inferenceId))?.inferenceId
    || route.query.inferenceId,
  modelNames: enabledModels.value.map(model => model.modelName),
  modelIcons: {},
  models: experienceModelOptions,
  stream: streamExperience
}))

function confirmLeave() {
  if (busy.value || !experience.value?.hasDraft()) return true
  return new Promise(resolve => proxy.$Modal.confirm({
    title: t('xaActivity.leaveTitle'),
    content: t('xaActivity.leaveDraft'),
    okText: t('common.confirm'),
    cancelText: t('common.cancel'),
    onOk: () => resolve(true),
    onCancel: () => resolve(false)
  }))
}
onBeforeRouteLeave(confirmLeave)
onBeforeRouteUpdate((to, from) => {
  const sameProject = to.query.workspaceId === from.query.workspaceId
  return (sameProject && to.query.inferenceId === from.query.inferenceId) || confirmLeave()
})
</script>
