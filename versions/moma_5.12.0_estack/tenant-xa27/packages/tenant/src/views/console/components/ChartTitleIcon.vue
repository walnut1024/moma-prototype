<template>
  <svg
    class="chart-title-icon"
    viewBox="0 0 16 16"
    width="16"
    height="16"
    fill="none"
    stroke="currentColor"
    stroke-width="1.5"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <path :d="paths[kind]" />
  </svg>
</template>

<script setup>
defineProps({
  kind: {
    type: String,
    default: 'trend'
  }
})

const paths = {
  trend: 'M2.5 3v10.5H13.5 M4.5 10l3-3 2.2 1.5 3.8-4',
  distribution: 'M8 2.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11Z M8 5.6a2.4 2.4 0 1 0 0 4.8 2.4 2.4 0 0 0 0-4.8Z M8 2.5v3.1m2 3.7 2.6 1.7',
  time: 'M8 2.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11Z M8 5v3l2 1.3'
}
</script>

<style scoped lang="scss">
.chart-title-icon {
  flex: none;
  margin-inline-end: 8px;
  color: var(--haloe-text-4, #6b7280);
  vertical-align: -3px;
}
</style>
