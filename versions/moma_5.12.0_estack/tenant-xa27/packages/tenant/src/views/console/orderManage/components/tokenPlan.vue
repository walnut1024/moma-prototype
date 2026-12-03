<template>
  <div>
    <div class="alert">
      <e-alert type="info"
        ><template #desc>
          <p>
            {{ $t('orderManage.tokenPlan.alertTeamModels', { models: teamModelSummary }) }}
            <ModelDiscountTooltip placement="top-end">
              <span class="api-style">{{ $t('orderManage.tokenPlanSpecBase.allModelsAndDeduction') }}</span>
            </ModelDiscountTooltip>
          </p>
          <p>
            {{ $t('orderManage.tokenPlan.alertToolCall') }}
            <AccessAddressTooltip placement="top-start">
              <span class="api-style">{{ $t('orderManage.tokenPlanAccessAddress') }}</span>
            </AccessAddressTooltip>
          </p>
        </template></e-alert
      >
    </div>
  </div>
  <div class="search-content">
    <div class="order-left">
      <e-button
        type="primary"
        icon="a-ShoppingCart"
        @click="orderTokenPlan"
        :disabled="!hasOrderRole"
        >{{ $t('orderManage.orderNow') }}</e-button
      >
    </div>
    <div class="order-right">
      <e-input
        v-model="keyword"
        :placeholder="t('orderManage.tokenPlan.searchByName')"
        :icon="keyword.length > 0 ? 'close' : 'search'"
        style="width: 250px; margin-right: 15px"
        @on-change="handleKeywordChange"
        @on-enter="onSubmit"
        @on-click="handleKeywordClick"
      >
      </e-input>
      <span class="icon-container">
        <e-icon
          type="refresh"
          size="16"
          @click="onRefresh"
        >
        </e-icon>
      </span>
    </div>
  </div>
  <e-table
    :columns="columns"
    :data="pluginData"
    :loading="store.loadingStore.status"
    :row-key="(row) => row.instanceId"
    fixed-shadow="auto"
  >
    <template #resourceStatus="{ row }">
      <span>
        <e-tag
          :color="getColorByValue(row.resourceStatus)"
          dark
          >{{ getLabelByValue(row.resourceStatus) }}</e-tag
        >
      </span>
    </template>
    <template #remainingResourcePoint="{ row }">
      <!-- 用量不可信时显示「—」而不是 0：数据层不可用时后端按 0 兜底（JIUTIAN-16210），
           直接渲染会被误读成"没消耗"，实际只是查不到 -->
      <e-tooltip
        v-if="row.usageAvailable === false"
        :content="usageUnavailableTip(row, t)"
      >
        <span class="font-gray">—</span>
      </e-tooltip>
      <div v-else-if="row.remainingResourcePoint !== null && row.remainingResourcePoint !== undefined">
        <div>{{ formatExactTokens(row.remainingResourcePoint) }}</div>
        <div
          v-if="formatApproxTokens(row.remainingResourcePoint)"
          class="font-gray"
        >
          {{ formatApproxTokens(row.remainingResourcePoint) }}
        </div>
      </div>
      <span v-else>--</span>
    </template>
    <template #expireTime="{ row }">
      <div v-if="row.expireTime">
        <div
          v-if="row.ordered"
          :class="dateColor(row.expireTime)"
        >
          <span v-if="calculateDateDifference(row.expireTime) > 0">
            {{ t('orderManage.expiresInDays', { count: calculateDateDifference(row.expireTime) }) }}
          </span>
          <span v-else-if="calculateDateDifference(row.expireTime) === 0"> {{ t('orderManage.expiresWithin24h') }} </span>
          <span v-else>{{ t('orderManage.expired') }}</span>
        </div>
        <div
          v-else
          class="font-gray"
        >
          {{ t('orderManage.status.NOT_ORDERED') }}
        </div>
        <span :class="dateColor(row.expireTime)">{{ row.expireTime }}</span>
      </div>
      <div v-else>--</div>
    </template>
    <template #operation="{ row }">
      <!-- 下沉订单不可操作 -->
      <div v-if="row.orderSource !== 'CHBN'">
        <span
          class="plugin-name"
          @click="handleApiCall(row.instanceId, row.poolId, row.packageName)"
          >{{ t('orderManage.tokenPlan.apiKeyManage') }}</span
        >
        <e-dropdown
          trigger="hover"
          placement="bottom-end"
          transfer
          @on-click="onClickDropdownItem($event, row)"
        >
          <span class="click-item">
            {{ t('orderManage.more') }}
            <e-icon type="chevron-down"></e-icon>
          </span>
          <template #list>
            <e-dropdown-menu>
              <e-dropdown-item
                name="unsubscribe"
                :disabled="!(row.ordered && row.resourceStatus === 'MONTH_EXPIRED_FROZEN')"
              >
                <e-tooltip
                  transfer
                  :content="t('orderManage.codingPlan.expireCanUnsubscribe')"
                  :disabled="row.ordered && row.resourceStatus === 'MONTH_EXPIRED_FROZEN'"
                >
                  <span>{{ t('orderManage.unsubscribe') }}</span>
                </e-tooltip>
              </e-dropdown-item>
            </e-dropdown-menu>
          </template>
        </e-dropdown>
      </div>
      <div v-else>
        <!-- 下沉订单只展示快速配置 -->
        <span
          class="plugin-name"
          @click="handleApiCall(row.instanceId, row.poolId, row.packageName)"
          >{{ t('orderManage.tokenPlan.apiKeyManage') }}</span
        >
      </div>
    </template>
    <template #empty>
      <TableEmpty
        v-if="allTotalSize > 0"
        :desc-text="hasOrderRole ? t('orderManage.emptyFilteredDesc') : t('orderManage.tokenPlan.noOrderSupportTip')"
        :operate-text="t('orderManage.tokenPlan.orderTokenPlanSubscribe')"
        :show-operation="hasOrderRole"
        :show-icon="hasOrderRole"
        @handleClick="orderTokenPlan"
      />
      <TableEmpty
        v-else
        :desc-text="hasOrderRole ? t('orderManage.emptyNoOrderDesc') : t('orderManage.tokenPlan.noOrderSupportTip')"
        :operate-text="t('orderManage.tokenPlan.orderTokenPlanSubscribe')"
        :show-operation="hasOrderRole"
        :show-icon="hasOrderRole"
        @handleClick="orderTokenPlan"
      />
    </template>
  </e-table>
  <e-page
    show-total
    show-sizer
    transfer
    show-elevator
    :total="pageInfo.totalSize"
    :current="pageInfo.offset"
    :page-size="pageInfo.limit"
    :page-size-opts="limitRange"
    @on-change="onPageChange"
    @on-page-size-change="onPageSizeChange"
    style="margin-top: 10px"
  />
  <autoRenew
    ref="autoRenewRef"
    :order-data="saveOrderTimeData"
    @getListInfo="getPoolingData(false, true)"
  />
  <e-modal
    v-model="singleCancelModal"
    :title="t('orderManage.unsubscribe')"
    :ok-text="t('orderManage.unsubscribe')"
    :closable="false"
    :mask-closable="false"
    width="697"
    style="margin-top: 100px"
    class-name="model-footer-no-border"
  >
    <div
      class="tokens-info"
      type="info"
    >
      <div class="top-tips">
        <img src="@/assets/img/alertIcon.svg" /><span style="margin-left: 5px">{{
          t('orderManage.singleUnsubscribeTitle', { name: selectdModelName })
        }}</span>
      </div>
    </div>
    <div class="tokens-inner">{{ t('orderManage.tokenPlan.unsubscribeWarning') }}</div>
    <!-- 退订问卷 -->
    <div class="cancelQuestionnaire">
      <CancelQuestionnaire
        v-if="singleCancelModal"
        @setValidRes="setValidRes"
      />
    </div>
    <template #footer>
      <div class="button-wrap">
        <e-button
          type="secondary"
          no-border
          :disabled="isUnOrdering"
          @click="onSingleCancel"
          >{{ t('common.cancel') }}</e-button
        >
        <e-button
          type="primary"
          :loading="isUnOrdering"
          @click="onSingleCanceOk"
          >{{ t('orderManage.unsubscribe') }}</e-button
        >
      </div>
    </template>
  </e-modal>
