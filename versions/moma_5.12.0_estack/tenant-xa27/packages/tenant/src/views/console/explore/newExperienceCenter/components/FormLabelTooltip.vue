<template>
  <span style="font-size: 14px">{{ label }}</span>
  <span style="cursor: pointer">
    <e-tooltip
      placement="top-start"
      max-width="260"
    >
      <e-icon
        type="help-circle"
        size="14"
        style="margin-left: 4px"
        color="rgb(31, 31, 33)"
      >
      </e-icon>
      <template #content>
        {{ content }}
      </template>
    </e-tooltip>
  </span>
</template>
<script setup>
const emit = defineEmits(['updateContent'])
const props = defineProps({
  label: String,
  content: String
})
</script>
<style scoped lang="scss">
:deep(.haloe-tooltip-popper) {
  border-radius: 4px !important;
  width: 367px;
}
</style>
