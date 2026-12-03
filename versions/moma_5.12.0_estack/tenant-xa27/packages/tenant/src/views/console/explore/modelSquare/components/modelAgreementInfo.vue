<template>
  <div class="agreement-card xa-surface">
    <div class="xa-card-title card-title">
      <div>
        <div class="border" />
        {{ $t('explore.modelSquare.userAgreement') }}
      </div>
    </div>
    <div class="agreement-desc">
      <div class="agreement-content">
        {{ modelInfo.modelProtocol }}
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'

const props = defineProps({
  modelInfo: Object
})
</script>

<style scoped lang="scss">
.agreement-card {
  border-radius: 16px;
  padding: 20px;
  margin-bottom: 20px;
  background: #fff;
  .card-title {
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
  .agreement-desc {
    font-size: 14px;
    color: #1f1f21;
    white-space: pre-wrap;
    .agreement-title {
      font-weight: 600;
    }
    .agreement-content {
      font-weight: 400;
      white-space: pre-wrap;
    }
  }
}
</style>
