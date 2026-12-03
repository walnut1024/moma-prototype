<template>
  <div class="bottom-tip">
    <e-Tag
      class="warn-tag"
      color="warning"
      dark
      >{{ $t('orderManage.order.poolBottomTip.usageNotice') }}</e-Tag
    >
    <span>
      {{ tipContent }}
    </span>
  </div>
</template>
<script setup>
const props = defineProps({
  tipContent: String
})
</script>

<style lang="scss" scoped>
.bottom-tip {
  color: #7d7e87;
  margin: 4px 0 -20px 0;
  display: flex;
  align-items: center;
  .warn-tag {
    height: 26px !important;
    padding: 4px 6px !important;
  }
  .haloe-tag-warning.haloe-tag-ghost {
    background: #fff1e6;
  }
  :deep(.haloe-tag-color-ghost-warning, .haloe-tag-color-warning) {
    color: #f5750c !important;
  }
}
</style>
