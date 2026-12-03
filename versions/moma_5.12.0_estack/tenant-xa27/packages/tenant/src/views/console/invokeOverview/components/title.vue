<template>
  <div class="title-wrap">
    <div class="cus-icon"></div>
    <span class="title">{{ title }}</span>
    <e-tooltip
      :content="tip"
      max-width="200"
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
.title-wrap {
  display: flex;
  align-items: center;
  gap: 8px;

  .cus-icon {
    width: 4px;
    height: 18px;
    border-radius: 0 2px 2px 0;
    background-color: #1a6aff;
  }

  .title {
    font-size: 20px;
    font-weight: 500;
  }
}
</style>
