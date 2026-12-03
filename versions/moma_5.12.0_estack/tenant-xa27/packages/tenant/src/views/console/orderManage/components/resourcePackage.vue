<template>
  <div class="search-content">
    <e-date-picker
      type="datetimerange"
      :placeholder="$t('orderManage.dateRangePlaceholder')"
      style="width: 300px"
      :model-value="[startTime, endTime]"
      :options="dataPickerOptions"
      confirm
      :clearable="false"
      @on-change="onDateChange"
      @on-ok="onConfirmTime"
      @on-clear="onClearTime"
    ></e-date-picker>
    <div>
      <e-input
        v-model="keyword"
        :placeholder="$t('orderManage.searchIdPlaceholder')"
        icon="search"
        style="width: 250px; margin-right: 15px"
        @on-enter="onSubmit"
        @on-click="onSubmit"
      >
      </e-input>
      <span class="icon-container">
        <e-icon
          type="restore"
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
    @on-filter-checkbox-enum-change="handleStatusChange"
  >
    <template #remainingResourcePoint="{ row }">
      <span>{{ $t('orderManage.resourcePoint', { count: row.remainingResourcePoint }) }}</span>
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
    <template #expireTime="{ row }">
      <div v-if="row.expireTime">
        <div
          v-if="row.ordered"
          :class="dateColor(row.expireTime)"
        >
          <span v-if="calculateDateDifference(row.expireTime) > 0">
            {{ $t('orderManage.expiresInDays', { count: calculateDateDifference(row.expireTime) }) }}
          </span>
          <span
            v-else
            class="font-red"
          >
            {{ $t('orderManage.expiresToday') }}
          </span>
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
import { ref, reactive, onMounted, computed } from 'vue'
import { queryOrderInstanceList } from '@/api/newOrder'
import { useProxy, useRouter } from '@/utils/vueApis'
import headerTooltip from '@/views/console/components/headerTooltip.vue'
import dayjs from 'dayjs'
import store from '@/store'
const { t } = useI18n()
const proxy = useProxy()
const router = useRouter()
const limitRange = [10, 20, 50, 100]
const pageInfo = reactive({
  offset: 1,
  limit: 10,
  totalPage: 0,
  totalSize: 0
})
const keyword = ref('')
const resourceStatus = ref([])

const dataPickerOptions = computed(() => ({
  disabledDate(currentDate) {
    const date = dayjs().valueOf()
    const time = dayjs(currentDate).valueOf()
    return time > date
  }
}))
const dateFormatString = (date) => {
  if (!date) {
    return ''
  }
  return dayjs(date)
}

const onPageSizeChange = (val) => {
  pageInfo.limit = val
  getOrderList()
}
const startTime = ref('')
const endTime = ref('')
const getOrderList = () => {
  store.loadingStore.startLoading()
  let params = {
    startTime: startTime.value ? dayjs(startTime.value).format('YYYY-MM-DDTHH:mm:ss.SSS') : '',
    endTime: endTime.value ? dayjs(endTime.value).format('YYYY-MM-DDTHH:mm:ss.SSS') : '',
    pageNo: pageInfo.offset,
    pageSize: pageInfo.limit,
    instanceId: keyword.value,
    feeType: 'ONCE',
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
    })
    .catch(() => {
      proxy.$Message.error(t('orderManage.getListFailed'))
      store.loadingStore.finishLoading()
    })
}

const onClearTime = () => {
  startTime.value = ''
  endTime.value = ''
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
    getOrderList()
  }
}

onMounted(() => {
  getOrderList()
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
  getOrderList()
}

const pluginData = ref([])

const columns = [
  {
    title: t('orderManage.column.specName'),
    key: 'chaGroupName',
    minWidth: 100
  },
  {
    title: 'ID',
    key: 'instanceId',
    minWidth: 200,
    tooltip: true,
    renderHeader: (h, { row }) => {
      return h('div', [
        h('span', t('orderManage.column.id')),
        h(headerTooltip, {
          content: t('orderManage.tooltip.id')
        })
      ])
    }
  },
  {
    title: t('orderManage.column.resourcePool'),
    key: 'poolName',
    minWidth: 100
  },
  {
    title: t('orderManage.column.status'),
    key: 'resourceStatus',
    slot: 'resourceStatus',
    minWidth: 60,
    filters: [
      { label: t('orderManage.status.ONCE_USING'), value: 'ONCE_USING' },
      { label: t('orderManage.status.ONCE_NONE'), value: 'ONCE_NONE' },
      { label: t('orderManage.status.ONCE_EXPIRED'), value: 'ONCE_EXPIRED' },
      { label: t('orderManage.status.PENDING'), value: 'PENDING' }
    ],
    filterMethod(value, row) {
      return value === row.resourceStatus
    },
    showFilterType: 'filterCheckboxEnum',
    filterMultiple: true
  },
  {
    title: t('orderManage.column.orderQuantity'),
    key: 'productOrderNum',
    minWidth: 60
  },
  {
    title: t('orderManage.column.remaining'),
    key: 'remainingResourcePoint',
    slot: 'remainingResourcePoint',
    minWidth: 120
  },
  {
    title: t('orderManage.column.expireTime'),
    key: 'expireTime',
    slot: 'expireTime',
    minWidth: 120,
    tooltip: true,
    renderHeader: (h, { row }) => {
      return h('div', [
        h('span', t('orderManage.column.expireTime')),
        h(headerTooltip, {
          content: t('orderManage.tooltip.expireTime')
        })
      ])
    }
  },
  {
    title: t('orderManage.detail'),
    slot: 'action',
    width: 80
  }
]

const handleStatusChange = (event) => {
  const backFilters = {}
  event.columns
    .filter((item) => item.showFilterType === 'filterCheckboxEnum')
    .forEach((item) => {
      backFilters[item.key] = item._filterChecked
    })
  resourceStatus.value = backFilters.resourceStatus
  getOrderList()
}
const getLabelByValue = (value) => {
  const mapping = {
    ONCE_USING: t('orderManage.status.ONCE_USING'),
    ONCE_EXPIRED: t('orderManage.status.ONCE_EXPIRED'),
    ONCE_NONE: t('orderManage.status.ONCE_NONE'),
    PENDING: t('orderManage.status.PENDING')
  }
  return mapping[value]
}

const getColorByValue = (value) => {
  const mapping = {
    ONCE_EXPIRED: 'error',
    ONCE_USING: 'success',
    ONCE_NONE: 'warning',
    PENDING: 'primary'
  }
  return mapping[value]
}

const onRefresh = () => {
  getOrderList()
}

const toDetails = (instanceId) => {
  router.push({ name: 'resourceDetails', query: { instanceId } })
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
</style>
