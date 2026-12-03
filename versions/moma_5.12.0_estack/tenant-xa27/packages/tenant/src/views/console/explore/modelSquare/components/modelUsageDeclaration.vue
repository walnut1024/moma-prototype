<template>
  <div class="token-card">
    <div class="card-title">
      <div>
        <div class="border" />
        {{ $t('explore.modelSquare.modelUsageDeclaration') }}
      </div>
    </div>
    <Preview :text="usageDeclaration" />
  </div>
</template>

<script setup>
import Preview from '@/views/console/explore/experienceCenter/components/preview.vue'

const props = defineProps({
  usageDeclaration: String
})
</script>

<style scoped lang="scss">
.token-card {
  border-radius: 16px;
  padding: 20px;
  margin-top: 20px;
  background: #fff;
  .card-title {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 10px;
    color: #1f1f21;
    font-size: 16px;
    font-weight: 500;
    > div {
      display: flex;
      align-items: center;
    }
    .border {
      height: 18px;
      width: 4px;
      background: rgb(26, 106, 255);
      margin-right: 10px;
    }
  }
}
</style>
