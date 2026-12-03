<template>
  <e-tooltip
    placement="top"
    :content="content"
    :transfer="true"
    :max-width="250"
    :offset="2"
  >
    <e-icon
      type="help-circle"
      size="14"
      style="margin-left: 5px"
    ></e-icon>
  </e-tooltip>
</template>

<script setup>
const props = defineProps({
  content: String
})
</script>

<style scoped lang="scss"></style>
