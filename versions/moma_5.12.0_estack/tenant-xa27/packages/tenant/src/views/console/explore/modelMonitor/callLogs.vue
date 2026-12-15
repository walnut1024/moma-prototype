<template>
  <div class="right-container">
    <consoleComp :new-header="true">
      <template #header>
        <NewHeader
          :title="$t('menu.callLog')"
          :desc="$t('callLog.desc')"
          :img="HeaderIcon"
        />
      </template>
      <div class="call-log-page xa-surface">
        <e-form
          :model="searchForm"
          class="filter-form"
        >
          <e-form-item :label="$t('callLog.provider')">
            <e-select
              v-model="searchForm.provider"
              filterable
              clearable
              :placeholder="$t('callLog.searchPlaceholder')"
              style="width: 100%"
              transfer
              @on-change="onFilterChange"
            >
              <e-option
                v-for="item in providerList"
                :key="item.value"
                :value="item.value"
              >
                {{ item.label }}
              </e-option>
            </e-select>
          </e-form-item>
          <e-form-item :label="$t('callLog.colApiKeyName')">
            <e-select
              ref="apiKeySelectRef"
              v-model="searchForm.apiKey"
              filterable
              clearable
              :loading="apiKeyLoading"
              :placeholder="$t('callLog.searchPlaceholder')"
              style="width: 100%"
              transfer
              @on-open-change="onApiKeyOpenChange"
              @on-query-change="onApiKeyQueryChange"
              @on-change="onFilterChange"
            >
              <e-option
                v-for="item in apiKeyList"
                :value="item.apiKey"
                :label="item.name"
                :key="item.apiKey"
              >
                {{ item.name }}
              </e-option>
            </e-select>
          </e-form-item>
          <e-form-item :label="$t('callLog.modelName')">
            <e-select
              v-model="searchForm.modelName"
              filterable
              clearable
              :placeholder="$t('callLog.searchPlaceholder')"
              style="width: 100%"
              transfer
              @on-change="onFilterChange"
            >
              <e-option
                v-for="item in filteredModelList"
                :value="item.displayName"
                :key="item.inferenceId"
              >
                {{ item.displayName }}
              </e-option>
            </e-select>
          </e-form-item>
          <e-form-item :label="$t('callLog.callType')">
            <e-select
              v-model="searchForm.invokeType"
              clearable
              :placeholder="$t('common.selectPlaceholder')"
              style="width: 100%"
              transfer
              @on-change="onFilterChange"
            >
              <e-option :value="2">{{ $t('callLog.apiCall') }}</e-option>
              <e-option :value="1">{{ $t('callLog.onlineExperience') }}</e-option>
            </e-select>
          </e-form-item>
          <e-form-item :label="$t('callLog.modelType')">
            <e-select
              v-model="searchForm.domainType"
              clearable
              :placeholder="$t('common.selectPlaceholder')"
              style="width: 100%"
              transfer
              @on-change="onModelTypeChange"
            >
              <e-option
                v-for="item in modelTypeOptions"
                :key="item.value"
                :value="item.value"
              >
                {{ item.label }}
              </e-option>
            </e-select>
          </e-form-item>
          <e-form-item :label="$t('callLog.requestStatus')">
            <e-select
              v-model="searchForm.callStatus"
              clearable
              :placeholder="$t('common.selectPlaceholder')"
              style="width: 100%"
              transfer
              @on-change="onFilterChange"
            >
              <e-option value="success">{{ $t('callLog.success') }}</e-option>
              <e-option value="clientError">{{ $t('callLog.clientError') }}</e-option>
              <e-option value="serverError">{{ $t('callLog.serverError') }}</e-option>
            </e-select>
          </e-form-item>
          <e-form-item :label="$t('callLog.timeRange')">
            <e-date-picker
              v-model="dateRange"
              type="datetimerange"
              :placeholder="$t('callLog.timeRangePlaceholder')"
              separator=" - "
              style="width: 100%"
              transfer
              :clearable="false"
              @on-change="onTimeRangeChange"
            />
          </e-form-item>
          <div class="filter-actions">
            <div
              ref="refreshBtnRef"
              class="refresh-btn"
              :class="{ spinning: refreshing }"
              @click="handleSearch"
            >
              <span
                class="refresh-icon"
                aria-hidden="true"
              >
                <img
                  class="refresh-icon-default"
                  src="@/assets/img/refresh.svg"
                />
                <img
                  class="refresh-icon-hover"
                  src="@/assets/img/refresh_link.svg"
                />
              </span>
              <span class="refresh-text">{{ $t('callLog.refresh') }}</span>
            </div>
            <button
              type="button"
              class="reset-btn"
              @click="handleReset"
            >
              {{ $t('callLog.reset') }}
            </button>
          </div>
        </e-form>
        <div class="list-header">
          <div class="title-wrapper">
            <div class="left"></div>
            <div class="title">{{ $t('callLog.logsList') }}</div>
          </div>
          <e-button
            type="primary"
            :disabled="exporting"
            @click="handleExport"
          >
            {{ $t('callLog.export') }}
          </e-button>
        </div>
        <div class="log-table">
          <e-table
            :columns="tableColumns"
            :data="tableData"
            :loading="loading"
            fixed-shadow="auto"
            class="form-table"
          >
            <template #empty>
              <div class="table-empty">
                <p>{{ $t('callLog.noData') }}</p>
              </div>
            </template>
            <template #callStatus="{ row }">
              <e-tag
                :color="row.callCode === 200 ? 'success' : row.callCode >= 400 && row.callCode < 500 ? 'warning' : 'error'"
                dark
              >
                {{
                  row.callCode === 200
                    ? $t('callLog.success')
                    : row.callCode >= 400 && row.callCode < 500
                      ? $t('callLog.clientError')
                      : $t('callLog.serverError')
                }}
              </e-tag>
            </template>
            <template #invokeType="{ row }">
              {{
                row.invokeType === 2
                  ? $t('callLog.apiCall')
                  : row.invokeType === 1
                    ? $t('callLog.onlineExperience')
                    : row.invokeType === 3
                      ? $t('callLog.agent')
                      : '--'
              }}
            </template>
            <template #cost="{ row }">{{ Number.isFinite(row.cost) ? row.cost.toFixed(6) : '—' }}</template>
            <template #tokens="{ row }">
              <div v-if="row.subType === 'VIDEO_DURATION' || row.subType === 'AUDIO_COMPREHENSION'">
                <div class="token-wrap">
                  <e-tag
                    color="primary"
                    dark
                    type="border"
                    >{{ $t('callLog.durationSeconds') }}</e-tag
                  >
                  <span v-if="row.durationSeconds > 0">{{ row.durationSeconds }}</span>
                  <span v-else>--</span>
                </div>
              </div>
              <div v-else-if="row.subType === 'IMAGE_OUTPUT'">
                <div class="token-wrap">
                  <e-tag
                    color="primary"
                    dark
                    type="border"
                    >{{ $t('callLog.imageCount') }}</e-tag
                  >
                  <span v-if="row.imageCount > 0">{{ row.imageCount }}</span>
                  <span v-else>--</span>
                </div>
              </div>
              <div v-else>
                <div class="token-wrap">
                  <e-tag
                    color="primary"
                    dark
                    type="border"
                    >{{ $t('callLog.totalTag') }}</e-tag
                  >
                  <span v-if="row.totalTokens > 0">{{ formatTokens(row.totalTokens) }}{{ tokensUnit }}</span>
                  <span v-else>--</span>
                </div>
                <div class="token-wrap">
                  <e-tag
                    dark
                    type="border"
                    >{{ $t('callLog.inputTag') }}</e-tag
                  >
                  <span v-if="row.promptTokens > 0">{{ formatTokens(row.promptTokens) }}{{ tokensUnit }}</span>
                  <span v-else>--</span>
                </div>
                <div class="token-wrap">
                  <e-tag
                    dark
                    type="border"
                    >{{ $t('callLog.outputTag') }}</e-tag
                  >
                  <span v-if="row.completionTokens > 0">{{ formatTokens(row.completionTokens) }}{{ tokensUnit }}</span>
                  <span v-else>--</span>
                </div>
              </div>
            </template>
            <template #startTime="{ row }">
              {{ row.startTime ? dayjs(row.startTime).format('YYYY-MM-DD HH:mm:ss') : '--' }}
            </template>
            <template #firstTokenCostTime="{ row }">
              {{ row.firstTokenCostTime === -1 || row.firstTokenCostTime == null ? '-' : row.firstTokenCostTime + 'ms' }}
            </template>
            <template #totalCostTime="{ row }">
              {{ row.totalCostTime != null ? row.totalCostTime + 'ms' : '--' }}
            </template>
            <template #action="{ row }">
              <e-button
                type="text"
                @click="openDetail(row)"
              >
                {{ $t('callLog.detail') }}
              </e-button>
            </template>
          </e-table>
          <pagination v-if="tableData.length">
            <e-page
              :show-total="true"
              :show-sizer="true"
              :show-elevator="true"
              transfer
              :total="pageInfo.total"
              :current="pageInfo.pageNo"
              :page-size="pageInfo.pageSize"
              :page-size-opts="[10, 20, 50, 100]"
              @on-change="onPageChange"
              @on-page-size-change="onPageSizeChange"
            />
          </pagination>
        </div>
      </div>
    </consoleComp>
    <e-drawer
      v-model="detailVisible"
      :title="$t('callLog.detail')"
      width="820"
      class-name="call-log-detail-drawer"
      transfer
    >
      <div class="detail-wrapper">
        <e-tabs v-model="detailTab">
          <e-tab-pane
            name="list"
            :label="$t('callLog.tabList')"
          >
            <div class="detail-section">
              <div class="detail-section-title">{{ $t('callLog.basicInfo') }}</div>
              <div class="detail-row">
                <span class="detail-label">{{ $t('callLog.colRequestId') }}</span>
                <span class="detail-value">{{ detailData?.requestId || '--' }}</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">{{ $t('callLog.colStartTime') }}</span>
                <span class="detail-value">{{ detailData?.startTime ? dayjs(detailData.startTime).format('YYYY-MM-DD HH:mm:ss') : '--' }}</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">{{ $t('callLog.colModelName') }}</span>
                <span class="detail-value">{{ detailData?.model || '--' }}</span>
              </div>
            </div>
            <div class="detail-section">
              <div class="detail-section-title">{{ $t('callLog.usage') }}</div>
              <div class="detail-row">
                <span class="detail-label">{{ $t('callLog.totalTag') }}</span>
                <span class="detail-value">{{ detailData?.totalTokens ? formatTokens(detailData.totalTokens) + tokensUnit : '--' }}</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">{{ $t('callLog.inputTag') }}</span>
                <span class="detail-value">{{ detailData?.promptTokens ? formatTokens(detailData.promptTokens) + tokensUnit : '--' }}</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">{{ $t('callLog.outputTag') }}</span>
                <span class="detail-value">{{ detailData?.completionTokens ? formatTokens(detailData.completionTokens) + tokensUnit : '--' }}</span>
              </div>
              <div
                v-if="detailData?.subType === 'VIDEO_DURATION' || detailData?.subType === 'AUDIO_COMPREHENSION'"
                class="detail-row"
              >
                <span class="detail-label">{{ $t('callLog.durationSeconds') }}</span>
                <span class="detail-value">{{ detailData?.durationSeconds ? detailData.durationSeconds : '--' }}</span>
              </div>
              <div
                v-if="detailData?.subType === 'IMAGE_OUTPUT'"
                class="detail-row"
              >
                <span class="detail-label">{{ $t('callLog.imageCount') }}</span>
                <span class="detail-value">{{ detailData?.imageCount ? detailData.imageCount : '--' }}</span>
              </div>
            </div>
            <div class="detail-section">
              <div class="detail-section-title">{{ $t('callLog.performance') }}</div>
              <div class="detail-row">
                <span class="detail-label">{{ $t('callLog.colFirstTokenCostTime') }}</span>
                <span class="detail-value">{{
                  detailData?.firstTokenCostTime === -1 || detailData?.firstTokenCostTime == null ? '--' : detailData.firstTokenCostTime + 'ms'
                }}</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">{{ $t('callLog.colTotalCostTime') }}</span>
                <span class="detail-value">{{ detailData?.totalCostTime != null ? detailData.totalCostTime + 'ms' : '--' }}</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">{{ $t('callLog.colCallCode') }}</span>
                <span class="detail-value">{{ detailData?.callCode ?? '--' }}</span>
              </div>
            </div>
            <div v-if="detailData" class="detail-section">
              <div class="detail-section-title">{{ $t('xaActivity.callContent') }}</div>
              <div v-if="detailData.content" class="call-content-grid">
                <div class="content-code-block">
                  <div class="content-code-head">
                    <span class="content-code-title">{{ $t('callLog.inputTag') }}</span>
                  </div>
                  <div class="code-editor-wrapper">
                    <div class="code-actions">
                      <img
                        :src="inputCopyIconRef"
                        class="code-action-icon"
                        @mouseover="inputCopyIconRef = copyIconHover"
                        @mouseout="inputCopyIconRef = copyIcon"
                        @click.stop="handleCopyContent('input')"
                      />
                    </div>
                    <Codemirror
                      :model-value="detailInputJson"
                      :style="{ fontSize: '13px' }"
                      :indent-with-tab="true"
                      :tab-size="2"
                      :scrollbar-style="null"
                      :disabled="true"
                      class="code-mirror content-code-mirror"
                    />
                  </div>
                </div>
                <div class="content-code-block">
                  <div class="content-code-head">
                    <span class="content-code-title">{{ $t('callLog.outputTag') }}</span>
                  </div>
                  <div class="code-editor-wrapper">
                    <div class="code-actions">
                      <img
                        :src="outputCopyIconRef"
                        class="code-action-icon"
                        @mouseover="outputCopyIconRef = copyIconHover"
                        @mouseout="outputCopyIconRef = copyIcon"
                        @click.stop="handleCopyContent('output')"
                      />
                    </div>
                    <Codemirror
                      :model-value="detailOutputJson"
                      :style="{ fontSize: '13px' }"
                      :indent-with-tab="true"
                      :tab-size="2"
                      :scrollbar-style="null"
                      :disabled="true"
                      class="code-mirror content-code-mirror"
                    />
                  </div>
                </div>
              </div>
              <p v-else class="detail-empty">{{ $t('xaActivity.noCallContent') }}</p>
            </div>
          </e-tab-pane>
          <e-tab-pane
            name="json"
            :label="$t('callLog.tabJson')"
          >
            <div class="code-editor-wrapper">
              <div class="code-actions">
                <img
                  :src="copyIcon"
                  class="code-action-icon"
                  @mouseover="copyIconRef = copyIconHover"
                  @mouseout="copyIconRef = copyIcon"
                  @click.stop="handleCopyJson"
                />
                <img
                  :src="downloadIcon"
                  class="code-action-icon"
                  @click.stop="handleDownloadJson"
                />
              </div>
              <Codemirror
                :model-value="detailJsonStr"
                :style="{ fontSize: '14px' }"
                :autofocus="true"
                :indent-with-tab="true"
                :tab-size="2"
                :scrollbar-style="null"
                :disabled="true"
                class="code-mirror"
              />
            </div>
          </e-tab-pane>
        </e-tabs>
      </div>
    </e-drawer>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted, computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { buildDomainTypeOptions } from '@moma/shared'
