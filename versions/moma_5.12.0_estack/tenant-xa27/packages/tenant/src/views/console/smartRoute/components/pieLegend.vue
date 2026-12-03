<template>
  <div
    v-if="data.length > 0"
    class="legend"
  >
    <div
      v-for="(item, index) in data"
      :key="index"
      class="legend-item"
    >
      <div class="title">
        <div
          class="legend-item-color"
          :style="{ backgroundColor: color[index % color.length] }"
        ></div>
        <div class="legend-item-title">
          <e-ellipsis
            :text="item.name"
            :height="21"
            tooltip
          />
        </div>
      </div>
      <div class="lengend-item-content">
        <div class="legend-item-value">{{ isNaN(item.value) || item.value === null ? item.value : item.value.toLocaleString() }}{{ unit }}</div>
        <div class="legend-item-percentage">
          {{ item.hasOwnProperty('percentage') ? (item.percentage * 100).toFixed(2) : percentageArray[index] }}%
        </div>
      </div>
    </div>
  </div>
</template>
<script setup>
import { computed } from 'vue'
import { calculatePercentage } from '@/utils/index.js'
const props = defineProps({
  data: Array,
  color: Array,
  unit: {
    type: String,
    default: ''
  }
})

const percentageArray = computed(() =>
  calculatePercentage(
    props.data?.map((item) => item.value),
    2
  )
)
</script>
<style lang="scss" scoped>
.legend {
  background-color: #f6f7fb;
  padding: 20px;
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  gap: 18px;

  .legend-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 20px;

    .title {
      display: flex;
      align-items: center;

      .legend-item-color {
        width: 10px;
        height: 10px;
        border-radius: 5px;
        margin-right: 4px;
      }

      .legend-item-title {
        min-width: 77px;
        color: #7d7e87;
        font-size: 14px;
      }
    }

    .lengend-item-content {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;

      .legend-item-value {
        min-width: 72px;
        color: #1f1f21;
        font-size: 16px;
        font-weight: 600;
        text-align: right;
      }

      .legend-item-percentage {
        min-width: 60px;
        color: #1f1f21;
        font-size: 16px;
        font-weight: 600;
        text-align: right;
      }
    }
  }
}
</style>