</template>
<script setup>
import { pageUrl } from '@moma/shared'
import { useAppConfig } from '@/utils/appConfig'
import { useI18n } from 'vue-i18n'
import { computed, ref, onMounted, onUnmounted, reactive, watch } from 'vue'
import store from '@/store'
import { debounce } from 'lodash-es'
import TableEmpty from '@/views/console/components/tableEmpty.vue'
import { queryOrderInstanceList, queryUserBalanceInfo, upgradeCodingPlan, cancelOrder, querySpecGroupList } from '@/api/newOrder'
import HeaderFilter from '../../components/HeaderFilter'
import autoRenew from './autoRenew.vue'
import { useRouter, useRoute } from 'vue-router'
import CancelQuestionnaire from './cancelQuestionnaire.vue'
import { useProxy } from '@/utils/vueApis.js'
import ModelDiscountTooltip from '@/views/order/components/ModelDiscountTooltip.vue'
import AccessAddressTooltip from '@/views/order/components/AccessAddressTooltip.vue'
import { getModelDiscountList } from '@/views/order/components/tokenPlanDiscount'
import { usageUnavailableTip } from '@/utils/usageUnavailable'

const { t, locale } = useI18n()
const config = useAppConfig()
const { userInfo } = store.userStore

const router = useRouter()
const route = useRoute()
const proxy = useProxy()

