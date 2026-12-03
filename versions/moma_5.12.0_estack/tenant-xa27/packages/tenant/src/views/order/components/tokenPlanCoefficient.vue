import { useAppConfig } from '@/utils/appConfig'
<template>
  <e-tooltip
    transfer
    max-width="244"
    placement="right-start"
    transfer-class-name="padding-zero-tooltip"
  >
    <e-icon
      type="help-circle"
      size="14"
      color="#5C6A87"
      class="cus-icon"
    ></e-icon>
    <template #content>
      <div class="cus-row cus-title">
        <span>{{ title }}</span>
      </div>
      <div
        v-for="(item, index) in config.tokenPlan?.modelDetail"
        :key="index"
        class="cus-row text-row"
        :class="{ 'model-row': index < config.tokenPlan?.modelDetail?.length - 1 }"
      >
        <span class="name">
          {{ item.name }}
        </span>
        <span class="times">{{ item.coefficient }}x</span>
      </div>
    </template>
  </e-tooltip>
</template>
<script setup>
const config = useAppConfig()

defineProps({
  title: String
})
</script>
<style lang="scss" scoped>
.cus-icon {
  margin-left: 4px;
}
.cus-row {
  min-height: 34px;
  width: 236px;
  padding: 0 8px;
  display: flex;
  align-items: center;
  justify-content: space-between;

  .name {
    font-weight: 500;
  }

  .times {
    color: rgba(255, 255, 255, 0.65);
  }
}

.cus-title {
  font-size: 14px;
  font-weight: 500;
  background: #434f67;
  border: 1px solid #556179;
  border-radius: 4px 4px 0 0;
}

.model-row {
  border-bottom: 1px dashed #556179;
}

:global(.padding-zero-tooltip .haloe-tooltip-popper) {
  border-radius: 4px;
}

:global(.padding-zero-tooltip .haloe-tooltip-inner) {
  padding: 0;
}
</style>
