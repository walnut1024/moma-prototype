<template>
  <section class="metrics-overview xa-usage-metrics">
    <div
      v-if="title"
      class="metrics-overview-header"
    >
      <h3 class="overview-title">{{ title }}</h3>
    </div>
    <div class="metrics-strip">
      <div
        v-for="(item, index) in metrics"
        :key="item.key || index"
        class="metric-item"
      >
        <div class="metric-heading">
          <svg
            class="metric-icon"
            :data-metric="item.key"
            viewBox="0 0 20 20"
            width="20"
            height="20"
            fill="currentColor"
            fill-rule="evenodd"
            aria-hidden="true"
          >
            <path :d="metricIcons[item.key] || metricIcons.modelCount" />
          </svg>
          <span class="metric-label">{{ item.label }}</span>
        </div>
        <div class="metric-value">
          <strong>{{ item.value }}</strong>
          <small v-if="item.unit">{{ item.unit }}</small>
        </div>
        <div
          v-if="item.comparison"
          class="metric-comparison"
        >
          <span>{{ $t('xaActivity.comparison') }}</span>
          <span>{{ item.comparison }}</span>
        </div>
      </div>
    </div>
    <e-spin
      :show="loading"
      fix
    />
  </section>
</template>

<script setup>
// 各模型子类型共用卡片布局，指标键负责选择图标，指标值由调用方提供。
const metricIcons = {
  modelCount:
    'M3.4 3h5.1c.5 0 .9.4.9.9V9H3.4a.9.9 0 0 1-.9-.9V3.9c0-.5.4-.9.9-.9Zm7.2 0h6c.5 0 .9.4.9.9v4.2c0 .5-.4.9-.9.9h-6V3ZM2.5 11h6.9v6H3.4a.9.9 0 0 1-.9-.9V11Zm8.1 0h6.9v5.1c0 .5-.4.9-.9.9h-6v-6Z',
  successCalls: 'M10 2.5a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15ZM8.8 11.6l-2-2-1.1 1.1 3.1 3.1 5.5-5.5-1.1-1.1-4.4 4.4Z',
  failedCalls:
    'M10 2.5a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15ZM7.4 6.3 10 8.9l2.6-2.6 1.1 1.1-2.6 2.6 2.6 2.6-1.1 1.1-2.6-2.6-2.6 2.6-1.1-1.1 2.6-2.6-2.6-2.6 1.1-1.1Z',
  totalTokens:
    'M10 2 2.2 6.2 10 10.4l7.8-4.2L10 2ZM2.2 9.1 10 13.3l7.8-4.2v2.3L10 15.6l-7.8-4.2V9.1Zm0 4.1 7.8 4.2 7.8-4.2v2.3L10 19.7l-7.8-4.2v-2.3Z',
  promptTokens: 'M9 2h2v6l2.1-2.1 1.4 1.4L10 12 5.5 7.3l1.4-1.4L9 8V2ZM3 11h2v3h10v-3h2v5.2c0 .4-.4.8-.8.8H3.8a.8.8 0 0 1-.8-.8V11Z',
  completionTokens: 'M9 11V5.9L6.9 8 5.5 6.6 10 2l4.5 4.6L13.1 8 11 5.9V11H9Zm-6 0h2v3h10v-3h2v5.2c0 .4-.4.8-.8.8H3.8a.8.8 0 0 1-.8-.8V11Z',
  avgTokensPerRequest: 'M3 13h3v4H3v-4Zm5-6h3v10H8V7Zm5 3h3v7h-3v-7ZM3 4h13v1.4H3V4Z',
  cost: 'M10 2.5a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15Zm-.7 11v-2H6.9v-1.1h2.4v-.9H6.9V8.4h1.7L6.9 5.9h1.6L10 8.2l1.5-2.3h1.6l-1.7 2.5h1.7v1.1h-2.4v.9h2.4v1.1h-2.4v2H9.3Z',
  successRate: 'M9 2.4a7.6 7.6 0 1 0 8.6 8.6H9V2.4Zm2 .1v6.6h6.6A7.7 7.7 0 0 0 11 2.5Z',
  cacheHitRate:
    'M10 2.4c4 0 6.5 1.3 6.5 2.8S14 8 10 8 3.5 6.7 3.5 5.2 6 2.4 10 2.4ZM3.5 7.8C5 8.9 7.3 9.5 10 9.5s5-.6 6.5-1.7v2.5L13.7 9l-4.1 5.3h2.6l-.8 3.4H10c-4 0-6.5-1.3-6.5-2.8v-2c1.1.7 2.5 1.2 4.2 1.4v-1.4c-2.6-.4-4.2-1.3-4.2-2.4V7.8Zm11.1 3-.8 3h2l-3.6 4.4.7-2.8H11l3.6-4.6Z',
  videoSeconds: 'M3.4 4.7h8.5c.8 0 1.4.6 1.4 1.4v1.8L17 5.6v8.8l-3.7-2.3v1.8c0 .8-.6 1.4-1.4 1.4H3.4c-.8 0-1.4-.6-1.4-1.4V6.1c0-.8.6-1.4 1.4-1.4Z',
  imageCount:
    'M3.3 3.5h13.4c.7 0 1.3.6 1.3 1.3v10.4c0 .7-.6 1.3-1.3 1.3H3.3c-.7 0-1.3-.6-1.3-1.3V4.8c0-.7.6-1.3 1.3-1.3Zm8.6 4.2a1.4 1.4 0 1 0 2.8 0 1.4 1.4 0 0 0-2.8 0ZM4 14h12l-3.3-3.8-2.5 2.1-2.6-3L4 14Z',
  audioSeconds:
    'M10 2.5c1.5 0 2.7 1.2 2.7 2.7v4.3a2.7 2.7 0 1 1-5.4 0V5.2c0-1.5 1.2-2.7 2.7-2.7ZM4.9 9.1h1.5v.4a3.6 3.6 0 1 0 7.2 0v-.4h1.5v.4c0 2.6-1.9 4.7-4.4 5.1v1.5h2.1v1.4H7.2v-1.4h2.1v-1.5a5.2 5.2 0 0 1-4.4-5.1v-.4Z',
  characters:
    'M4 2.5h8.7l3.3 3.3v10.5c0 .7-.5 1.2-1.2 1.2H4c-.7 0-1.2-.5-1.2-1.2V3.7C2.8 3 3.3 2.5 4 2.5Zm1.5 5.2h7v-1.3h-7v1.3Zm0 3.3h7V9.7h-7V11Zm0 3.3h5.5V13H5.5v1.3Z'
}

