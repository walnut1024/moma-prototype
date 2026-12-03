<template>
  <div class="value">
    {{ apiObj.secretPreview || $t('apiKeyManage.keyOnlyVisibleOnCreate') }}
  </div>
</template>
<script setup>
defineProps({
  tableData: {
    type: Array,
    default: () => []
  },
  apiObj: {
    type: Object,
    default: () => ({})
  }
})
</script>
<style lang="scss" scoped>
.value {
  word-break: break-all !important;
  color: #7d7e87;
  display: flex;
  align-items: center;
  overflow: hidden;
}
</style>
