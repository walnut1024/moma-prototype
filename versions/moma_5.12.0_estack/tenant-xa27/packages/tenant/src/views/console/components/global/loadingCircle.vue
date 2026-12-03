<template>
  <div class="current-spin">
    <e-spin
      fix
      type="circular"
      size="large"
      v-if="isShowLoading"
    >
    </e-spin>
  </div>
</template>

<script setup>
const props = defineProps({
  isShowLoading: Boolean
})
</script>

<style lang="scss" scoped></style>