import NewHeader from '@/views/console/components/global/newHeader.vue'
import HeaderIcon from '@/assets/img/modelCheck.svg'
import { debounce } from '@/utils'
import { useProxy } from '@/utils/vueApis.js'
import { Codemirror } from 'vue-codemirror'
import useClipboard from 'vue-clipboard3'
import copyIcon from '@/assets/img/experience/newCopy.svg'
import copyIconHover from '@/assets/img/experience/newCopyHover.svg'
import downloadIcon from '@/assets/img/experience/download.svg'
import { queryCallLogs, queryStatisticsList, queryApiKeyListByNameLike, exportCallLogs } from '@/api/statisticsCenter'
import useSelectScrollLoad from '@/composables/useSelectScrollLoad'
import { cleanModelDisplayName } from '@/utils/common'
import dayjs from 'dayjs'
import { useRoute } from 'vue-router'
import { isEnterprise, workspaceState } from '@workspace/workspaceNavigation'

const { t } = useI18n()
const route = useRoute()
const requestFilter = ref(typeof route.query.request === 'string' ? route.query.request : '')
let openLinkedDetail = Boolean(requestFilter.value)

const providerList = ref([])
const modelList = ref([])

const filteredModelList = computed(() => {
  const filtered = !searchForm.provider ? modelList.value : modelList.value.filter((item) => item.provider === searchForm.provider)
  const seen = new Set()
  return filtered.filter((item) => {
    if (seen.has(item.inferenceId)) return false
    seen.add(item.inferenceId)
    return true
  })
})
const apiKeySelectRef = ref()
const {
  list: apiKeyList,
  loading: apiKeyLoading,
  onOpenChange: onApiKeyOpenChange,
  reset: resetApiKeyList,
  remoteMethod: onApiKeyRemoteSearch
} = useSelectScrollLoad({
  fetchFn: ({ pageNum, pageSize, name }) => queryApiKeyListByNameLike({ onlyMainUser: false, pageNum, pageSize, includeDelete: true, name }),
  pageSize: 20,
  selectRef: apiKeySelectRef,
  filterFn: (item) => item.apiKey && item.name
})
// 模型类型筛选统一走 @moma/shared modelDomain 注册表（值序=选项序）
const modelTypeOptions = buildDomainTypeOptions(t, ['TEXT', 'MULTIMODEL', 'VECTOR', 'VISION', 'SPEECH'])

