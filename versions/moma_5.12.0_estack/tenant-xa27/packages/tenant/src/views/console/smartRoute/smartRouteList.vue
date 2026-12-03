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
      <div class="custom-tab">
        <e-tabs
          v-model="activeTab"
          type="container"
          :animated="false"
          @on-click="onClickTab"
        >
          <e-tab-pane
            label="智能匹配"
            name="smart"
          >
            <AutoSmartRoute v-if="activeTab === 'smart'" />
          </e-tab-pane>
          <e-tab-pane
            label="模型预设"
            name="presets"
          >
            <OldSmartRoute v-if="activeTab === 'presets'" />
          </e-tab-pane>
        </e-tabs>
      </div>
    </consoleComp>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import agentImg from '@/assets/img/smartRoute/routeIcon.svg'
import NewHeader from '@/views/console/components/global/newHeader.vue'
import OldSmartRoute from './OldSmartRoute.vue'
import AutoSmartRoute from './AutoSmartRoute.vue'

const activeTab = ref('smart')

const onClickTab = (name) => {
  activeTab.value = name
}
</script>

<style scoped lang="scss">
.custom-tab {
  :deep(.haloe-tabs-bar) {
    margin-bottom: 0;
    &:not(.haloe-tabs-bar-vertical) {
      border-bottom: none;
    }
    .haloe-tabs-tab-active {
      background: #fff;
      border-radius: 8px 8px 0 0;
      position: relative;
      border-top: 3px solid #1a6aff;
    }
    .haloe-tabs-nav-container {
      padding-left: 20px;
    }
  }
}
</style>
