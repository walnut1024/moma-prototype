<template>
  <e-tooltip
    :placement="placement"
    theme="light"
    transfer
    max-width="500"
  >
    <slot></slot>
    <template #content>
      <div class="model-discount-wrap">
        <div
          v-if="loading"
          class="discount-status"
        >
          {{ $t('common.loading') }}...
        </div>
        <div
          v-else-if="!discountList.length"
          class="discount-status"
        >
          {{ $t('common.noData') }}
        </div>
        <e-table
          v-else
          :columns="columns"
          :data="discountList"
          :show-header="true"
          :border="true"
          size="small"
          :disabled-hover="true"
          :max-height="400"
        ></e-table>
      </div>
    </template>
  </e-tooltip>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { getModelDiscountList } from './tokenPlanDiscount'

defineProps({
  placement: {
    type: String,
    default: 'top'
  }
})

const { t } = useI18n()

const loading = ref(true)
const discountList = ref([])

const columns = [
  { title: t('orderManage.tooltips.supportedModels'), key: 'model', minWidth: 260, tooltip: true },
  { title: t('orderManage.tooltips.deductionFactor'), key: 'tokenFactor', width: 100, align: 'center' }
]

onMounted(async () => {
  discountList.value = await getModelDiscountList()
  loading.value = false
})
</script>

<style lang="scss" scoped>
.model-discount-wrap {
  min-width: 360px;
  padding-right: 12px;
  margin: 10px;
}

.discount-status {
  padding: 24px 0;
  text-align: center;
  color: #7d7e87;
  font-size: 13px;
}
</style>
