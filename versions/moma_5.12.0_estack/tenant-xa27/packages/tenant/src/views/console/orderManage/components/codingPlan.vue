<template>
  <div>
    <div
      class="alert"
      type="info"
    >
      <e-alert type="info"
        ><template #desc>
          <p>
            {{ $t('orderManage.codingPlan.exclusiveUrlAlert')
            }}<span
              class="api-style"
              @click="goToApikey"
              >{{ $t('orderManage.codingPlan.createApiKey') }}</span
            >
          </p>
          <p>
            {{ $t('orderManage.codingPlan.supportToolsAlert')
            }}<span
              class="api-style"
              @click="goToHelp"
              >{{ $t('orderManage.codingPlan.configGuide') }}</span
            >
          </p>
        </template></e-alert
      >
    </div>
  </div>
  <div class="search-content">
    <div>
      <e-button
        type="primary"
        icon="a-ShoppingCart"
        @click="orderVoiceCallOnce"
        :disabled="!hasOnceOrderRole"
        >{{ $t('orderManage.orderNow') }}</e-button
      >
    </div>
    <div>
      <e-input
        v-model="keyword"
        :placeholder="t('orderManage.searchSpecPlaceholder')"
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
    :data="pageTableData"
    fixed-shadow="auto"
  >
    <template #chaGroupName="{ row }">
      <div class="model-name">
        <span>{{ row.chaGroupName }}</span>
      </div>
    </template>
    <template #resourceStatus="{ row }">
      <span>
        <e-tag
          :color="getColorByValue(row.resourceStatus)"
          dark
          >{{ getLabelByValue(row.resourceStatus) }}</e-tag
        >
      </span>
    </template>
    <template #remainingResource="{ row }">
      <div class="remain-style">
        <div class="remain-title">
          {{ t('orderManage.codingPlan.near5hUsage') }}
          <div
            class="refresh-tip"
            v-if="row.ordered && config.SHOW_REFRESH_TIME"
          >
            {{ formatSecondsToDHM(row.dayRefreshTime) }}
          </div>
        </div>

        <div class="progress-style">
          <div class="percent">{{ calculate(row.dayUsedCount, row.dayInitCount) }}%</div>
          <div class="bar">
            <e-progress
              :percent="Number(calculate(row.dayUsedCount, row.dayInitCount))"
              :stroke-color="calculate(row.dayUsedCount, row.dayInitCount) > 90 ? 'rgb(230, 58, 46)' : 'rgb(26, 106, 255)'"
              :stroke-width="6"
              hide-info
            >
            </e-progress>
          </div>
        </div>
        <div class="reslut">{{ formatResoure(row.dayUsedCount) }}/{{ formatResoure(row.dayInitCount) }}</div>
        <!-- <CodingPlanModelDetails /> -->
      </div>
      <div class="remain-style">
        <div class="remain-title">
          {{ t('orderManage.codingPlan.near1wUsage') }}
          <div
            class="refresh-tip"
            v-if="row.ordered && config.SHOW_REFRESH_TIME"
          >
            {{ formatSecondsToDHM(row.weekRefreshTime) }}
          </div>
        </div>
        <div class="progress-style">
          <div class="percent">{{ calculate(row.weekUsedCount, row.weekInitCount) }}%</div>
          <div class="bar">
            <e-progress
              :percent="Number(calculate(row.weekUsedCount, row.weekInitCount))"
              :stroke-color="calculate(row.weekUsedCount, row.weekInitCount) > 90 ? 'rgb(230, 58, 46)' : 'rgb(26, 106, 255)'"
              :stroke-width="6"
              hide-info
            >
            </e-progress>
          </div>
        </div>
        <div class="reslut">{{ formatResoure(row.weekUsedCount) }}/{{ formatResoure(row.weekInitCount) }}</div>
        <!-- <CodingPlanModelDetails /> -->
      </div>
      <div class="remain-style">
        <div class="remain-title">
          {{ t('orderManage.codingPlan.near1mUsage') }}
          <div
            class="refresh-tip"
            v-if="row.ordered && config.SHOW_REFRESH_TIME"
          >
            {{ formatSecondsToDHM(row.monthRefreshTime) }}
          </div>
        </div>
        <div class="progress-style">
          <div class="percent">{{ calculate(row.monthUsedCount, row.monthInitCount) }}%</div>
          <div class="bar">
            <e-progress
              :percent="Number(calculate(row.monthUsedCount, row.monthInitCount))"
              :stroke-color="calculate(row.monthUsedCount, row.monthInitCount) > 90 ? 'rgb(230, 58, 46)' : 'rgb(26, 106, 255)'"
              :stroke-width="6"
              hide-info
            >
            </e-progress>
          </div>
        </div>
        <div class="reslut">{{ formatResoure(row.monthUsedCount) }}/{{ formatResoure(row.monthInitCount) }}</div>
        <!-- <CodingPlanModelDetails /> -->
      </div>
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
        <e-tooltip
          v-if="!row.ordered && hasOnceOrderRole"
          :content="t('orderManage.codingPlan.waitOtherPlanExpire')"
          theme="light"
          placement="top"
          :max-width="280"
          :disabled="!row.disabled"
          transfer
        >
          <span
            v-if="!row.ordered && hasOnceOrderRole"
            :class="row.disabled ? 'plugin-order' : 'plugin-name'"
            @click="row.disabled ? null : toOrder(row)"
            >{{ t('orderManage.orderAction') }}</span
          >
        </e-tooltip>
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
              <e-dropdown-item name="config">
                <span>{{ t('orderManage.common.quickConfig') }}</span>
              </e-dropdown-item>
              <e-dropdown-item
                name="upGrade"
                v-if="isEnableLiteToPro(row)"
              >
                <span>{{ t('orderManage.codingPlan.upgradeToPro') }}</span>
              </e-dropdown-item>
              <e-dropdown-item
                name="unsubscribe"
                v-if="row.ordered"
                :disabled="row.resourceStatus !== 'MONTH_EXPIRED_FROZEN'"
              >
                <e-tooltip
                  :content="t('orderManage.codingPlan.expireCanUnsubscribe')"
                  :disabled="row.resourceStatus === 'MONTH_EXPIRED_FROZEN'"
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
          @click="handleApiCall(row)"
          >{{ t('orderManage.common.quickConfig') }}</span
        >
      </div>
    </template>
    <template #empty>
      <TableEmpty
        v-if="allTableDataLength > 0"
        :desc-text="hasOnceOrderRole ? t('orderManage.emptyFilteredDesc') : t('orderManage.codingPlan.noOrderSupportTip')"
        :operate-text="t('orderManage.codingPlan.orderTokenPlanSubscribe')"
        :show-operation="hasOnceOrderRole"
        :show-icon="hasOnceOrderRole"
        @handleClick="orderVoiceCallOnce"
      />
      <TableEmpty
        v-else
        :desc-text="hasOnceOrderRole ? t('orderManage.emptyNoOrderDesc') : t('orderManage.codingPlan.noOrderSupportTip')"
        :operate-text="t('orderManage.codingPlan.orderTokenPlanSubscribe')"
        :show-operation="hasOnceOrderRole"
        :show-icon="hasOnceOrderRole"
        @handleClick="orderVoiceCallOnce"
      />
    </template>
  </e-table>
  <autoRenew
    ref="autoRenewRef"
    :order-data="saveOrderTimeData"
    @getListInfo="getOrderList(false, false)"
  />
  <e-spin
    :show="store.loadingStore.status"
    fix
  />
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
  <ApiCallDrawer
    ref="apiCallDrawerRef"
    @goToHelp="goToHelp"
    @goToApikey="goToApikey"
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
    <div class="tokens-inner">{{ t('orderManage.codingPlan.unsubscribeWarning') }}</div>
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
import { originUrl, pageUrl } from '@moma/shared'
import { opLink } from '@/utils/opLink'
import { useAppConfig } from '@/utils/appConfig'
import { useI18n } from 'vue-i18n'
import HeaderFilter from '../../components/HeaderFilter'
import ApiCallDrawer from './apiCallDrawer.vue'
import { ref, reactive, onMounted, onBeforeUnmount, computed, nextTick, watch } from 'vue'
import { queryOrderInstanceList, queryUserBalanceInfo, upgradeCodingPlan, cancelOrder } from '@/api/newOrder'
import { useProxy, useRouter, useRoute } from '@/utils/vueApis'
import headerTooltip from '@/views/console/components/headerTooltip.vue'
import autoRenew from './autoRenew.vue'
import dayjs from 'dayjs'
import store from '@/store'
import TableEmpty from '@/views/console/components/tableEmpty.vue'
import { nativeFormatSeconds } from '@/utils/index'
import { debounce } from 'lodash-es'
import CancelQuestionnaire from './cancelQuestionnaire.vue'
import CodingPlanModelDetails from './codingPlanModelDetails.vue'

