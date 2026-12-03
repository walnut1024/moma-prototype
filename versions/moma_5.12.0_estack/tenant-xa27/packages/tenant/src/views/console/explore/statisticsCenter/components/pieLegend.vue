<template>
  <div class="legend">
    <div
      v-for="(item, index) in data"
      :key="index"
      class="legend-item"
    >
      <div class="title">
        <div
          class="legend-item-color"
          :style="{ backgroundColor: color[index] }"
        ></div>
        <div class="legend-item-title">
          <span>{{ item.name }}</span>
          <span>({{ item.hasOwnProperty('percentage') ? (item.percentage * 100).toFixed(0) : percentageArray[index] }}%)</span>
        </div>
      </div>
      <div class="lengend-item-content">
        <div class="legend-item-value">{{ isNaN(item.value) || item.value === null ? item.value : item.value.toLocaleString() }}</div>
        <div class="legend-item-word">{{ $t('explore.statisticsCenter.times') }}</div>
      </div>
    </div>
  </div>
</template>
<script setup>
import { computed } from 'vue'
import { calculatePercentage } from '@/utils/index.js'
const props = defineProps({
  data: Array,
  color: Array
})

const percentageArray = computed(() =>
  calculatePercentage(
    props.data?.map((item) => item.value),
    2
  )
)
</script>
<style lang="scss">
.legend {
  padding: 20px;
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  // row-gap: 20px;
  align-items: center;
  gap: 20px;

  .legend-item {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 16px;
    padding-left: 20px;
    padding-right: 30px;
    border-right: 1px solid rgb(221, 221, 221);
    height: 70px;
    .title {
      display: flex;
      align-items: center;
      flex-direction: row;
      width: 100px;

      .legend-item-color {
        width: 10px;
        height: 10px;
        border-radius: 5px;
        margin-right: 4px;
      }

      .legend-item-title {
        min-width: 77px;
        color: rgb(62, 63, 67);
        font-size: 14px;
        display: flex;
        gap: 10px;
      }
    }

    .lengend-item-content {
      display: flex;
      align-items: center;
      gap: 10px;

      .legend-item-value {
        min-width: 12px;
        color: #1f1f21;
        font-size: 24px;
        font-weight: 500;
      }
      .legend-item-word {
        color: #1f1f21;
        font-size: 14px;
        font-weight: 400;
        margin-top: 8px;
      }
    }
  }
  .legend-item:nth-child(2),
  .legend-item:nth-child(4) {
    border-right: none;
  }
}
</style>
