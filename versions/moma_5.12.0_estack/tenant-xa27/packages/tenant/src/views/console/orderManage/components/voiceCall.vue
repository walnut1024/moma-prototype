<template>
  <div class="search-content">
    <div>
      <e-button
        type="primary"
        icon="a-ShoppingCart"
        @click="orderVoiceCallOnce"
        :disabled="!hasOnceOrderRole"
        >{{ $t('orderManage.orderNow') }}</e-button
      >
      <e-date-picker
        type="datetimerange"
        :placeholder="$t('orderManage.dateTimeRangePlaceholder')"
        style="width: 300px; margin-left: 12px"
        :model-value="[startTime, endTime]"
        :options="dataPickerOptions"
        confirm
        :clearable="false"
        @on-change="onDateChange"
        @on-ok="onConfirmTime"
        @on-clear="onClearTime"
      ></e-date-picker>
    </div>
    <div>
      <e-input
        v-model="keyword"
        :placeholder="$t('orderManage.searchIdPlaceholder')"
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
    :row-key="(row) => row.instanceId"
  >
    <template #content="{ row }">
      <span>
        {{ contentMap(row.chaGroupName) }}{{ $t('orderManage.voiceCall.viewCallable') }}
        <span
          class="link"
          @click="toAiModelList"
        >
          {{ $t('orderManage.voiceCall.modelParamsList') }}
          <e-icon
            type="skip"
            size="14"
          ></e-icon>
        </span>
      </span>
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
      <div v-if="row.chaGroupName === '语音通话套餐包' || row.chaGroupName === '语音识别流量包1小时'">
        {{ $t('orderManage.voiceCall.speechRecognitionColon') }}{{ nativeFormatSeconds(row.asrRemainAmount) }}
      </div>
      <div v-if="row.chaGroupName === '语音通话套餐包' || row.chaGroupName === '语音合成流量包1小时'">
        {{ $t('orderManage.voiceCall.speechSynthesisColon') }}{{ nativeFormatSeconds(row.ttsRemainAmount) }}
      </div>
      <div>
        {{ $t('orderManage.voiceCall.textDialogueColon') }}{{ row.chatRemainAmount / 10000 }}{{ $t('orderManage.voiceCall.tenThousandTokens') }}
      </div>
    </template>
    <template #expireTime="{ row }">
      <div v-if="row.expireTime">
        <div
          v-if="row.ordered"
          :class="dateColor(row.expireTime)"
        >
          <span v-if="calculateDateDifference(row.expireTime) > 0">
            {{ $t('orderManage.expiresInDays', { count: calculateDateDifference(row.expireTime) }) }}
          </span>
          <span v-else-if="calculateDateDifference(row.expireTime) === 0"> {{ $t('orderManage.expiresWithin24h') }} </span>
          <span v-else>{{ $t('orderManage.expired') }}</span>
        </div>
        <!-- 退订中不落入「已退订」：后端 CANCELING/CANCELED 均置 ordered=false，须按 resourceStatus 区分标签 -->
        <div
          v-else-if="row.resourceStatus === 'CANCELING'"
          class="font-gray"
        >
          {{ $t('orderManage.status.CANCELING') }}
        </div>
        <div
          v-else
          class="font-gray"
        >
          {{ $t('orderManage.unsubscribed') }}
        </div>
        <span :class="row.ordered ? '' : 'font-gray'">{{ row.expireTime }}</span>
      </div>
    </template>
    <template #action="{ row }">
      <span
        class="plugin-name"
        @click="toDetails(row.instanceId)"
        >{{ $t('orderManage.detail') }}</span
      >
    </template>
    <template #empty>
      <TableEmpty
        v-if="allTableDataLength > 0"
        :desc-text="hasOnceOrderRole ? $t('common.noData') : $t('orderManage.voiceCall.noOrderSupportTip')"
        :operate-text="$t('orderManage.voiceCall.orderVoiceCall')"
        :show-operation="hasOnceOrderRole"
        :show-icon="hasOnceOrderRole"
        @handleClick="orderVoiceCallOnce"
      />
      <TableEmpty
        v-else
        :desc-text="hasOnceOrderRole ? $t('orderManage.pleaseOrderFirst') : $t('orderManage.voiceCall.noOrderSupportTip')"
        :operate-text="$t('orderManage.voiceCall.orderVoiceCall')"
        :show-operation="hasOnceOrderRole"
        :show-icon="hasOnceOrderRole"
        @handleClick="orderVoiceCallOnce"
      />
    </template>
  </e-table>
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
</template>