const keyword = ref('')
const allTotalSize = ref(0)
const pluginData = ref([])

// 提示条：支持模型摘要（取接口返回的前 6 个模型名，区分大小写；接口未返回前用 multiModel 兜底）
const teamModelSummary = ref(t('orderManage.tokenPlanSpecBase.multiModel'))
onMounted(async () => {
  const list = await getModelDiscountList()
  if (list.length) {
    teamModelSummary.value = list
      .slice(0, 6)
      .map((item) => item.model)
      .join(t('orderManage.tokenPlan.modelSeparator'))
  }
})
const limitRange = [10, 20, 50, 100]
const pageInfo = reactive({
  offset: 1,
  limit: 10,
  totalPage: 0,
  totalSize: 0
})

const selectedPoolId = ref([]) // 已选资源池
const resourceStatus = ref([]) // 已选状态

const autoRenewRef = ref(null)
const saveOrderTimeData = ref({})

const singleCancelModal = ref(false)
const selectdModelName = ref('')
const selectInstanceId = ref('')
const validRes = ref(false) //问卷校验结果标志
const isUnOrdering = ref(false)

const columns = computed(() => [
  {
    title: t('orderManage.tokenPlan.planName'),
    key: 'packageName',
    minWidth: 180,
    tooltip: true,
    fixed: 'left'
  },
  {
    title: t('orderManage.column.specName'),
    key: 'chaGroupName',
    minWidth: 180,
    tooltip: true
  },
  {
    title: t('orderManage.column.status'),
    key: 'resourceStatus',
    slot: 'resourceStatus',
    minWidth: 140,
    renderHeader: (h, { row }) => {
      return h('span', [
        h('span', t('orderManage.column.status')),
        h(HeaderFilter, {
          filters: [
            { label: t('orderManage.status.MONTH_USING'), value: 'MONTH_USING' },
            { label: t('orderManage.status.MONTH_NONE'), value: 'MONTH_NONE' },
            { label: t('orderManage.status.MONTH_EXPIRED_FROZEN'), value: 'MONTH_EXPIRED_FROZEN' },
            { label: t('orderManage.status.PENDING'), value: 'PENDING' },
            // { label: t('orderManage.status.NOT_ORDERED'), value: 'NOT_ORDERED' },
            // { label: t('orderManage.status.FROZEN'), value: 'FROZEN' },
            // { label: t('orderManage.status.FREEZING'), value: 'FREEZING' },
            { label: t('orderManage.status.CANCELING'), value: 'CANCELING' }
            // { label: t('orderManage.status.CANCELED'), value: 'CANCELED' }
          ],
          onConfirm: (val) => {
            resourceStatus.value = val
            pageInfo.offset = 1
            onRefresh()
          }
        })
      ])
    }
  },
  {
    title: t('orderManage.tokenPlan.quantity'),
    key: 'productOrderNum',
    minWidth: 70,
    tooltip: true
  },
  {
    title: t('orderManage.tokenPlan.remaining'),
    slot: 'remainingResourcePoint',
    minWidth: 200
  },
  {
    title: t('orderManage.column.expireTime'),
    key: 'expireTime',
    slot: 'expireTime',
    minWidth: 200
  },
  {
    title: t('orderManage.column.operation'),
    key: 'operation',
    slot: 'operation',
    minWidth: 180,
    fixed: 'right'
  }
])

const hasOrderRole = computed(() => {
  return !userInfo.isInnerUser // 只有非内循环用户才支持订购
})

const getLabelByValue = (val) => {
  if (!val) return t('orderManage.status.unknownStatus')
  return t(`orderManage.status.${val}`) || t('orderManage.status.unknownStatus')
}

const statusColorMap = {
  MONTH_USING: 'success',
  PENDING: 'primary',
  FROZEN: 'warning',
  CANCELING: 'primary',
  CANCELED: 'default'
}

const getColorByValue = (value) => {
  return statusColorMap[value] || 'default'
}