const { t } = useI18n()
const apiCallDrawerRef = ref(null)
const proxy = useProxy()
const router = useRouter()
const route = useRoute()
const config = useAppConfig()
const { userInfo } = store.userStore
const limitRange = [10, 20, 50, 100]
const pageInfo = reactive({
  offset: 1,
  limit: 10,
  totalPage: 0,
  totalSize: 0
})
const keyword = ref('')
const resourceStatus = ref([])
const allTableDataLength = ref(0)
const originPools = ref([])
const chaGroupNames = ref([])
const autoRenewRef = ref(null)

const singleCancelModal = ref(false)
const selectdModelName = ref('')
const selectInstanceId = ref('')
const validRes = ref(false) //问卷校验结果标志
const isUnOrdering = ref(false)

const hasOnceOrderRole = computed(() => {
  return !userInfo.isInnerUser && userInfo.isCustomer // 只有非内循环用户和主账号才支持订购一次性资费
})

const dataPickerOptions = computed(() => ({
  disabledDate(currentDate) {
    const date = dayjs().valueOf()
    const time = dayjs(currentDate).valueOf()
    return time > date
  }
}))

const currentPoolId = computed(() => route.query.poolId || sessionStorage.getItem('pool_id'))

const onGoOrder = (chaGroupId, poolId) => {
  window.open(`${pageUrl(config.order?.icpUrls?.order)}?serviceType=codingPlan&feeType=month&chaGroupId=${chaGroupId}&poolId=${poolId}`, '_blank')
}

