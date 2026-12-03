<template>
  <div class="sub-title">
    <span class="text">{{ title }}</span>
    <e-tooltip
      :content="tip"
      max-width="250"
      transfer
      placement="top"
    >
      <e-icon
        v-if="showTip"
        type="help-circle"
        size="14"
      >
      </e-icon>
    </e-tooltip>
  </div>
</template>
<script setup>
defineProps({
  title: String,
  showTip: Boolean,
  tip: String
})
</script>
<style lang="scss">
.sub-title {
  flex: 1;

  .text {
    font-size: 14px;
    font-weight: 500;
    margin-right: 4px;
  }
}
</style>
