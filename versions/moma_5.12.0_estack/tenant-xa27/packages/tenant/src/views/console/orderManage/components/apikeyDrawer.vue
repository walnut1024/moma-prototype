<template>
  <e-drawer
    v-model="drawerVisible"
    :title="$t('common.usageDetails')"
    width="766"
    class-name="token-usage-drawer"
    transfer
    @on-close="handleClose"
  >
    <e-tabs
      v-model="currentTab"
      :animated="false"
    >
      <e-tab-pane
        :label="$t('orderManage.apikeyDrawer.totalUsage')"
        name="total"
        ><span></span>
      </e-tab-pane>
      <e-tab-pane
        :label="$t('orderManage.apikeyDrawer.modelUsage')"
        name="model"
        ><span></span>
      </e-tab-pane>
    </e-tabs>
    <div v-if="currentTab === 'total'">
      <div class="chart-container">
        <div>
          <span class="title">{{ totalUsageTitle }}{{ $t('orderManage.apikeyDrawer.tokenTrendTitle') }}</span>
          <span class="unit">(tokens)</span>
        </div>
        <div class="time-tabs">
          <div
            v-for="item in timeTabList"
            :key="item.value"
            class="time-tab"
            :class="{ 'active-tab': activeTimeTab === item.value }"
            @click="handleTimeTabChange(item.value)"
          >
            {{ item.label }}
          </div>
        </div>
        <div class="chart">
          <p v-if="usageErrors.daily" role="alert">{{ usageErrors.daily }}</p>
          <LineChart
            v-else-if="totalUsageTrendXaxis.length > 0"
            :data="totalUsageTrendXaxis"
            :data-yaxis="totalUsageTrendYaxis"
            :legend="totalUsageTrendLegend"
            :color="totalUsageTrendColor"
            tooltip-unit="tokens"
            :area-color="totalUsageTrendAreaColor"
          />
          <ImageEmpty v-else />
        </div>
        <e-spin
          :show="totalUsageTrendLoading"
          fix
        ></e-spin>
      </div>
      <div class="chart-container second-chart">
        <div>
          <span class="title">{{ $t('orderManage.apikeyDrawer.minuteTokenTrendTitle') }}</span>
          <span class="unit">(tokens)</span>
        </div>
        <div class="time-select">
          <e-date-picker
            type="datetimerange"
            :placeholder="$t('orderManage.dateTimeRangePlaceholder')"
            style="width: 364px"
            :model-value="[minuteChartStartTime, minuteChartEndTime]"
            confirm
            :clearable="false"
            :time-picker-options="{ steps: [1, 1, 60] }"
            @on-change="onChartDateChange"
            @on-ok="onConfirmChartTime"
            @on-clear="onClearChartTime"
          ></e-date-picker>
        </div>
        <div class="chart">
          <p v-if="usageErrors.minute" role="alert">{{ usageErrors.minute }}</p>
          <LineChart
            v-else-if="minuteUsageTrendXaxis.length > 0"
            :data="minuteUsageTrendXaxis"
            :data-yaxis="minuteUsageTrendYaxis"
            :legend="minuteUsageTrendLegend"
            :color="minuteUsageTrendColor"
            tooltip-unit="tokens"
            :area-color="minuteUsageTrendAreaColor"
          />
          <ImageEmpty v-else />
        </div>
        <e-spin
          :show="minuteUsageTrendLoading"
          fix
        ></e-spin>
      </div>
    </div>
    <div
      v-else-if="currentTab === 'model'"
      class="tab-content"
    >
      <div class="total-header">
        <e-date-picker
          type="daterange"
          :placeholder="$t('orderManage.dateRangePlaceholder')"
          style="width: 364px"
          :model-value="[detailStartTime, detailEndTime]"
          confirm
          :clearable="false"
          @on-change="onDetailDateChange"
          @on-ok="onConfirmDetailTime"
          @on-clear="onClearDetailTime"
        ></e-date-picker>
      </div>
      <p v-if="usageErrors.models" role="alert">{{ usageErrors.models }}</p>
      <e-table
        v-else
        :columns="columns"
        :data="modelUsageList"
      >
        <template #modelType="{ row }">
          <span>{{ getDomainTypeLabel(t, row.modelType) }}</span>
        </template>
        <template #totalTokens="{ row }">
          <span>{{ formatTokens(row.totalTokens) }}</span>
        </template>
        <template #inputTokens="{ row }">
          <span>{{ formatTokens(row.inputTokens) }}</span>
        </template>
        <template #outputTokens="{ row }">
          <span>{{ formatTokens(row.outputTokens) }}</span>
        </template>
        <template #adjustedTotalTokens="{ row }">
          <span>{{ formatTokens(row.adjustedTotalTokens) }}</span>
        </template>
      </e-table>
      <e-spin
        :show="modelUsageLoading"
        fix
      ></e-spin>
    </div>
  </e-drawer>