defineProps({
  title: {
    type: String,
    default: ''
  },
  // [{ label: string, value: string | number, unit?: string, key?: string }]
  metrics: {
    type: Array,
    default: () => []
  },
  // 加载态：为 true 时以 e-spin 遮罩整个卡片
  loading: {
    type: Boolean,
    default: false
  }
})
</script>

<style lang="scss" scoped>
.metrics-overview {
  // e-spin fix 以该容器为遮罩范围
  position: relative;
  margin-top: 16px;
  padding: 20px 24px;
  border-radius: 12px;
  background: #fff;
}

.metrics-overview-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 0 0 14px;
}

.overview-title {
  position: relative;
  margin: 0;
  padding-left: 12px;
  color: #0f0f10;
  font-size: 16px;
  font-weight: 600;
  line-height: 24px;

  &::before {
    position: absolute;
    top: 3px;
    left: 0;
    width: 4px;
    height: 18px;
    border-radius: 0 2px 2px 0;
    background: #1a6aff;
    content: '';
  }
}

.metric-comparison {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  margin-top: 6px;
  color: #5c6a87;
  font-size: 12px;
  line-height: 18px;
}

.metrics-strip {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, max(150px, calc((100% - 48px) / 5))), 1fr));
  gap: 12px;
}

.metric-item {
  min-width: 0;
  padding: 12px 16px;
  border-radius: var(--haloe-radius-md, 8px);
  background: var(--xa-page-background, #f6f7fb);
}

.metric-heading {
  min-width: 0;
  display: flex;
  align-items: flex-start;
  gap: 8px;
}

.metric-icon {
  flex: none;
  color: var(--haloe-primary, #1a6aff);

  &[data-metric='successCalls'],
  &[data-metric='successRate'] {
    color: var(--haloe-success, #0bb231);
  }

  &[data-metric='failedCalls'] {
    color: var(--haloe-fail, #e63a2e);
  }
}

.metric-label {
  display: block;
  min-width: 0;
  color: #646a73;
  font-size: 13px;
  line-height: 20px;
  overflow-wrap: anywhere;
}

.metric-value {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  column-gap: 4px;
  margin-top: 6px;

  strong {
    min-width: 0;
    color: #1f2329;
    font-size: 26px;
    font-weight: 600;
    line-height: 32px;
    font-variant-numeric: tabular-nums;
    overflow-wrap: anywhere;
  }

  small {
    color: #8f959e;
    font-size: 12px;
  }
}
</style>
