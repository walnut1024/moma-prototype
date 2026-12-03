<template>
  <e-tooltip
    transfer
    placement="right-start"
    transfer-class-name="padding-zero-tooltip"
  >
    <e-icon
      type="info-circle"
      size="14"
      color="#5C6A87"
      class="cus-icon"
    ></e-icon>
    <template #content>
      <div class="cus-row cus-title">{{ $t('common.modelConsumptionDetails') }}</div>
      <div v-if="detailsData.length > 0">
        <div
          v-for="(item, index) in detailsData"
          :key="index"
          class="cus-row"
          :class="{ 'model-row': index < detailsData.length - 1 }"
        >
          <span class="name">
            {{ item.name }}
            <span class="times">
              {{ item.multiple }}
            </span>
          </span>
          <span class="times">{{ transform(item.times) }}</span>
        </div>
      </div>
      <div
        v-else
        class="cus-row"
      >
        {{ $t('common.noData') }}
      </div>
    </template>
  </e-tooltip>
</template>
<script setup>
defineProps({
  detailsData: {
    type: Array,
    default: () => []
  }
})

const transform = (times) => {
  if (isNaN(times)) {
    return '--'
  } else {
    return times.toLocaleString()
  }
}
</script>
<style lang="scss" scoped>
.cus-icon {
  margin-bottom: 4px;
  margin-left: 8px;
}

.cus-row {
  height: 34px;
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