<script setup>
import { pageUrl } from '@moma/shared'
import { opLink } from '@/utils/opLink'
import { useAppConfig } from '@/utils/appConfig'
import HeaderFilter from '../../components/HeaderFilter'
import { ref, reactive, onMounted, computed, onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { queryOrderInstanceList } from '@/api/newOrder'
import { useProxy, useRouter } from '@/utils/vueApis'
import headerTooltip from '@/views/console/components/headerTooltip.vue'
import dayjs from 'dayjs'
import store from '@/store'
import TableEmpty from '@/views/console/components/tableEmpty.vue'
import { nativeFormatSeconds } from '@/utils/index'
import { debounce } from 'lodash-es'
const proxy = useProxy()
const router = useRouter()
const config = useAppConfig()
const { userInfo } = store.userStore
const { t } = useI18n()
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

let refreshTimer = null // 刷新定时器

const startTimer = () => {
  refreshTimer = setInterval(() => {
    // 轮询静默刷新（silent=true），不展示全局 loading，避免定时刷新时接口慢导致页面频繁转圈
    getOrderList(false, true)
  }, 30000)
}

const stopTimer = () => {
  if (refreshTimer) {
    clearInterval(refreshTimer)
    refreshTimer = null
  }
}

const contentMap = (chaGroupName) => {
  if (chaGroupName === '语音通话套餐包') {
    return t('orderManage.voiceCall.voicePackage6h')
  }
  if (chaGroupName === '语音合成流量包1小时') {
    return t('orderManage.voiceCall.voicePackage1hSynth')
  }
  if (chaGroupName === '语音识别流量包1小时') {
    return t('orderManage.voiceCall.voicePackage1hRecog')
  }
}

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
const onPageSizeChange = (val) => {
  pageInfo.offset = 1
  pageInfo.limit = val
  getOrderList()
}
const startTime = ref('')
const endTime = ref('')
// silent：轮询静默刷新，不展示全局 loading
const getOrderList = (init, silent = false) => {
  if (!silent) {
    store.loadingStore.startLoading()
  }
  let params = {
    startTime: startTime.value ? dayjs(startTime.value).format('YYYY-MM-DDTHH:mm:ss.SSS') : '',
    endTime: endTime.value ? dayjs(endTime.value).format('YYYY-MM-DDTHH:mm:ss.SSS') : '',
    pageNo: pageInfo.offset,
    pageSize: pageInfo.limit,
    instanceId: keyword.value,
    chaGroupType: '4',
    feeType: 'ONCE',
    // inferenceType: '1',
    sortParams: [
      {
        fieldName: '',
        sortOrder: 'ASC'
      }
    ],
    orderedChaGroupStatusList: resourceStatus.value?.length > 0 ? resourceStatus.value : undefined
  }
  queryOrderInstanceList(params)
    .then((res) => {
      const dataRows = res?.dataRows || []
      pageInfo.totalSize = res?.totalSize || 0
      pageInfo.totalPage = Math.ceil(pageInfo.totalSize / pageInfo.limit)
      pluginData.value = dataRows
      pluginData.value.forEach((item) => {
        item._disabled = !item.ordered
      })
      store.loadingStore.finishLoading()
      if (init) {
        allTableDataLength.value = res?.totalSize || 0
      }
    })
    .catch(() => {
      proxy.$Message.error(t('orderManage.getListFailed'))
      if (!silent) {
        store.loadingStore.finishLoading()
      }
    })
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
  getOrderList(true)
  startTimer()
})

