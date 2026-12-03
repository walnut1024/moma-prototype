<template>
  <TokenPlanSpecBase
    :token-plan-editions="tokenPlanEditions"
    :spec-list="specList"
    :coding-plan-order-data="codingPlanOrderData"
    :pool-id="poolId"
    :edition="edition"
    @handleSpecChange="(item) => $emit('handleSpecChange', item)"
    @handleEditionChange="(val) => $emit('handleEditionChange', val)"
  />
</template>
<script setup>
import TokenPlanSpecBase from './tokenPlanSpecBase.vue'

defineProps({
  tokenPlanEditions: {
    type: Array,
    default: () => []
  },
  specList: {
    type: Array,
    default: () => []
  },
  codingPlanOrderData: Object,
  poolId: String,
  edition: {
    type: String,
    default: 'personal'
  }
})
defineEmits(['handleSpecChange', 'handleEditionChange'])
</script>