const getDefaultDateRange = () => {
  const end = dayjs().endOf('day')
  const begin = dayjs().subtract(6, 'day').startOf('day')
  return [begin.toDate(), end.toDate()]
}

const searchForm = reactive({
  provider: '',
  domainType: '',
  modelName: '',
  invokeType: '',
  apiKey: '',
  callStatus: ''
})
const dateRange = ref(getDefaultDateRange())

const loading = ref(false)
const refreshing = ref(false)
const exporting = ref(false)
const refreshBtnRef = ref()
const tableData = ref([])
const isMounted = ref(false)
const checkedMillion = ref(false)
const tokensUnit = computed(() => {
  return checkedMillion.value ? t('explore.statisticsCenter.millionTokens') : t('explore.statisticsCenter.thousandTokens')
})
const thousandsTokens = (num) => {
  if (!num) return 0
  return (num / 1000).toFixed(3)
}
const millionTokens = (num) => {
  if (!num) return 0
  return (num / 1000000).toFixed(4)
}
const formatTokens = (num) => {
  return checkedMillion.value ? millionTokens(num) : thousandsTokens(num)
}
const pageInfo = reactive({
  pageNo: 1,
  pageSize: 20,
  total: 0
})

const tableColumns = computed(() => [
  { title: t('callLog.colRequestId'), key: 'requestId', minWidth: 140, ellipsis: true, tooltip: true },
  { title: t('callLog.colStartTime'), key: 'startTime', minWidth: 160, slot: 'startTime' },
  { title: t('callLog.colProvider'), key: 'displayName', minWidth: 120 },
  { title: t('callLog.colModelName'), key: 'model', minWidth: 140, ellipsis: true, tooltip: true },
  { title: t('callLog.callType'), key: 'invokeType', minWidth: 100, slot: 'invokeType' },
  { title: t('callLog.colApiKeyName'), key: 'apiKeyName', minWidth: 140, ellipsis: true, tooltip: true },
  { title: t('callLog.colApiKeyId'), key: 'apiKey', minWidth: 160, ellipsis: true, tooltip: true },
  ...(!workspaceState.value.internal && (!isEnterprise.value || workspaceState.value.isTenantAdmin)
    ? [{ title: t('callLog.colCost'), key:'cost', slot:'cost', minWidth:112 }] : []),
  { title: t('callLog.colTokens'), key: 'tokens', minWidth: 200, slot: 'tokens' },
  { title: t('callLog.colCallResult'), key: 'callStatus', minWidth: 130, slot: 'callStatus' },
  { title: t('callLog.colFirstTokenCostTime'), key: 'firstTokenCostTime', minWidth: 120, slot: 'firstTokenCostTime' },
  { title: t('callLog.colTotalCostTime'), key: 'totalCostTime', minWidth: 100, slot: 'totalCostTime' },
  { title: t('callLog.colAction'), key: 'action', width: 80, fixed: 'right', slot: 'action' }
])