// 表头已标注单位 tokens，列内不再重复单位
// 余量列两行展示：首行千分位精确值，次行按当前语言折算近似值（中文万/亿、英文 M/B）
const approxUnits = computed(() => {
  // 英文无「万/亿」量级，改用 K 进制的 M/B 表达，避免英文界面出现中文单位
  const isEnglish = String(locale.value || '')
    .toLowerCase()
    .startsWith('en')
  return isEnglish
    ? [
        { threshold: 1e9, divisor: 1e9, unit: t('orderManage.tokenPlan.remainingApproxLargeUnit') },
        { threshold: 1e6, divisor: 1e6, unit: t('orderManage.tokenPlan.remainingApproxSmallUnit') }
      ]
    : [
        { threshold: 1e8, divisor: 1e8, unit: t('orderManage.tokenPlan.remainingApproxLargeUnit') },
        { threshold: 1e4, divisor: 1e4, unit: t('orderManage.tokenPlan.remainingApproxSmallUnit') }
      ]
})

// 余量近似值：不足最小量级时返回空串，由模板隐藏第二行（避免与首行精确值重复）
const formatApproxTokens = (num) => {
  const value = Number(num)
  if (num === null || num === undefined || num === '' || isNaN(value)) {
    return ''
  }
  const matched = approxUnits.value.find((item) => Math.abs(value) >= item.threshold)
  if (!matched) {
    return ''
  }
  return t('orderManage.tokenPlan.remainingApprox', {
    value: (value / matched.divisor).toFixed(2),
    unit: matched.unit
  })
}

// 余量首行展示千分位精确值（固定 en-US 分组，保证各语言下都是逗号分隔）
const formatExactTokens = (num) => {
  const value = Number(num)
  if (num === null || num === undefined || num === '' || isNaN(value)) {
    return '--'
  }
  return value.toLocaleString('en-US')
}

const calculateDateDifference = (expireTime) => {
  const currentDate = new Date() // 当前日期
  const expireDate = new Date(expireTime) // 将 expireTime 转换为 Date 对
  const timeDifference = expireDate - currentDate
  const daysDifference = Math.floor(timeDifference / (1000 * 60 * 60 * 24))
  return daysDifference
}

const dateColor = (expireTime) => {
  const daysDifference = calculateDateDifference(expireTime)
  if (daysDifference < 0) {
    return 'font-gray'
  }
  if (daysDifference < 1) {
    return 'font-red'
  }
  if (daysDifference <= 7) {
    return 'font-orange'
  }
  return ''
}

const enabledPool = (data) => {
  return true
}

const orderTokenPlan = () => {
  const targetPoolId = route.query.poolId || sessionStorage.getItem('pool_id') || ''
  window.open(`${pageUrl(config.order?.icpUrls?.order)}?serviceType=tokenPlanTeam&feeType=month&packageType=team&poolId=${targetPoolId}`, '_blank')
}

const onGoReOrder = (row) => {
  window.open(
    `${pageUrl(config.order?.icpUrls?.codingPlanReorder)}?instanceId=${row.instanceId}&poolId=${row.poolId}&chaGroupType=${row.chaGroupType}`,
    '_blank'
  )
}

const toRenew = (row) => {
  autoRenewRef.value.visibleValue = true
  autoRenewRef.value.isRenew = row.autoRenew
  saveOrderTimeData.value = {
    instanceId: row.instanceId,
    chaGroupName: row.chaGroupName,
    expireTime: row.expireTime,
    feeType: row.feeType
  }
}

const handleApiCall = (instanceId, tokenPlanPoolId, packageName) => {
  router.push({ name: 'tokenPlanApiKey', query: { instanceId, tokenPlanPoolId, packageName } })
}

/**
 * getResult的监听回调
 */
const setValidRes = (res) => {
  validRes.value = res
}

const clearQuestionnaireForm = () => {
  if (window.eventBus) {
    window.eventBus.$emit('clearData')
  }
}

const onSingleCancel = () => {
  singleCancelModal.value = false
  clearQuestionnaireForm()
}

const onSingleCanceOk = () => {
  // 退订业务逻辑
  let data = {
    instanceIds: [selectInstanceId.value]
  }
  isUnOrdering.value = true
  cancelOrder(data)
    .then((res) => {
      proxy.$Message.success(t('orderManage.unsubscribeSuccess'))
      singleCancelModal.value = false
      getPoolingData(false, true)
      clearQuestionnaireForm()
    })
    .finally(() => {
      isUnOrdering.value = false
    })
}

const onUnsubscribe = (row) => {
  selectdModelName.value = row.chaGroupName
  selectInstanceId.value = row.instanceId
  singleCancelModal.value = true
}

const onClickDropdownItem = (name, row) => {
  switch (name) {
    case 'reOrder':
      onGoReOrder(row)
      break
    case 'modifyAutoReNew':
      toRenew(row)
      break
    case 'unsubscribe':
      onUnsubscribe(row)
      break
  }
}