const onGoReOrder = (instanceId, poolId, chaGroupType) => {
  window.open(`${pageUrl(config.order?.icpUrls?.codingPlanReorder)}?instanceId=${instanceId}&poolId=${poolId}&chaGroupType=${chaGroupType}`, '_blank')
}

const onPageSizeChange = (val) => {
  pageInfo.limit = val
  pageInfo.offset = 1 // 改变每页大小时重置到第一页

  // 如果有筛选条件，使用前端分页
  if (selectedChaGroupName.value.length > 0 || selectedPoolId.value.length > 0 || (resourceStatus.value && resourceStatus.value.length > 0)) {
    pageTableData.value = filteredTableData.value.slice(pageInfo.limit * (pageInfo.offset - 1), pageInfo.limit * pageInfo.offset)
    pageInfo.totalSize = filteredTableData.value.length
    pageInfo.totalPage = Math.ceil(pageInfo.totalSize / pageInfo.limit)
  } else {
    // 没有筛选条件时，重新请求API
    getOrderList(false, false)
  }
}
const startTime = ref('')
// 定时器变量，用于6秒自动刷新
let refreshTimer = null
const endTime = ref('')
const pageTableData = ref([]) // 分页后的数据
const selectedPoolId = ref([]) // 已选资源池
const allPluginData = ref([]) // 所有数据，用于筛选
const formatResoure = (value) => {
  if (value === null || value === undefined || isNaN(Number(value))) {
    return '0'
  }
  const num = Number(value)
  return new Intl.NumberFormat('en-US').format(num)
}

const isEnableLiteToPro = (row) => {
  return row.ordered && row.chaGroupName === 'Coding Plan Lite' && row.resourceStatus === 'MONTH_USING'
}

const enabledPool = (data) => {
  return true
}