const buildParams = () => {
  const params = {
    pageNo: pageInfo.pageNo,
    pageSize: pageInfo.pageSize
  }
  if (requestFilter.value) {
    params.requestId = requestFilter.value
  } else if (dateRange.value?.length === 2) {
    params.beginTime = dayjs(dateRange.value[0]).valueOf()
    params.endTime = dayjs(dateRange.value[1]).valueOf()
  }
  if (searchForm.provider) {
    params.provider = searchForm.provider
  }
  if (searchForm.domainType) {
    params.domainType = searchForm.domainType
  }
  if (searchForm.modelName) {
    params.modelName = searchForm.modelName
  }
  if (searchForm.invokeType !== '' && searchForm.invokeType !== null) {
    params.invokeType = searchForm.invokeType
  }
  if (searchForm.apiKey) {
    params.apiKey = searchForm.apiKey
  }
  if (searchForm.callStatus) {
    params.callStatus = searchForm.callStatus
  }
  return params
}

const fetchList = () => {
  loading.value = true
  queryCallLogs(buildParams())
    .then((res) => {
      tableData.value = res?.body?.data || []
      pageInfo.total = res?.body?.total || 0
      if (openLinkedDetail) {
        openLinkedDetail = false
        if (tableData.value[0]?.requestId === requestFilter.value) openDetail(tableData.value[0])
      }
    })
    .catch(() => {
      tableData.value = []
      pageInfo.total = 0
    })
    .finally(() => {
      loading.value = false
    })
}

