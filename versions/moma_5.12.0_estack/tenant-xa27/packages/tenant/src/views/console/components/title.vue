<template>
  <div class="title">
    <div class="title-border" />
    <div class="title-name">
      {{ title }}
    </div>
    <span>
      <slot name="subTitle"></slot>
    </span>
  </div>
</template>

<script setup>
const props = defineProps({
  title: String
})
</script>

<style scoped lang="scss">
.title {
  display: flex;
  align-items: center;
  margin-bottom: 20px;
  .title-border {
    width: 4px;
    height: 18px;
    background: #1a6aff;
    border-radius: 0 4px 4px 0;
    margin-right: 8px;
  }
  .title-name {
    font-size: 16px;
    font-weight: 500;
    color: #1f1f21;
  }
  span {
    font-size: 12px;
    font-weight: 400;
    color: #3e3f43;
    margin-left: 10px;
  }
}
</style>