const calculate = (remain, init) => {
  if (!remain || !init || init === 0 || remain > init) {
    return '0'
  }
  const percent = (remain / init) * 100
  return `${percent.toFixed(0)}`
}
const filteredTableData = ref([])
const filterTableData = (resetPageNo) => {
  let tempTableData = allPluginData.value // 使用所有数据进行筛选

  // 如果没有数据，直接返回
  if (!tempTableData || tempTableData.length === 0) {
    pageTableData.value = []
    pageInfo.totalSize = 0
    pageInfo.totalPage = 0
    return
  }
  if (selectedChaGroupName.value.length > 0) {
    // 根据规格名称进行筛选
    tempTableData = tempTableData.filter((item) => {
      return selectedChaGroupName.value.some((selectedName) => {
        if (selectedName === 'Coding Plan Lite') {
          return /^Coding Plan Lite/.test(item.chaGroupName)
        } else if (selectedName === 'Coding Plan Pro') {
          return /^Coding Plan Pro/.test(item.chaGroupName)
        } else {
          return item.chaGroupName === selectedName
        }
      })
    })
  }

  if (selectedPoolId.value.length > 0) {
    // 根据资源池筛选
    tempTableData = tempTableData.filter((item) => selectedPoolId.value.includes(item.poolId))
  }

  if (resourceStatus.value && resourceStatus.value.length > 0) {
    let targetStatusList = []
    resourceStatus.value.forEach((item) => {
      if (item.includes(',')) {
        targetStatusList = [...targetStatusList, ...item.split(',')]
      } else {
        targetStatusList.push(item)
      }
    })
    targetStatusList = [...new Set(targetStatusList)]

    tempTableData = tempTableData.filter((item) => targetStatusList.includes(item.resourceStatus))
  }
  filteredTableData.value = tempTableData
  pageInfo.totalSize = tempTableData.length
  pageInfo.totalPage = Math.ceil(tempTableData.length / pageInfo.limit)
  if (resetPageNo) {
    pageInfo.offset = 1
  } else if (pageInfo.offset > pageInfo.totalPage) {
    pageInfo.offset = pageInfo.totalPage >= 1 ? pageInfo.totalPage : 1
  }

  const startIndex = pageInfo.limit * (pageInfo.offset - 1)
  pageTableData.value = tempTableData.slice(startIndex, startIndex + pageInfo.limit)
}
const handleFilterChange = (event) => {
  const backFilters = {}
  event.columns
    .filter((item) => item.showFilterType === 'filterCheckboxEnum')
    .forEach((item) => {
      backFilters[item.key] = item._filterChecked
    })
  selectedChaGroupName.value = backFilters.chaGroupName
  selectedPoolId.value = backFilters.poolName
  resourceStatus.value = backFilters.resourceStatus
  filterTableData(true)
}

const formatSecondsToDHM = (seconds, showZero = false) => {
  const sec = Math.max(Number(seconds) || 0, 0)
  if (sec === 0) {
    return t('orderManage.codingPlan.currentPeriodNoUsage')
  }

  const days = Math.floor(sec / 86400)
  const hours = Math.floor((sec % 86400) / 3600)
  const minutes = Math.floor((sec % 3600) / 60)

  const parts = []
  if (days > 0 || (showZero && days === 0)) {
    parts.push(`${days}${t('orderManage.codingPlan.dayUnit')}`)
  }
  if (hours > 0 || (showZero && hours === 0 && (days > 0 || minutes > 0))) {
    parts.push(`${hours}${t('orderManage.codingPlan.hourUnit')}`)
  }
  if (minutes > 0 || (showZero && minutes === 0 && (days > 0 || hours > 0))) {
    parts.push(`${minutes}${t('orderManage.codingPlan.minuteUnit')}`)
  }

  const res = parts.length > 0 ? parts.join('') : t('orderManage.codingPlan.zeroMinute')
  return '(' + res + t('orderManage.codingPlan.refreshSuffix')
}