const onFilterChange = debounce(() => {
  if (!isMounted.value) return
  pageInfo.pageNo = 1
  fetchList()
}, 300)

const onTimeRangeChange = () => {
  if (!isMounted.value) return
  pageInfo.pageNo = 1
  getFilterOptions()
  fetchList()
}

const onModelTypeChange = () => {
  onFilterChange()
}

const handleSearch = () => {
  pageInfo.pageNo = 1
  refreshing.value = true
  fetchList()
  setTimeout(() => {
    refreshing.value = false
  }, 600)
}

const handleReset = () => {
  requestFilter.value = ''
  searchForm.provider = ''
  searchForm.domainType = ''
  searchForm.modelName = ''
  searchForm.invokeType = ''
  searchForm.apiKey = ''
  searchForm.callStatus = ''
  dateRange.value = getDefaultDateRange()
  pageInfo.pageNo = 1
  getFilterOptions()
  resetApiKeyList()
  fetchList()
}
const proxy = useProxy()
const handleExport = () => {
  exporting.value = true
  const params = buildParams()
  delete params.pageNo
  delete params.pageSize
  exportCallLogs(params)
    .then((res) => {
      const blob = new Blob([res], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      })
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `call-logs-${dayjs().format('YYYY-MM-DD-HHmmss')}.xlsx`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      window.URL.revokeObjectURL(url)
      proxy.$Message.success(t('callLog.exportMessage'))
    })
    .catch(() => {})
    .finally(() => {
      exporting.value = false
    })
}