onUnmounted(() => {
  stopTimer()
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
  if (daysDifference <= 0) {
    return 'font-red'
  } else if (daysDifference <= 7) {
    return 'font-orange'
  } else {
    return ''
  }
}
const onPageChange = (val) => {
  pageInfo.offset = val
  getOrderList()
}

const onSubmit = () => {
  pageInfo.offset = 1
  getOrderList()
}
const handleKeywordChange = debounce(() => onSubmit(), 600)
const handleKeywordClick = () => {
  if (keyword.value?.length > 0) {
    keyword.value = ''
  }
  onSubmit()
}

const pluginData = ref([])

const columns = computed(() => [
  {
    title: t('orderManage.column.specName'),
    key: 'chaGroupName',
    minWidth: 140
  },
  {
    title: t('orderManage.voiceCall.includeContent'),
    slot: 'content',
    minWidth: 240
  },
  {
    title: 'ID',
    key: 'instanceId',
    minWidth: 200,
    tooltip: true,
    renderHeader: (h, { row }) => {
      return h('div', [
        h('span', 'ID'),
        h(headerTooltip, {
          content: t('orderManage.tooltip.id')
        })
      ])
    }
  },
  {
    title: t('orderManage.column.resourcePool'),
    key: 'poolName',
    minWidth: 140
  },
  {
    title: t('orderManage.column.status'),
    key: 'resourceStatus',
    slot: 'resourceStatus',
    minWidth: 110,
    renderHeader: (h, { row }) => {
      return h('span', [
        h('span', t('orderManage.column.status')),
        h(HeaderFilter, {
          filters: [
            { label: t('orderManage.status.ONCE_USING'), value: 'ONCE_USING' },
            { label: t('orderManage.status.ONCE_NONE'), value: 'ONCE_NONE' },
            { label: t('orderManage.status.ONCE_EXPIRED'), value: 'ONCE_EXPIRED' },
            { label: t('orderManage.status.PENDING'), value: 'PENDING' },
            { label: t('orderManage.status.FROZEN'), value: 'FROZEN' }
          ],
          onConfirm: (val) => {
            resourceStatus.value = val
            pageInfo.offset = 1
            getOrderList()
          }
        })
      ])
    }
  },
  {
    title: t('orderManage.column.orderQuantity'),
    key: 'productOrderNum',
    minWidth: 100
  },
  {
    title: t('orderManage.column.remaining'),
    slot: 'remainingResource',
    minWidth: 260
  },
  {
    title: t('orderManage.column.expireTime'),
    key: 'expireTime',
    slot: 'expireTime',
    minWidth: 170,
    tooltip: true,
    renderHeader: (h, { row }) => {
      return h('div', [
        h('span', t('orderManage.column.expireTime')),
        h(headerTooltip, {
          content: t('orderManage.voiceCall.packageExpireTip')
        })
      ])
    }
  },
  {
    title: t('orderManage.detail'),
    slot: 'action',
    width: 70,
    fixed: 'right'
  }
])

const toAiModelList = () => {
  window.parent.postMessage({ helpCenterUrl: `${opLink('AI_VOICE_MODEL')}?accessType=helpWindow` })
}
const getLabelByValue = (value) => {
  const mapping = {
    ONCE_USING: t('orderManage.status.ONCE_USING'),
    ONCE_EXPIRED: t('orderManage.status.ONCE_EXPIRED'),
    ONCE_NONE: t('orderManage.status.ONCE_NONE'),
    PENDING: t('orderManage.status.PENDING'),
    FROZEN: t('orderManage.status.FROZEN')
  }
  return mapping[value]
}

const getColorByValue = (value) => {
  const mapping = {
    ONCE_EXPIRED: 'error',
    ONCE_USING: 'success',
    ONCE_NONE: 'warning',
    PENDING: 'primary',
    FROZEN: 'warning'
  }
  return mapping[value]
}

const onRefresh = () => {
  getOrderList()
}

const toDetails = (instanceId) => {
  router.push({ name: 'voiceCallDetails', query: { instanceId } })
}

const orderVoiceCallOnce = () => {
  window.open(`${pageUrl(config.order?.icpUrls?.order)}?serviceType=voice&feeType=once`, '_blank')
}
</script>

<style scoped lang="scss">
.search-content {
  display: flex;
  justify-content: space-between;
  margin-bottom: 20px;
}

.plugin-name {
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
</style>
