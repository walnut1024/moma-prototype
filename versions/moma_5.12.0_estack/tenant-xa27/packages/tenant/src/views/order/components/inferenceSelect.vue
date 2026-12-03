<template>
  <div>
    <e-alert
      v-if="orderInfo.poolId === 'CIDC-RP-48'"
      type="info"
      >{{ $t('orderManage.order.inferenceSelect.mergeOrderTip') }}</e-alert
    >
    <div class="inference-type">
      <div
        v-for="item in inferenceTypeList"
        :key="item.value"
        class="inference-card"
        :class="{ 'active-card': activeInferenceCard === item.value }"
        @click="handleInferenceTypeChange(item.value)"
      >
        <span
          class="title"
          :class="{ 'acivte-text': activeInferenceCard === item.value }"
          >{{ item.label }}</span
        >
        <span
          class="description"
          :class="{ 'acivte-text': activeInferenceCard === item.value }"
          >{{ item.description }}</span
        >
        <div
          v-if="item.isNew"
          class="new"
        >
          {{ $t('orderManage.order.inferenceSelect.newTag') }}
        </div>
      </div>
    </div>
  </div>
</template>
<script setup>
/* eslint-disable vue/no-mutating-props */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
const { t } = useI18n()
const props = defineProps({
  orderInfo: Object,
  activeInferenceCard: String
})

const emit = defineEmits(['handleInferenceTypeChange'])

const inferenceTypeList = computed(() => {
  return [
    {
      label: t('orderManage.order.inferenceSelect.onlineInference'),
      value: 'online', // todo 枚举值待对接
      description: t('orderManage.order.inferenceSelect.onlineInferenceDesc'),
      isNew: false
    },
    ...(props.orderInfo.poolId === 'CIDC-RP-48'
      ? [
          {
            label: t('orderManage.order.inferenceSelect.batchInference'),
            value: 'offline',
            description: t('orderManage.order.inferenceSelect.batchInferenceDesc'),
            isNew: true
          }
        ]
      : [])
  ]
})

const handleInferenceTypeChange = (type) => {
  emit('handleInferenceTypeChange', type)
}
</script>
<style lang="scss" scoped>
.inference-type {
  display: flex;
  gap: 8px;
  margin-bottom: 20px;

  .inference-card {
    position: relative;
    padding: 12px 16px;
    height: 82px;
    width: 240px;
    border-radius: 4px;
    border: 1px solid #cdd3e3;
    display: flex;
    flex-direction: column;
    gap: 4px;
    cursor: pointer;

    .title {
      color: #1f1f21;
      font-weight: 500;
      font-size: 14px;
      line-height: 18px;
    }

    .description {
      color: #7d7e87;
      line-height: 18px;
    }

    .acivte-text {
      color: #1a6aff;
    }

    .new {
      position: absolute;
      height: 18px;
      width: 20px;
      border-radius: 2px 2px 2px 0;
      top: -9px;
      right: -10px;
      background: linear-gradient(to right top, #e63a2e, #f5750c);
      line-height: 18px;
      text-align: center;
      font-weight: 500px;
      color: #ffffff;
    }
  }

  .active-card {
    background-color: #dce8ff;
    border: 1px solid #1a6aff;
    box-shadow: 2px 2px 5px 0 rgba(225, 232, 244, 0.5);
  }
}

:deep(.haloe-alert) {
  margin-bottom: 20px;
  border: 1px solid #c5d9ff;
  border-radius: 8px;
  width: 882px;
}
</style>
