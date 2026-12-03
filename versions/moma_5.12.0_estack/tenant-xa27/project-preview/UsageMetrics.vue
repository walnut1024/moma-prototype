<template>
  <section class="xa-list metric-overview" :class="{ 'xa-usage-metrics': showCache }">
    <div class="metric-heading">
      <h2 class="section-title">指标总览</h2>
      <div v-if="period || $slots.period" class="home-metric-period">
        <span v-if="period" class="list-note">{{ period }}</span>
        <slot name="period" />
      </div>
    </div>
    <div class="metric-cards" :class="{ 'metric-cards-with-cache': showCache }">
      <div v-for="item in cards" :key="item.label" class="metric-card">
        <span class="metric-label">
          <MetricIcon :kind="item.icon" />
          {{ item.label }}
        </span>
        <strong>{{ item.value }}</strong>
        <small v-if="previousRecords && item.change !== undefined" class="metric-comparison">
          <span>环比</span> <b v-if="item.change !== null">{{ item.change }}</b><span v-else>无可比数据</span>
        </small>
        <small class="metric-note">{{ item.note }}</small>
      </div>
    </div>
    <div v-if="resources.length" class="metric-cards metric-cards--resources">
      <div v-for="item in resources" :key="item.action" class="metric-card">
        <span class="metric-label">
          <MetricIcon :kind="item.icon" />
          {{ item.label }}
        </span>
        <strong>{{ number(item.count) }}</strong>
        <e-button type="text" class="metric-link" :aria-label="item.label + ' 查看详情'"
          @click="$emit('navigate', item.action)">查看详情</e-button>
      </div>
    </div>
  </section>
</template>

<script setup>
import MetricIcon from './MetricIcon.vue'
import { computed } from 'vue'
import { metrics, money, number, usageChannel } from './demo'

const props = defineProps({
  records: Array, previousRecords: Array, period: String, showCache: Boolean,
  showCost: { type: Boolean, default: true }, resources: { type: Array, default: () => [] }
})
defineEmits(['navigate'])
const summary = computed(() => metrics(props.records))
const previous = computed(() => metrics(props.previousRecords || []))
const subscriptionTokens = computed(() => (props.records || []).reduce((sum, record) =>
  record.status === 'success' && usageChannel(record) === 'subscription' ? sum + (record.input || 0) + (record.output || 0) : sum, 0))
const paygTokens = computed(() => (props.records || []).reduce((sum, record) =>
  record.status === 'success' && usageChannel(record) === 'credit' ? sum + (record.input || 0) + (record.output || 0) : sum, 0))
const percentage = new Intl.NumberFormat('zh-CN', { style: 'percent', maximumFractionDigits: 1 })
const percentageChange = new Intl.NumberFormat('zh-CN', { style: 'percent', maximumFractionDigits: 1, signDisplay: 'exceptZero' })
const pointChange = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 1, signDisplay: 'exceptZero' })
function relativeChange(field) {
  const baseline = previous.value[field]
  return baseline > 0 ? percentageChange.format((summary.value[field] - baseline) / baseline) : null
}
const cards = computed(() => [
  { icon: 'requests', label: '请求数', value: number(summary.value.requests), change: relativeChange('requests'), note: '已进入推理的请求' },
  { icon: 'tokens', label: props.showCache ? 'Token 总量' : '总 Token', value: number(summary.value.tokens), change: relativeChange('tokens'), note: '输入 + 输出' },
  ...(props.showCost
    ? [{ icon: 'cost', label: '费用', value: money(summary.value.cost), change: relativeChange('cost'), note: '按当前费率估算' }]
    : [
      { icon: 'subscription', label: '套内额度消耗', value: number(subscriptionTokens.value), note: '订阅实例抵扣' },
      { icon: 'tokens', label: '按量 Token', value: number(paygTokens.value), note: '按量计费渠道' }
    ]),
  ...(props.showCache ? [{
    icon: 'cache',
    label: '缓存命中',
    value: summary.value.cacheRate === null ? '—' : percentage.format(summary.value.cacheRate),
    note: summary.value.cacheRate === null ? '暂无缓存统计' : '命中 ' + number(summary.value.cachedInputTokens) + ' 个输入 Token'
  }] : []),
  {
    icon: 'success',
    label: '成功率', value: summary.value.rate === null ? '—' : percentage.format(summary.value.rate),
    change: summary.value.rate === null || previous.value.rate === null
      ? null : pointChange.format((summary.value.rate - previous.value.rate) * 100) + ' 个百分点',
    note: '策略拒绝 ' + summary.value.rejected + ' 次'
  }
])
</script>

<style scoped lang="scss">
.metric-overview {
  container-type: inline-size;
}

.metric-cards {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.metric-card {
  box-sizing: border-box;
  display: flex;
  flex: 1 0 calc((100% - 48px) / 5);
  flex-direction: column;
  min-width: 0;
  padding: 12px;
  border: 1px solid var(--workspace-divider);
  border-radius: 8px;
  background: var(--workspace-page);

  strong {
    display: block;
    margin: 8px 0 4px;
    color: var(--workspace-text);
    font-size: var(--xa-metric-size, 24px);
    font-weight: 600;
    line-height: var(--xa-metric-leading, 32px);
    font-variant-numeric: tabular-nums;
    overflow-wrap: anywhere;
  }

  small {
    display: block;
    color: var(--workspace-muted);
    font-size: 12px;
    line-height: 18px;
  }

  .metric-comparison {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    margin-bottom: 2px;

    b {
      color: var(--workspace-text);
      font-weight: 600;
      font-variant-numeric: tabular-nums;
    }
  }

  .metric-note { margin-top: auto; }
}

.metric-cards-with-cache .metric-card {
  flex-basis: calc((100% - 60px) / 6);
}

.metric-cards--resources {
  margin-top: 12px;

  .metric-card { flex-basis: calc((100% - 24px) / 3); }
  .metric-link { align-self: flex-start; padding-inline: 0; }
}

.metric-label {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--workspace-text);
  font-size: var(--xa-body-size, 14px);
  line-height: var(--xa-body-leading, 20px);
}


@container (max-width: 880px) {
  .metric-cards .metric-card { flex-basis: calc((100% - 24px) / 3); }
}

@container (max-width: 600px) {
  .metric-cards .metric-card { flex-basis: calc((100% - 12px) / 2); }
}

@container (max-width: 340px) {
  .metric-cards .metric-card { flex-basis: 100%; }
}
</style>
