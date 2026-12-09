<template>
  <div class="container">
    <consoleComp :new-header="true">
      <template #header>
        <NewHeader
          :title="$t('smartRoute.common.title')"
          :desc="$t('smartRoute.list.desc')"
          :img="agentImg"
          help-url="SMART_ROUTE_HELP"
        >
        </NewHeader>
      </template>
      <AutoSmartRoute v-if="route.query.tab === 'smart'" />
      <OldSmartRoute v-else />
    </consoleComp>
  </div>
</template>

<script setup>
import { useRoute } from 'vue-router'
import agentImg from '@/assets/img/smartRoute/routeIcon.svg'
import NewHeader from '@/views/console/components/global/newHeader.vue'
import OldSmartRoute from './OldSmartRoute.vue'
import AutoSmartRoute from './AutoSmartRoute.vue'

const route = useRoute()
</script>
