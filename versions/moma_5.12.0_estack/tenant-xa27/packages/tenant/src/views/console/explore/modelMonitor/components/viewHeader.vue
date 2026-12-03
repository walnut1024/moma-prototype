<template>
  <div class="view-header">
    <div class="title-wrapper">
      <div class="left"></div>
      <div class="title">{{ title }}</div>
    </div>
    <div
      v-if="showSwitch"
      class="view-switch"
    >
      <div
        class="view-item"
        :class="{ 'view-item--active': modelValue === 'chart' }"
        @click="onSwitch('chart')"
      >
        <SvgIcon
          name="chart"
          :width="16"
          :height="16"
        />
        <span>{{ $t('explore.statisticsCenter.chartView') }}</span>
      </div>
      <div class="view-divider"></div>
      <div
        class="view-item"
        :class="{ 'view-item--active': modelValue === 'list' }"
        @click="onSwitch('list')"
      >
        <SvgIcon
          name="list"
          :width="16"
          :height="16"
        />
        <span>{{ $t('explore.statisticsCenter.listView') }}</span>
      </div>
    </div>
  </div>
</template>

<script setup>
// 观测列表头部：标题 + 图表/列表视图切换，通过 v-model 同步当前视图
const props = defineProps({
  title: {
    type: String,
    default: ''
  },
  // 当前视图：'chart' | 'list'
  modelValue: {
    type: String,
    default: 'chart'
  },
  // 是否展示图表/列表视图切换
  showSwitch: {
    type: Boolean,
    default: true
  }
})

const emit = defineEmits(['update:modelValue', 'change'])

// 点击切换视图：重复点击当前视图不触发 change，避免多余请求
const onSwitch = (view) => {
  if (view === props.modelValue) {
    return
  }
  emit('update:modelValue', view)
  emit('change', view)
}
</script>

<style lang="scss" scoped>
.view-header {
  width: 100%;
  margin-bottom: 12px;
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;

  .title-wrapper {
    display: flex;
    flex-direction: row;
    align-items: center;
  }

  .left {
    width: 4px;
    height: 18px;
    border-radius: 0px 2px 2px 0px;
    background: rgb(26, 106, 255);
  }

  .title {
    margin-left: 8px;
    color: #0f0f10;
    font-size: 16px;
    font-weight: 600;
    line-height: 22px;
    letter-spacing: 0px;
    text-align: left;
  }

  .view-switch {
    display: flex;
    flex-direction: row;
    align-items: center;

    .view-item {
      display: flex;
      align-items: center;
      cursor: pointer;
      color: rgb(51, 51, 51);
      font-size: 14px;
      line-height: 22px;

      .svg-icon {
        margin-right: 4px;
      }

      &--active {
        color: rgb(51, 125, 255);
      }
    }

    .view-divider {
      width: 1px;
      height: 14px;
      margin: 0 12px;
      background: rgb(225, 229, 238);
    }
  }
}
</style>
