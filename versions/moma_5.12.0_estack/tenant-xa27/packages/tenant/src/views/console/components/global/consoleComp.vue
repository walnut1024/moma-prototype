<template>
  <div class="console-content-detail">
    <div
      class="console-content-top new"
      v-if="newHeader"
    >
      <slot name="header"></slot>
    </div>
    <div
      class="console-content-top"
      v-else
    >
      <slot name="header"></slot>
      <div
        class="show-icon"
        @click="onGoHelpCenter"
        id="maas-console-overview-help-button"
        v-if="!noLeftMenu.includes(route.name) && isShowHelp && showHelp"
      >
        {{ $t('common.helpCenter') }}
        <e-icon
          type="skip"
          size="14"
        ></e-icon>
      </div>
    </div>
    <div
      class="console-content-bottom"
      :class="{ new: newHeader, old: oldBottom }"
    >
      <slot />
    </div>
    <div class="console-content-footer">
      <slot name="footer"></slot>
    </div>
  </div>
</template>

<script setup>
import { opLink } from '@/utils/opLink'
import { useAppConfig } from '@/utils/appConfig'
import useConfigStore from '@/store/modules/config'
import { noLeftMenu } from '@/utils/common'
import { useRoute } from 'vue-router'
import { computed } from 'vue'

const props = defineProps({
  newHeader: Boolean,
  showHelp: {
    type: Boolean,
    default: false
  },
  helpUrl: {
    type: String,
    default: 'help'
  },
  oldBottom: {
    type: Boolean,
    default: false
  }
})
const route = useRoute()
const config = useAppConfig()
const isShowHelp = computed(() => !config.platform?.eisEnv && !route.path.includes('manage/management') && !config.platform?.liteEnv)
const onGoHelpCenter = () => {
  if (props.showHelp) {
    window.parent.postMessage({ helpCenterUrl: `${opLink(props.helpUrl)}?accessType=helpWindow` })
  } else {
    if (route.name === 'experienceCenter') {
      window.open(`${opLink('deepseekUrl')}`, '_blank')
    } else if (route.path.includes('modelSquare')) {
      window.open(`${opLink('MODEL_SQUARE_HELP')}`, '_blank')
    } else if (route.path.includes('statisticsCenter')) {
      window.open(`${opLink('STATISTICS_CENTER')}`, '_blank')
    } else {
      window.open(`${opLink('help')}`, '_blank')
    }
  }
}
</script>

<style scoped lang="scss">
.show-icon {
  color: #555;
  cursor: pointer;
  font-size: 12px;
  display: flex;
  align-items: center;
  &:hover {
    color: #337dff;
  }
}
</style>