const onPageChange = (page) => {
  pageInfo.pageNo = page
  fetchList()
}

const onPageSizeChange = (size) => {
  pageInfo.pageSize = size
  pageInfo.pageNo = 1
  fetchList()
}

const getFilterOptions = () => {
  const params = {
    pageNo: 1,
    pageSize: 99999
  }
  if (dateRange.value?.length === 2) {
    params.beginDate = dayjs(dateRange.value[0]).format('YYYY-MM-DD HH:mm:ss')
    params.endDate = dayjs(dateRange.value[1]).format('YYYY-MM-DD HH:mm:ss')
  }
  queryStatisticsList(params)
    .then((res) => {
      const rows = res?.dataRows || []
      modelList.value = rows
        .filter((item) => item.inferenceId)
        .map((item) => ({
          inferenceId: item.inferenceId,
          inferenceName: item.inferenceName,
          displayName: cleanModelDisplayName(item.inferenceName, item.provider),
          provider: item.provider
        }))

      const providerMap = new Map()
      rows.forEach((item) => {
        if (item.provider && !providerMap.has(item.provider)) {
          providerMap.set(item.provider, { value: item.provider, label: item.providerName || item.provider })
        }
      })
      providerList.value = Array.from(providerMap.values())
    })
    .catch(() => {
      modelList.value = []
      providerList.value = []
    })
}

const onApiKeyQueryChange = (query) => {
  if (query) {
    onApiKeyRemoteSearch(query)
  } else {
    resetApiKeyList()
  }
}

