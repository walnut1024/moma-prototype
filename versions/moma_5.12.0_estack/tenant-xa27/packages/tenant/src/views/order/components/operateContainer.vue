<template>
  <div class="operate-wrapper">
    <div
      class="operate-title"
      v-if="title"
    >
      <div class="title-icon" />
      <div class="title-text">{{ title }}</div>
      <e-Tooltip
        v-if="tooltip"
        max-width="500"
        :content="tooltip"
        placement="right"
      >
        <e-icon
          type="help-circle"
          class="title-info"
        >
        </e-icon>
      </e-Tooltip>
    </div>
    <slot></slot>
  </div>
</template>

<script>
export default {
  props: {
    title: {
      type: String,
      default: ''
    },
    tooltip: {
      type: String,
      default: ''
    }
  }
}
</script>

<style lang="scss" scoped>
.operate-wrapper {
  background-color: #fff;
  padding: 20px 28px 1px 28px;
  margin: 20px;
  .operate-title {
    color: #333;
    padding-bottom: 10px;
    margin-bottom: 20px;
    //border-bottom: 1px solid #eee;
    display: flex;
    .title-icon {
      height: 18px;
      width: 4px;
      margin-right: 5px;
      background-color: #1a6aff;
    }
    .title-info {
      margin-left: 5px;
      font-size: 12px !important;
      color: #434f67 !important;
      margin-bottom: 2px !important;
    }
  }
}
</style>