// 构建筛选下拉选项
const buildFilterOptions = (data) => {
  const poolMap = new Map()
  const chaGroupNameSet = new Set()

  data.forEach((item) => {
    if (!poolMap.has(item.poolId)) {
      poolMap.set(item.poolId, { value: item.poolId, label: item.poolName })
    }
    if (item.chaGroupName) chaGroupNameSet.add(item.chaGroupName)
  })

  originPools.value = Array.from(poolMap.values())
  chaGroupNames.value = Array.from(chaGroupNameSet).map((name) => ({ value: name, label: name }))
}

// 获取所有数据用于筛选和列表展示（全量数据 + 前端分页）
const getAllDataForFilter = (resetPageNo = true) => {
  store.loadingStore.startLoading()
  const params = {
    startTime: startTime.value ? dayjs(startTime.value).format('YYYY-MM-DDTHH:mm:ss.SSS') : '',
    endTime: endTime.value ? dayjs(endTime.value).format('YYYY-MM-DDTHH:mm:ss.SSS') : '',
    pageNo: 1,
    pageSize: 9999,
    keyword: keyword.value,
    chaGroupType: '5',
    feeType: 'MONTH',
    sortParams: [{ fieldName: '', sortOrder: 'ASC' }]
  }

  queryOrderInstanceList(params)
    .then((res) => {
      const dataRows = res?.dataRows || []
      const list = dataRows.map((item) => ({ ...item }))
      const poolValidMap = new Map()
      list.forEach((item) => {
        if (!poolValidMap.has(item.poolId)) {
          const hasValid = list.some((p) => p.poolId === item.poolId && p.ordered)
          poolValidMap.set(item.poolId, hasValid)
        }
      })
      list.forEach((item) => {
        const hasValid = poolValidMap.get(item.poolId)
        item.disabled = hasValid ? !item.ordered : false
      })

      pluginData.value = list
      allPluginData.value = list

      buildFilterOptions(list)

      pageInfo.totalSize = res?.totalSize || 0
      pageInfo.totalPage = Math.ceil(pageInfo.totalSize / pageInfo.limit)
      if (resetPageNo) {
        pageInfo.offset = 1
      }

      filterTableData(false)
      store.loadingStore.finishLoading()
    })
    .catch(() => {
      store.loadingStore.finishLoading()
      console.error(t('orderManage.codingPlan.getDataFailed'))
    })
}

const getOrderList = (resetPageNo, init) => {
  if (init) {
    getAllDataForFilter(resetPageNo)
  } else {
    getAllDataForFilter(false)
  }
}

const onClearTime = () => {
  startTime.value = ''
  endTime.value = ''
  pageInfo.offset = 1
  getOrderList()
}
const onDateChange = (dateTimeRange) => {
  startTime.value = dateTimeRange[0]
  endTime.value = dateTimeRange[1]
}
const onConfirmTime = () => {
  const daysDiff = dayjs(endTime.value).diff(dayjs(startTime.value), 'day')
  if (daysDiff > 30) {
    proxy.$Message.warning({
      content: t('orderManage.maxThirtyDays'),
      duration: 5,
      closable: true,
      background: false
    })
  } else {
    pageInfo.offset = 1
    getOrderList()
  }
}

onMounted(() => {
  getOrderList(false, true)
  if (refreshTimer === null) {
    refreshTimer = setInterval(() => {
      onRefresh()
    }, 30000)
  }
})

onBeforeUnmount(() => {
  if (refreshTimer) {
    clearInterval(refreshTimer)
    refreshTimer = null
  }
})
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

const onRefresh = () => {
  getOrderList(false, false)
}

const onPageChange = (val) => {
  pageInfo.offset = val
  filterTableData(false)
}

