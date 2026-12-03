<template>
  <div class="workspace-ui right-container workspace-content">
    <component :is="consoleComp">
      <component :is="viewComponent" />
    </component>
  </div>
</template>

<script setup>
import { computed, defineAsyncComponent, shallowRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import ConsoleComp from '@/views/console/components/global/consoleComp.vue'

const route = useRoute()
const viewComponents = {
  overview: defineAsyncComponent(() => import('./GlobalOverview.vue')),
  projects: defineAsyncComponent(() => import('./App.vue')),
  usage: defineAsyncComponent(() => import('./UsageMetrics.vue')),
  orders: defineAsyncComponent(() => import('./App.vue')),
  system: defineAsyncComponent(() => import('./App.vue'))
}
const viewComponent = shallowRef(null)
const consoleComp = shallowRef(ConsoleComp)

watch(() => route.params.view, view => {
  viewComponent.value = viewComponents[view] || viewComponents.overview
}, { immediate: true })
</script>