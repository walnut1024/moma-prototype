<template>
  <main v-if="isEnterprise" ref="home" class="xa-global-home workspace-ui">
    <GlobalOverview />
    <WorkspaceSwitcher detail-only />
  </main>
  <div v-else ref="home" class="right-container workspace-content workspace-home-view workspace-ui">
    <ConsoleComp new-header>
      <Overview :records="personalRecords" @navigate="go" />
    </ConsoleComp>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import ConsoleComp from '@/views/console/components/global/consoleComp.vue'
import GlobalOverview from './GlobalOverview.vue'
import Overview from './Overview.vue'
import WorkspaceSwitcher from './WorkspaceSwitcher.vue'
import { isEnterprise, workspaceLocation, workspaceState } from './workspaceNavigation'

const router = useRouter()
const home = ref(null)
const personalRecords = computed(() => isEnterprise.value ? [] : workspaceState.value.records)
watch(home, element => element?.closest('.console-right')?.scrollTo(0, 0))

function go(view, query) {
  router.push(workspaceLocation(view, undefined, query))
}
</script>