const onSubmit = () => {
  getOrderList(true, false)
}
const handleKeywordChange = debounce(() => onSubmit(), 600)
const handleKeywordClick = () => {
  if (keyword.value?.length > 0) {
    keyword.value = ''
  }
  onSubmit()
}
const selectedChaGroupName = ref([])
const pluginData = ref([])
const columns = computed(() => [
  {
    title: t('orderManage.column.specName'),
    key: 'chaGroupName',
    slot: 'chaGroupName',
    minWidth: 180,
    fixed: 'left',
    renderHeader: (h, { row }) => {
      return h('span', [
        h('span', t('orderManage.column.specName')),
        h(HeaderFilter, {
          filters: chaGroupNames.value,
          onConfirm: (val) => {
            selectedChaGroupName.value = val
            onRefresh()
          }
        })
      ])
    }
  },
  {
    title: t('orderManage.column.resourcePool'),
    key: 'poolName',
    minWidth: 180,
    renderHeader: (h, { row }) => {
      return h('span', [
        h('span', t('orderManage.column.resourcePool')),
        h(HeaderFilter, {
          filters: originPools.value,
          onConfirm: (val) => {
            selectedPoolId.value = val
            onRefresh()
          }
        })
      ])
    }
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
            { label: t('orderManage.status.MONTH_USING'), value: 'MONTH_USING,ONCE_USING,CHANGED_EFFECT' },
            { label: t('orderManage.status.MONTH_NONE'), value: 'MONTH_NONE,ONCE_NONE' },
            { label: t('orderManage.status.MONTH_EXPIRED_FROZEN'), value: 'MONTH_EXPIRED_FROZEN,ONCE_EXPIRED' },
            { label: t('orderManage.status.PENDING'), value: 'PENDING' },
            { label: t('orderManage.status.CHANGED_NOT_EFFECT'), value: 'CHANGED_NOT_EFFECT' },
            { label: t('orderManage.status.NOT_ORDERED'), value: 'NOT_ORDERED' },
            { label: t('orderManage.status.FROZEN'), value: 'FROZEN' },
            { label: t('orderManage.status.FREEZING'), value: 'FREEZING' },
            { label: t('orderManage.status.CANCELING'), value: 'CANCELING' },
            { label: t('orderManage.status.CANCELED'), value: 'CANCELED' }
          ],
          onConfirm: (val) => {
            resourceStatus.value = val
            onRefresh()
          }
        })
      ])
    }
  },
  {
    title: t('orderManage.codingPlan.planUsageTitle'),
    slot: 'remainingResource',
    minWidth: 400,
    renderHeader: (h, { row }) => {
      return h('div', [
        h('span', t('orderManage.codingPlan.planUsageTitle')),
        h(headerTooltip, {
          content: t('orderManage.codingPlan.refreshTimeTip'),
          maxWidth: 450,
          preLine: true
        })
      ])
    }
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
    minWidth: 140,
    fixed: 'right'
  }
])

const getLabelByValue = (val) => {
  if (!val) return t('orderManage.status.unknownStatus')
  return t(`orderManage.status.${val}`) || t('orderManage.status.unknownStatus')
}

const getColorByValue = (value) => {
  const mapping = {
    MONTH_USING: 'success',
    ONCE_USING: 'success',
    PENDING: 'primary',
    FROZEN: 'warning',
    CANCELING: 'primary',
    CANCELED: 'default',
    CHANGED_NOT_EFFECT: 'primary',
    CHANGED_EFFECT: 'success'
  }
  return mapping[value]
}

const saveOrderTimeData = ref({})

