<template>
  <div style="display: flex">
    <e-tag
      class="tag-center"
      color="primary"
      dark
      >{{ text }}</e-tag
    >
  </div>
</template>
<script setup>
const props = defineProps({
  text: String
})
</script>

<style lang="scss" scoped>
.tag-center {
  height: 32px !important;
  line-height: 32px !important;
  width: 120px;
  display: flex;
  justify-content: center;
  border-radius: 2px !important;
  border: 1px solid #1a6aff !important;
  margin: 0;
}
</style>
