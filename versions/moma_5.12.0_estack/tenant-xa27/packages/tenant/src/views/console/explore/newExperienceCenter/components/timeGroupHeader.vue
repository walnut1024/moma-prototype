<template>
  <div
    class="time-group-header"
    @click="$emit('toggle')"
  >
    <e-icon
      :type="collapsed ? 'chevron-down' : 'chevron-up'"
      color="#9BA8C8"
      size="14"
    />
    <div class="time-group-title">{{ title }}</div>
  </div>
</template>

<script setup>
defineProps({
  title: {
    type: String,
    required: true
  },
  collapsed: {
    type: Boolean,
    default: false
  }
})
defineEmits(['toggle'])
</script>

<style scoped lang="scss">
.time-group-header {
  display: flex;
  align-items: center;
  cursor: pointer;
  height: 30px;
  margin-bottom: 8px;

  .haloe-icon {
    margin-right: 11px;
  }

  .time-group-title {
    font-size: 14px;
    font-weight: 500;
    color: #7d7e87;
  }
}
</style>