</template>
<script setup>
import { ref, watch, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import dayjs from 'dayjs'
import LineChart from './lineChart.vue'
import ImageEmpty from '@/views/console/components/imageEmpty.vue'
import { useProxy } from '@/utils/vueApis.js'
import { queryTotalUsageTrend, queryminuteUsageTrend, queryModelUsageList } from '@/api/newOrder'
import { buildDomainTypeOptions, getDomainTypeLabel } from '@moma/shared'
import { getArrayPayload } from '@/utils/momaContext'
import { useRoute } from 'vue-router'
import HeaderFilter from '../../components/HeaderFilter'

const { t } = useI18n()
const route = useRoute()
const proxy = useProxy()

const drawerVisible = ref(false)
const currentApiKeyId = ref(null)
const currentTab = ref('total')
const usageErrors = ref({ daily: '', minute: '', models: '' })
const usageRequests = { daily: 0, minute: 0, models: 0 }

const timeTabList = computed(() => [
  {
    label: t('orderManage.apikeyDrawer.today'),
    value: 1
  },
  {
    label: t('orderManage.apikeyDrawer.last7days'),
    value: 7
  },
  {
    label: t('orderManage.apikeyDrawer.last30days'),
    value: 30
  }
])
const activeTimeTab = ref(1)
const totalUsageTitle = computed(() => {
  return timeTabList.value.find((item) => item.value === activeTimeTab.value).label
})
// token总用量趋势
const totalUsageTrendXaxis = ref([])
const totalUsageTrendYaxis = ref([[], []])
const totalUsageTrendLegend = computed(() => [t('orderManage.apikeyDrawer.tokenUsage'), t('orderManage.apikeyDrawer.deductedUsage')])
const totalUsageTrendColor = ['#1A6AFF', '#9B5FFF']
const totalUsageTrendAreaColor = [
  ['rgba(51, 125, 255, 0.2)', 'rgba(196, 196, 196, 0)'],
  ['rgba(155, 95, 255, 0.2)', 'rgba(155, 95, 255, 0)']
]
const totalUsageTrendLoading = ref(false)

const minuteChartStartTime = ref(dayjs().startOf('hour').format('YYYY-MM-DD HH:mm:ss'))
const minuteChartEndTime = ref(dayjs().startOf('minute').format('YYYY-MM-DD HH:mm:ss'))
// 分钟用量趋势
const minuteUsageTrendXaxis = ref([])
const minuteUsageTrendYaxis = ref([[], [], []])
const minuteUsageTrendLegend = computed(() => [
  t('orderManage.apikeyDrawer.totalTokens'),
  t('orderManage.apikeyDrawer.inputTokens'),
  t('orderManage.apikeyDrawer.outputTokens')
])
const minuteUsageTrendColor = ['#1A6AFF', '#9B5FFF', '#00A706']
const minuteUsageTrendAreaColor = [
  ['rgba(51, 125, 255, 0.2)', 'rgba(196, 196, 196, 0)'],
  ['rgba(155, 95, 255, 0.2)', 'rgba(155, 95, 255, 0)'],
  ['rgba(0, 167, 6, 0.2)', 'rgba(0, 167, 6, 0)']
]
const minuteUsageTrendLoading = ref(false)

const detailStartTime = ref(dayjs().format('YYYY-MM-DD'))
const detailEndTime = ref(dayjs().format('YYYY-MM-DD'))
const dataPickerOptions = computed(() => ({
  disabledDate(currentDate) {
    const date = dayjs().valueOf()
    const time = dayjs(currentDate).valueOf()
    return time > date
  }
}))
const modelUsageList = ref([])
const modelUsageLoading = ref(false)
const selectedDomainType = ref([])
// APIKey 用量接口（litellm）专用枚举子集（SORT=重排/VOICE=音频，文案经 shared modelDomain 注册表）
const domainTypeFilter = computed(() => buildDomainTypeOptions(t, ['TEXT', 'VISION', 'VECTOR', 'SORT', 'VOICE']))
const columns = computed(() => [
  {
    title: t('orderManage.apikeyDrawer.modelName'),
    key: 'modelName',
    tooltip: true,
    width: 100
  },
  {
    title: t('orderManage.column.modelCategory'),
    slot: 'modelType',
    tooltip: true,
    width: 120,
    renderHeader: (h, { row }) => {
      return h('span', [
        h('span', t('orderManage.column.modelCategory')),
        h(HeaderFilter, {
          filters: domainTypeFilter.value,
          onConfirm: (val) => {
            selectedDomainType.value = val
            getModelUsageList()
          }
        })
      ])
    }
  },
  {
    title: t('orderManage.apikeyDrawer.callVolumeTotal'),
    slot: 'totalTokens'
  },
  {
    title: t('orderManage.apikeyDrawer.callVolumeInput'),
    slot: 'inputTokens'
  },
  {
    title: t('orderManage.apikeyDrawer.callVolumeOutput'),
    slot: 'outputTokens'
  },
  {
    title: t('orderManage.apikeyDrawer.deductedAfter'),
    slot: 'adjustedTotalTokens'
  }
])

async function loadUsage(kind, loading, request, update) {
  const sequence = ++usageRequests[kind]
  loading.value = true
  usageErrors.value[kind] = ''
  update([])
  try {
    const rows = getArrayPayload(await request())
    if (sequence === usageRequests[kind]) update(rows)
  } catch (error) {
    if (sequence === usageRequests[kind]) usageErrors.value[kind] = error?.message || t('status.failed')
  } finally {
    if (sequence === usageRequests[kind]) loading.value = false
  }
}

const getTotalUsageTrend = () => loadUsage('daily', totalUsageTrendLoading,
  () => queryTotalUsageTrend(currentApiKeyId.value, route.query.tokenPlanPoolId, activeTimeTab.value),
  (rows) => {
    totalUsageTrendXaxis.value = rows.map(row => row.date)
    totalUsageTrendYaxis.value = [rows.map(row => row.totalTokens ?? null), rows.map(row => row.adjustedTotalTokens ?? null)]
  }
)

const handleTimeTabChange = (value) => {
  activeTimeTab.value = value
  getTotalUsageTrend()
}

const getMinuteUsageTrend = () => loadUsage('minute', minuteUsageTrendLoading,
  () => queryminuteUsageTrend(currentApiKeyId.value, route.query.tokenPlanPoolId, minuteChartStartTime.value, minuteChartEndTime.value),
  (rows) => {
    minuteUsageTrendXaxis.value = rows.map(row => row.time)
    minuteUsageTrendYaxis.value = [rows.map(row => row.totalTokens ?? null), rows.map(row => row.inputTokens ?? null), rows.map(row => row.outputTokens ?? null)]
  }
)

const onChartDateChange = (dateTimeRange) => {
  minuteChartStartTime.value = dateTimeRange[0]
  minuteChartEndTime.value = dateTimeRange[1]
}

const onConfirmChartTime = () => {
  // 计算时间差（以分钟为单位）
  const diffInMinutes = dayjs(minuteChartEndTime.value).diff(dayjs(minuteChartStartTime.value))

  // 如果时间差超过60分钟（1小时），不允许修改
  if (Math.abs(diffInMinutes) > 3600000) {
    // 可根据项目实际情况选择提示方式
    // 这里直接 return 不更新值
    minuteChartStartTime.value = ''
    minuteChartEndTime.value = ''
    proxy.$Message.error(t('orderManage.apikeyDrawer.max1hourRange'))
    return
  }
  getMinuteUsageTrend()
}

const onClearChartTime = () => {
  minuteChartStartTime.value = ''
  minuteChartEndTime.value = ''
  getMinuteUsageTrend()
}

const getModelUsageList = () => loadUsage('models', modelUsageLoading,
  () => queryModelUsageList(currentApiKeyId.value, route.query.tokenPlanPoolId, detailStartTime.value, detailEndTime.value, selectedDomainType.value),
  (rows) => { modelUsageList.value = rows }
)

const onDetailDateChange = (dateTimeRange) => {
  detailStartTime.value = dateTimeRange[0]
  detailEndTime.value = dateTimeRange[1]
}

const onConfirmDetailTime = () => {
  getModelUsageList()
}

const onClearDetailTime = () => {
  detailStartTime.value = ''
  detailEndTime.value = ''
  getModelUsageList()
}

const initData = () => {
  currentTab.value = 'total'
  activeTimeTab.value = 1
  minuteChartStartTime.value = dayjs().startOf('hour').format('YYYY-MM-DD HH:mm:ss')
  minuteChartEndTime.value = dayjs().startOf('minute').format('YYYY-MM-DD HH:mm:ss')
  detailStartTime.value = dayjs().format('YYYY-MM-DD')
  detailEndTime.value = dayjs().format('YYYY-MM-DD')
  selectedDomainType.value = []
  getTotalUsageTrend()
  getMinuteUsageTrend()
  getModelUsageList()
}

const handleClose = () => {
  drawerVisible.value = false
  window.parent.postMessage({ isShowMask: false })
}

const formatTokens = (num) => {
  if (num == null || num === '') return '—'
  return Number(num).toLocaleString('en-US')
}

watch(
  () => drawerVisible.value,
  () => {
    window.parent.postMessage({ isShowMask: drawerVisible.value })
  }
)

defineExpose({ drawerVisible, currentApiKeyId, initData })
</script>
<style lang="scss" scoped>
:global(.token-usage-drawer .haloe-drawer-body) {
  padding-top: 12px;
}
:global(.token-usage-drawer .haloe-tabs-line > .haloe-tabs-bar:not(.haloe-tabs-bar-vertical)) {
  border-bottom-color: var(--xa-divider, #e7e9ef);
}
.tab-content {
  position: relative;
}
.chart-container {
  height: 324px;
  border: 1px solid #cdd3e3;
  border-radius: 8px;
  padding: 20px 24px;
  position: relative;

  .title {
    color: #0f0f10;
    font-weight: 500;
    font-size: 14px;
  }
  .unit {
    color: #1f1f21;
    margin-left: 4px;
  }

  .time-tabs {
    height: 28px;
    width: 260px;
    border-radius: 4px;
    background-color: rgba(225, 229, 240, 0.5);
    display: flex;
    justify-content: center;
    align-items: center;
    margin: 12px 0;

    .time-tab {
      height: 20px;
      padding: 0 24px;
      line-height: 20px;
      border-radius: 6px;
      color: #1f1f21;
      cursor: pointer;
    }

    .active-tab {
      background-color: #ffffff;
      color: #1a6aff;
    }
  }

  .time-select {
    margin: 12px 0;
  }

  .chart {
    height: 210px;
  }
}

.second-chart {
  margin-top: 24px;
}
.total-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}
</style>