const getOrderList = (init, showLoading) => {
  if (showLoading) {
    store.loadingStore.startLoading()
  }
  const params = {
    startTime: '',
    endTime: '',
    pageNo: pageInfo.offset,
    pageSize: pageInfo.limit,
    packageName: keyword.value?.trim() || '',
    chaGroupType: '8',
    feeType: 'MONTH',
    sortParams: [{ fieldName: '', sortOrder: 'ASC' }],
    orderedChaGroupStatusList: resourceStatus.value,
    poolIds: selectedPoolId.value
  }
  queryOrderInstanceList(params)
    .then((res) => {
      const dataRows = res?.dataRows || []
      pageInfo.totalSize = res?.totalSize || 0
      pageInfo.totalPage = Math.ceil(pageInfo.totalSize / pageInfo.limit)
      pluginData.value = dataRows
      let poolList = []
      dataRows.forEach((item) => {
        if (!poolList.find((pool) => pool.value === item.poolId)) {
          poolList.push({
            value: item.poolId,
            label: item.poolName
          })
        }
      })
      store.loadingStore.finishLoading()
      if (init) {
        allTotalSize.value = res?.totalSize || 0
      }
    })
    .catch(() => {
      proxy.$Message.error(t('orderManage.getListFailed'))
      store.loadingStore.finishLoading()
    })
}

let refreshTimer = null // 刷新定时器

const startTimer = (time = 30000) => {
  refreshTimer = setInterval(() => {
    getOrderList(false, false)
  }, time)
}

const stopTimer = () => {
  if (refreshTimer) {
    clearInterval(refreshTimer)
    refreshTimer = null
  }
}

// 手动刷新后重置轮询计时，避免刚拉完数据又被定时器立即重复请求
const getPoolingData = (init, showLoading) => {
  getOrderList(init, showLoading)
  stopTimer()
  startTimer()
}

const onPageChange = (val) => {
  pageInfo.offset = val
  getPoolingData(false, true)
}

const onPageSizeChange = (val) => {
  pageInfo.offset = 1
  pageInfo.limit = val
  getPoolingData(false, true)
}

const onSubmit = () => {
  pageInfo.offset = 1
  getPoolingData(false, true)
}

const handleKeywordChange = debounce(() => onSubmit(), 600)

const handleKeywordClick = () => {
  if (keyword.value?.length > 0) {
    keyword.value = ''
  }
  onSubmit()
}

const onRefresh = () => {
  getPoolingData(false, true)
}

watch(
  () => singleCancelModal.value,
  () => {
    window.parent.postMessage({ isShowMask: singleCancelModal.value })
  }
)

// 存在退订中（CANCELING）的行时切换为 6s 快速轮询，退订完成后恢复 30s 常规轮询
watch(
  () => pluginData.value,
  () => {
    const hasCanceling = pluginData.value.some((item) => item.resourceStatus === 'CANCELING')
    if (hasCanceling) {
      stopTimer()
      startTimer(6000)
    } else {
      stopTimer()
      startTimer()
    }
  },
  { deep: true, immediate: true }
)

onMounted(() => {
  getPoolingData(true, true)
})

onUnmounted(() => {
  stopTimer()
})
</script>
<style lang="scss" scoped>
.alert {
  margin-top: 0px;
  .api-style {
    color: rgba(26, 106, 255, 1);
    cursor: pointer;

    &:hover {
      text-decoration: underline;
    }
  }
}
.search-content {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;

  .order-left {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
    flex: 1;
  }

  .order-right {
    display: flex;
    align-items: center;
    flex-shrink: 0;
    margin-left: 12px;
  }

  .icon-container:hover {
    color: #337dff;
    cursor: pointer;
  }
}

.font-gray {
  color: #9d9ea9;
}
.font-orange {
  color: #ff9900;
}
.font-red {
  color: #ff4d4f;
}

.plugin-name {
  margin-right: 10px;
  color: #1a6aff;
  cursor: pointer;
}

.tokens-info {
  margin-bottom: 10px;
}

.top-tips {
  display: flex;
  align-items: flex-start;
  padding: 4px 16px 0px;
  font-weight: bold;
  font-size: 14px;
}

.tokens-inner {
  padding: 0 16px 0 50px;
}

.cancelQuestionnaire {
  padding: 0 16px 0 27px;
}

.button-wrap {
  margin: -4px 14px 4px;
}
:deep(.haloe-progress-show-info .haloe-progress-outer) {
  padding-right: 0;
}
</style>