const toOrder = (row) => {
  if (row.ordered) {
    // 续订页面跳转
    onGoReOrder(row.instanceId, row.poolId, row.chaGroupType)
  } else {
    // codingpaln订购地址跳转
    onGoOrder(row.chaGroupId, row.poolId)
  }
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

const orderVoiceCallOnce = () => {
  window.open(`${pageUrl(config.order?.icpUrls?.order)}?serviceType=codingPlan&feeType=month`, '_blank')
}

const goToApikey = () => {
  window.open(`${pageUrl(config.order?.icpUrls?.apikeyManage)}?poolId=${route.query.poolId}&from=maas`, '_blank')
}

const goToHelp = () => {
  window.open(`${opLink('CODING_PLAN_CONFIG_HELP')}`, '_blank')
}

const handleApiCall = (row) => {
  apiCallDrawerRef.value.setPoolId(row.poolId)
  apiCallDrawerRef.value.apiCallVisible = true
}

const toUpgradeOrder = (row) => {
  upgradeCodingPlan({
    items: [
      {
        instanceId: row.instanceId
      }
    ],
    autoRenew: row.autoRenew,
    duration: 1
  }).then((res) => {
    if (Array.isArray(res.result) && res.result.length > 0) {
      let orderId = res.result[0]
      let completeUrl = `${pageUrl('/order/studio')}?orderId=${orderId}`
      let configUrl = `${pageUrl(config.order?.icpUrls?.orderManage)}?poolId=${currentPoolId.value}`
      if (config.order?.mopConfirmPage) {
        // 配置了支付确认页（estack：MOP 支付页）→ 经其回跳订购结果页
        const url = `${originUrl(config.order?.mopConfirmPage)}?orderId=${orderId}&successUrl=${completeUrl}&configUrl=${configUrl}`
        window.open(url, '_blank')
      } else {
        // 未配置支付确认页（多云等底座无此页面）：直接进订购结果页
        window.open(completeUrl, '_blank')
      }
    } else {
      let completeUrl = `${pageUrl('/order/studio')}`
      window.open(`${completeUrl}`, '_blank')
    }
  })
}

const toUpgrade = (row) => {
  if (userInfo.customerType === '互联网客户') {
    queryUserBalanceInfo().then((res) => {
      if (res?.accountInfo[0]?.balance < 0) {
        proxy.$Message.warning(t('orderManage.common.accountArrears'))
      } else {
        toUpgradeOrder(row)
      }
    })
  } else {
    toUpgradeOrder(row)
  }
}

const onUnsubscribe = (row) => {
  selectdModelName.value = row.chaGroupName
  selectInstanceId.value = row.instanceId
  singleCancelModal.value = true
}

const onClickDropdownItem = (name, row) => {
  switch (name) {
    case 'reOrder':
      toOrder(row)
      break
    case 'modifyAutoReNew':
      toRenew(row)
      break
    case 'config':
      handleApiCall(row)
      break
    case 'upGrade':
      toUpgrade(row)
      break
    case 'unsubscribe':
      onUnsubscribe(row)
      break
  }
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

const onSingleCanceOk = () => {
  if (window.eventBus) {
    // 提交问卷
    window.eventBus.$emit('commit')
    if (validRes.value) {
      // 退订业务逻辑
      let data = {
        instanceIds: [selectInstanceId.value]
      }
      isUnOrdering.value = true
      cancelOrder(data)
        .then((res) => {
          proxy.$Message.success(t('orderManage.unsubscribeSuccess'))
          singleCancelModal.value = false
          getOrderList(false, false)
          isUnOrdering.value = false
          clearQuestionnaireForm()
        })
        .catch((err) => {
          proxy.$Message.error(t('orderManage.unsubscribeFailed'))
          isUnOrdering.value = false
        })
    }
  }
}

const onSingleCancel = () => {
  singleCancelModal.value = false
  clearQuestionnaireForm()
}

watch(
  () => singleCancelModal.value,
  () => {
    window.parent.postMessage({ isShowMask: singleCancelModal.value })
  }
)
</script>

<style scoped lang="scss">
.alert {
  margin-top: 0px;
  .api-style {
    color: rgba(26, 106, 255, 1);
    cursor: pointer;
  }
}
.search-content {
  display: flex;
  justify-content: space-between;
  margin-bottom: 20px;
}

.plugin-order {
  margin-right: 10px;
  color: rgb(157, 158, 169);
}

.plugin-name {
  margin-right: 10px;
  color: #1a6aff;
  cursor: pointer;
}

.link {
  color: #1a6aff;
  cursor: pointer;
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
.remain-style {
  color: rgba(31, 31, 33, 1);
  font-size: 14px;
  line-height: 16.8px;
  margin-top: 10px;
  margin-bottom: 10px;
  display: flex;
  align-items: end;
  .remain-title {
    display: inline-block;
    width: 150px;
    .refresh-tip {
      color: rgba(125, 126, 135, 1);
      font-size: 12px;
    }
  }
  .progress-style {
    display: flex;
    flex-direction: column;
    margin-right: 10px;
    margin-left: 10px;
    height: 30px;
    .percent {
      display: inline-block;
      font-size: 12px;
      padding: 0;
      margin-bottom: -8px;
    }
    .bar {
      display: inline-block;
      width: 100px;
    }
  }
  .reslut {
    height: 20px;
  }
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
