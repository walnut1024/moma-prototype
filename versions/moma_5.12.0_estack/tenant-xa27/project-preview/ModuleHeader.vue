<template>
  <header class="xa-module-header" :data-module="page">
    <div class="xa-module-copy">
      <h1 class="xa-module-title">{{ title || t(titleKeys[page]) }}</h1>
      <p v-if="description" class="xa-module-description">{{ description }}</p>
    </div>
    <div v-if="$slots.actions" class="xa-module-actions"><slot name="actions" /></div>
    <img :src="illustration" class="xa-module-art" width="80" height="80" alt="" draggable="false" />
  </header>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

const props = defineProps({ page: { type: String, required: true }, title: String, description: String })
const { t } = useI18n({ useScope: 'global' })
const titleKeys = {
  orderManageList: 'orderManage.title',
  apiKeyManage: 'apiKeyManage.title',
  statisticsList: 'menu.statisticsCenter',
  callLog: 'menu.callLog',
  smartRouteList: 'smartRoute.common.title',
  tokenCalculator: 'menu.tokenCalculator'
}
const images = import.meta.glob('./assets/module-headers/*.png', { eager: true, import: 'default' })
const illustration = computed(() => images['./assets/module-headers/' + props.page + '.png'])
</script>