watch(
  () => searchForm.provider,
  () => {
    if (!isMounted.value) return
    const stillValid = filteredModelList.value.some((item) => item.displayName === searchForm.modelName)
    if (!stillValid) {
      searchForm.modelName = ''
    }
  }
)

onMounted(() => {
  getFilterOptions()
  resetApiKeyList()
  fetchList()
  isMounted.value = true
})

const detailVisible = ref(false)
const detailTab = ref('list')
const detailData = ref(null)
const copyIconRef = ref(copyIcon)
const inputCopyIconRef = ref(copyIcon)
const outputCopyIconRef = ref(copyIcon)
const { toClipboard } = useClipboard()
const detailJsonStr = computed(() => {
  if (!detailData.value) return ''
  try {
    return JSON.stringify(detailData.value, null, 2)
  } catch {
    return ''
  }
})
const contentJson = (value) => {
  try {
    return JSON.stringify(value, null, 2)
  } catch {
    return ''
  }
}
const detailInputJson = computed(() => {
  const content = detailData.value?.content
  if (!content) return ''
  const input = {}
  if (content.systemPrompt != null && content.systemPrompt !== '') input.systemPrompt = content.systemPrompt
  if (content.input != null && content.input !== '') input.input = content.input
  if (content.request != null) input.request = content.request
  return contentJson(input)
})
const detailOutputJson = computed(() => {
  const content = detailData.value?.content
  if (!content) return ''
  const output = {}
  if (content.output != null && content.output !== '') output.output = content.output
  if (content.response != null) output.response = content.response
  return contentJson(output)
})
const openDetail = (row) => {
  detailData.value = row
  detailTab.value = 'list'
  detailVisible.value = true
}
const handleCopyJson = async () => {
  try {
    await toClipboard(detailJsonStr.value)
    proxy.$Message.success(t('explore.common.copySuccess'))
  } catch (e) {
    // copy failed
  }
}
const handleCopyContent = async (kind) => {
  try {
    await toClipboard(kind === 'output' ? detailOutputJson.value : detailInputJson.value)
    proxy.$Message.success(t('explore.common.copySuccess'))
  } catch (e) {
    // copy failed
  }
}
const handleDownloadJson = () => {
  const blob = new Blob([detailJsonStr.value], { type: 'application/json' })
  const url = window.URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `call-log-${detailData.value?.requestId || 'detail'}.json`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  window.URL.revokeObjectURL(url)
}
</script>

