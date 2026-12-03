<template>
  <span>{{ $t('orderManage.column.specName') }}</span>
  <e-tooltip
    placement="top"
    :transfer="true"
    :max-width="250"
    :offset="2"
  >
    <e-icon
      type="help-circle"
      size="14"
      style="margin-left: 5px"
    ></e-icon>
    <template #content>
      <span>{{ $t('orderManage.order.cooperativePlanSpec.specContainsAllVersions') }} </span>
    </template>
  </e-tooltip>
</template>
<script setup>
import { useAppConfig } from '@/utils/appConfig'
import { onOpenHelperModal } from '@/utils'
const config = useAppConfig()
</script>
<style scoped lang="scss">
.link {
  cursor: pointer;
  color: #1a6aff;
}
</style>
