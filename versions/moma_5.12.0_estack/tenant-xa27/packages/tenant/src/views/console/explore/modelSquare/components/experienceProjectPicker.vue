<template>
  <e-modal v-if="visible" v-model="visible" :title="t('explore.modelSquare.selectProjectSpace')"
    :width="440" :mask-closable="false" role="dialog" aria-modal="true"
    :aria-label="t('explore.modelSquare.selectProjectSpace')">
    <e-select v-model="projectId" :aria-label="t('explore.modelSquare.selectProjectSpace')"
      :placeholder="t('explore.modelSquare.pleaseSelectPlaceholder')">
      <e-option v-for="project in projects" :key="project.id" :value="project.id" :label="project.name"/>
    </e-select>
    <template #footer>
      <e-button @click="visible = false">{{ t('explore.modelSquare.cancel') }}</e-button>
      <e-button type="primary" :disabled="!projectId" @click="confirm">{{ t('explore.modelSquare.confirm') }}</e-button>
    </template>
  </e-modal>
</template>

<script setup>
import { ref, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { workspaceLocation } from '@workspace/workspaceNavigation'
import { EMessage } from '@cmss-bfs/haloe'
import { loginLocation, tenantSnapshot } from '@preview/live.js'
import { modelExperienceHref, modelExperienceProjects } from '@preview/market.js'

const { t, locale } = useI18n()
const unavailable = {
  'zh-CN': '暂无可以体验此模型的项目空间',
  'zh-HK': '暫無可以體驗此模型的項目空間',
  'en-US': 'No project spaces can use this model.'
}
const visible = ref(false)
const projectId = ref('')
const projects = shallowRef([])
const router = useRouter()
let model
let options

function launch(project) {
  if (!model && project) {
    router.push(workspaceLocation('models', project.id))
    return true
  }
  const href = project && modelExperienceHref(model, { ...options, projectId: project.id })
  if (href) {
    window.open(href, '_blank', 'noopener')
    return true
  }
  EMessage.warning(unavailable[locale.value] || unavailable['zh-CN'])
  return false
}

function open(nextModel, nextOptions) {
  if (!tenantSnapshot().workspace) {
    window.location.assign(loginLocation())
    return
  }
  model = nextModel
  options = nextOptions
  choose(modelExperienceProjects(model))
}

function configure(managed) {
  model = null
  choose(managed)
}

function choose(rows) {
  const current = router.currentRoute.value.query
  if (current.scope === 'project') {
    const project = rows.find(row => row.id === current.workspaceId)
    if (project) return launch(project)
  }
  projects.value = rows
  if (!rows.length || (rows.length === 1 && current.scope !== 'project')) {
    launch(projects.value[0])
    return
  }
  projectId.value = ''
  visible.value = true
}

function confirm() {
  if (launch(projects.value.find(project => project.id === projectId.value))) visible.value = false
}

defineExpose({ open, configure })
</script>