<style scoped lang="scss">
.call-log-page {
  .log-table {
    margin-top: 20px;
  }

  .list-header {
    margin-top: 20px;
    width: 100%;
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
      color: rgb(31, 31, 33);
      font-size: 16px;
      font-weight: 600;
      line-height: 24px;
      letter-spacing: 0px;
      text-align: left;
    }
  }
  .filter-form {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 12px 16px;
    align-items: end;
  }
  .filter-actions {
    grid-column: span 2;
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 8px;
  }
  .refresh-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    min-width: 58px;
    min-height: 26px;
    padding: 5px 8px;
    border-radius: 6px;
    cursor: pointer;
    color: #5c6a87;
    font-size: 14px;
    line-height: 16px;
    transition:
      color 0.2s ease,
      background-color 0.2s ease;

    &:hover {
      background-color: #f6f7fb;
      color: #4787ff;

      .refresh-icon-default {
        opacity: 0;
      }
      .refresh-icon-hover {
        opacity: 1;
      }
    }

    .refresh-icon {
      position: relative;
      display: inline-flex;
      flex: 0 0 16px;
      width: 16px;
      height: 16px;
      margin-right: 6px;

      img {
        position: absolute;
        inset: 0;
        width: 16px;
        height: 16px;
        transition:
          opacity 0.2s ease,
          transform 0.2s ease;
      }

      .refresh-icon-default {
        opacity: 1;
      }

      .refresh-icon-hover {
        opacity: 0;
      }
    }

    .refresh-text {
      color: inherit;
    }

    &.spinning {
      .refresh-icon-default,
      .refresh-icon-hover {
        animation: refresh-spin 0.6s linear;
      }
    }
  }
  @keyframes refresh-spin {
    from {
      transform: rotate(0deg);
    }
    to {
      transform: rotate(360deg);
    }
  }
  .reset-btn {
    height: 32px;
    padding: 0 16px;
    border: none;
    border-radius: 4px;
    background-color: rgba(239, 241, 247, 1);
    font-size: 13px;
    color: #1f1f21;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
    transition: color 0.2s;
    &:hover {
      color: #1a6aff;
    }
  }
  .export-btn {
    height: 32px;
    padding: 0 16px;
    border: 1px solid #1a6aff;
    border-radius: 4px;
    background-color: #1a6aff;
    font-size: 13px;
    color: #fff;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
    transition:
      background-color 0.2s,
      color 0.2s;
    &:hover {
      color: #fff;
    }
    &:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }
  }
  .token-wrap {
    display: flex;
    align-items: center;
    gap: 5px;
    :deep(.haloe-tag) {
      height: 18px !important;
      line-height: 18px !important;
      border-radius: 4px;
      padding: 0 6px;
    }
    :deep(.haloe-tag-default.haloe-tag-dark) {
      padding: 0 6px;
    }
  }
  .table-empty {
    padding: 40px 0;
    text-align: center;
    color: #7d7e87;
    font-size: 14px;
    white-space: nowrap;
  }
}
:deep(.haloe-form-item) {
  margin-bottom: 0;
  margin-right: 0;
}
:deep(.haloe-form-item-label) {
  font-size: 13px;
  color: #1f1f21;
}
:deep(.haloe-table-fixed-shadow) {
  &:before {
    border: 1px solid #e1e5ee;
  }
}
:deep(.haloe-table-fixed) {
  &:before {
    border-bottom: 1px solid #e1e5ee;
  }
}
:deep(.haloe-table-fixed-right) {
  &:before {
    border-bottom: 1px solid #e1e5ee;
  }
}
:global(.call-log-detail-drawer .haloe-drawer-body) {
  padding-top: 12px;
}
.detail-wrapper {
  padding: 0 20px 20px;
  :deep(.haloe-tabs-bar:not(.haloe-tabs-bar-vertical)) {
    border-bottom: 1px solid var(--xa-divider, #e7e9ef);
    margin-bottom: 16px;
  }
  .detail-empty {
    margin: 0;
    padding: 6px 0;
    color: #7d7e87;
    font-size: 13px;
    white-space: nowrap;
  }
  .detail-section {
    margin-bottom: 24px;
    .detail-section-title {
      font-size: 14px;
      font-weight: 600;
      color: #1f1f21;
      margin-bottom: 12px;
      padding-left: 8px;
      border-left: 3px solid #1a6aff;
    }
    .detail-row {
      display: flex;
      align-items: flex-start;
      padding: 6px 0;
      .detail-label {
        flex: 0 0 120px;
        font-size: 13px;
        color: #7d7e87;
      }
      .detail-value {
        flex: 1;
        font-size: 13px;
        color: #1f1f21;
        word-break: break-all;
        &.log-content {
          white-space: pre-wrap;
          overflow-wrap: anywhere;
          word-break: normal;
        }
      }
    }
  }
}
.code-editor-wrapper {
  position: relative;
  .code-actions {
    position: absolute;
    top: 12px;
    right: 12px;
    z-index: 2;
    display: flex;
    gap: 8px;
    .code-action-icon {
      width: 16px;
      height: 16px;
      cursor: pointer;
    }
  }
}
.call-content-grid {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.content-code-block {
  .content-code-head {
    display: flex;
    align-items: center;
    margin-bottom: 8px;
    .content-code-title {
      font-size: 13px;
      font-weight: 600;
      color: #1f1f21;
    }
  }
}
.code-mirror {
  :deep(.cm-editor) {
    height: 500px;
    overflow: hidden;
    color: #098658;
    background-color: #f8f9f9;
    border-radius: 8px;
    .cm-gutters {
      display: none;
    }
    .cm-activeLine {
      background-color: transparent;
    }
    .cm-line::selection {
      background-color: #b4d5fe !important;
    }
    .cm-content {
      flex-shrink: 1 !important;
      padding: 16px 20px 16px 16px;
      word-wrap: break-word;
      word-break: break-all;
      white-space: pre-wrap;
    }
  }
}
.code-mirror.content-code-mirror {
  :deep(.cm-editor) {
    height: 200px;
    border: 1px solid #e5e6eb;
  }
}
</style>
