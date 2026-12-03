<template>
  <div class="search-header xa-usage-filters">
    <e-form
      ref="searchFormRef"
      label-position="top"
      :model="searchForm"
      class="form-row"
    >
      <div class="one-row">
        <div class="left-part">
          <e-formItem
            :label="$t('explore.statisticsCenter.timeRangeLabel')"
            prop="timePreset"
            class="time-range-form-item xa-usage-time-field"
          >
            <div class="xa-usage-time" role="group" :aria-label="$t('explore.statisticsCenter.timeRangeLabel')">
              <button
                v-for="item in timePresetList"
                :key="item.value"
                :aria-pressed="searchForm.timePreset === item.value"
                type="button"
                @click="onTimePresetChange(item.value)"
              >
                {{ item.label }}
              </button>
            </div>
          </e-formItem>
          <e-formItem
            v-if="searchForm.timePreset === 'custom'"
            prop="date"
            class="date-picker-form-item"
          >
            <e-date-picker
              ref="datePickerRef"
              :model-value="[searchForm.beginDate, searchForm.endDate]"
              type="datetimerange"
              :placeholder="$t('explore.statisticsCenter.selectDateTimeRangePlaceholder')"
              :options="options"
              :time-picker-options="timePickerOptions"
              format="yyyy-MM-dd HH:mm"
              separator=" - "
              :clearable="false"
              :editable="false"
              confirm
              @on-change="onDateChange"
              @on-ok="onConfirmDate"
              @on-clear="onClearDate"
                transfer
            ></e-date-picker>
          </e-formItem>
        </div>
        <div class="extra-actions search-extra-actions">
          <div class="checkbox">
            <e-checkbox
              :label="$t('explore.statisticsCenter.displayMillionTokensCheckbox')"
              size="large"
              v-model="localCheckedMillion"
              @on-change="onChangeUnit"
            ></e-checkbox>
          </div>
        </div>
      </div>
      <div class="bottom-container xa-usage-filter-grid">
        <e-formItem
          :label="$t('explore.statisticsCenter.providerLabel')"
          prop="provider"
        >
          <e-select
            v-model="searchForm.provider"
            :placeholder="$t('explore.statisticsCenter.selectProviderPlaceholder')"
            :search-placeholder="$t('common.inputPlaceholder')"
            filterable
            clearable
            show-filter
          >
            <e-option
              v-for="item in providerList"
              :value="item.value"
              :key="item.value"
            >
              {{ item.label }}
            </e-option>
          </e-select>
        </e-formItem>
        <e-formItem
          :label="$t('explore.statisticsCenter.modelName')"
          prop="inferenceId"
        >
          <e-select
            v-model="searchForm.inferenceId"
            multiple
            filterable
            show-filter
            clearable
            :limited="5"
            :search-placeholder="$t('common.inputPlaceholder')"
            :placeholder="$t('common.all')"
          >
            <e-option
              v-for="item in filteredModelList"
              :value="item.inferenceId"
              :key="item.inferenceId"
            >
              {{ item.inferenceName }}
            </e-option>
          </e-select>
        </e-formItem>
        <e-formItem
          :label="$t('explore.statisticsCenter.invokeTypeLabel')"
          prop="invokeType"
        >
          <e-select
            v-model="searchForm.invokeType"
            :disabled="isInvokeTypeLocked"
            :placeholder="$t('explore.statisticsCenter.selectInvokeTypePlaceholder')"
          >
            <e-option
              v-for="item in invokeTypeList"
              :value="item.type"
              :key="item.id"
            >
              {{ item.label }}
            </e-option>
          </e-select>
        </e-formItem>
        <e-formItem
          :label="$t('apiKeyManage.name')"
          prop="apiKeyId"
        >
          <e-select
            ref="apiKeySelectRef"
            :class="{ 'api-key-select--deleted': isDeletedApiKeySelected }"
            :style="{ '--deleted-text': `'${$t('explore.statisticsCenter.deletedTag')}'` }"
            v-model="searchForm.apiKeyId"
            :placeholder="$t('common.all')"
            :search-placeholder="$t('common.inputPlaceholder')"
            filterable
            clearable
            show-filter
            :loading="apiKeyLoading"
            @on-open-change="onApiKeyOpenChange"
            @on-query-change="onApiKeyQueryChange"
          >
            <e-option
              v-for="item in apiKeyList"
              :value="item.apiKey"
              :label="item.name"
              :key="item.apiKey"
            >
              <span class="api-key-option-name">{{ item.name }}</span>
              <span
                v-if="item.deleted"
                class="api-key-deleted-tag"
                >{{ $t('explore.statisticsCenter.deletedTag') }}</span
              >
            </e-option>
          </e-select>
        </e-formItem>
        <e-formItem :label="$t('xaActivity.user')" prop="ramIds" class="usage-user-filter">
          <e-select
            v-model="searchForm.ramIds"
            :placeholder="$t('xaActivity.allUsers')"
            :search-placeholder="$t('common.inputPlaceholder')"
            :aria-label="$t('xaActivity.user')"
            multiple
            filterable
            clearable
            show-filter
          >
            <e-option v-for="item in ramUserData" :key="item.id" :value="item.id">
              {{ item.label }}
            </e-option>
          </e-select>
        </e-formItem>
        <e-formItem prop="granularity">
          <template #label>
            <span class="granularity-label">
              {{ $t('explore.statisticsCenter.timePrecisionLabel') }}
              <e-tooltip
                theme="light"
                placement="top"
                transfer
                max-width="300"
              >
                <e-icon
                  type="help-circle"
                  size="14"
                />
                <template #content>
                  <div class="granularity-tip-content">
                    <div
                      v-for="item in granularityHintList"
                      :key="item.label"
                      class="granularity-tip-row"
                    >
                      <span class="granularity-tip-label">{{ item.label }}</span>
                      <span class="granularity-tip-text">{{ item.range }}</span>
                      <span class="granularity-tip-text">{{ item.limit }}</span>
                    </div>
                  </div>
                </template>
              </e-tooltip>
            </span>
          </template>
          <e-select
            v-model="searchForm.granularity"
            :placeholder="$t('explore.statisticsCenter.selectTimePrecisionPlaceholder')"
          >
            <e-option
              v-for="item in timeGranularityList"
              :value="item.value"
              :key="item.value"
            >
              {{ item.label }}
            </e-option>
          </e-select>
        </e-formItem>
        <e-formItem class="operation-btns-form-item">
          <div class="operation-btns xa-usage-filter-actions">
            <e-button
              type="primary"
              @click="onClickSearch"
              >{{ $t('explore.statisticsCenter.query') }}
            </e-button>
            <e-button
              type="default"
              @click="onClickReset"
              >{{ $t('explore.statisticsCenter.reset') }}</e-button
            >
            <e-tooltip
              placement="top"
              :content="$t('explore.statisticsCenter.refresh')"
            >
              <SvgIcon
                name="refresh"
                class="refresh-icon"
                :class="{ spinning: refreshLoading }"
                color="#5C6A87"
                :width="18"
                :height="18"
                @click="onClickRefresh"
              />
            </e-tooltip>
          </div>
        </e-formItem>
      </div>
    </e-form>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import dayjs from 'dayjs'
import { debounce, uniqBy, mapValues, keyBy } from 'lodash-es'
import { queryStatisticsList, queryApiKeyListByNameLike } from '@/api/statisticsCenter'
import useStatisticsList from '../useStatisticsList.js'
import {
  applyDefaultRange,
  validateGranularityRange,
  getTimePickerOptions,
  getGranularityHintList,
  timePresetList,
  normalizeRangeOnConfirm,
  isDateEnabled
} from '../useGranularityRange.js'
import useSelectScrollLoad from '@/composables/useSelectScrollLoad.js'
import { cleanModelDisplayName } from '@/utils/common'

const { t } = useI18n()

// search：点击查询/重置或分类切换（父级执行指标+列表刷新）；refresh：点击刷新按钮；changeUnit：透传单位切换
const emit = defineEmits(['search', 'refresh', 'changeUnit'])
const props = defineProps({
  checkedMillion: {
    type: Boolean,
    default: false
  },
  // 刷新加载态：为 true 时刷新图标持续旋转并禁止重复点击
  refreshLoading: {
    type: Boolean,
    default: false
  },
  // 该分类对应的 domainTypes，由父组件按 tab 传入（language→TEXT / vision→VISION / voice→SPEECH）
  domainTypes: {
    type: Array,
    default: () => ['TEXT']
  },
  // 页面内子类型（video 的 VIDEO_DURATION 等、voice 的 AUDIO_COMPREHENSION 等），无子类型的页面不传
  subType: {
    type: String,
    default: ''
  }
})

const route = useRoute()

const { invokeTypeList, InvokeNameMap, ramUserData, isInvokeTypeLocked, lockedInvokeType } = useStatisticsList()

// 时间精度选项：默认按日（取值对齐后端 granularity 枚举 DAY/HOUR/MINUTE）
const timeGranularityList = computed(() => [
  { value: 'DAY', label: t('explore.statisticsCenter.byDayLabel') },
  { value: 'HOUR', label: t('explore.statisticsCenter.byHourLabel') }
])

const granularityHintList = computed(() => getGranularityHintList())

const searchFormRef = ref()
const datePickerRef = ref()

// 初始查询参数工厂：重置时按当前时刻重算今日范围，保证与挂载初始值一致
const createInitialSearchForm = () => ({
  beginDate: dayjs().startOf('day').format('YYYY-MM-DD HH:mm'),
  endDate: dayjs().endOf('day').format('YYYY-MM-DD HH:mm'),
  // 时间范围快捷项：today/3d/7d/30d/custom，默认今日；custom 时展开右侧日期选择
  timePreset: 'today',
  invokeType: isInvokeTypeLocked.value ? lockedInvokeType : InvokeNameMap.All,
  ramIds: [],
  defaultPoolId: route.query.poolId,
  provider: '',
  // 已选模型 id 列表（模型下拉为多选）
  inferenceId: [],
  apiKeyId: '',
  // 初始精度与 timePreset 'today' 的联动映射一致（today/yesterday/7d→HOUR，30d→DAY）
  granularity: 'HOUR'
})

const searchForm = reactive({
  ...createInitialSearchForm(),
  inferenceId: typeof route.query.model === 'string' ? [route.query.model] : [],
  apiKeyId: typeof route.query.key === 'string' ? route.query.key : ''
})

// 时间快捷项联动精度：today/yesterday/7d 按小时，30d 按天；custom 固定 HOUR
const PRESET_GRANULARITY_MAP = { today: 'HOUR', yesterday: 'HOUR', '7d': 'HOUR', '30d': 'DAY' }

// 快捷时间范围切换：仅联动表单值（精度，不修改 beginDate/endDate），查询由查询按钮统一触发
const onTimePresetChange = (preset) => {
  if (searchForm.timePreset === preset) {
    return
  }
  searchForm.timePreset = preset
  searchForm.granularity = preset === 'custom' ? 'HOUR' : PRESET_GRANULARITY_MAP[preset]
}

const onDateChange = (dateRange) => {
  searchForm.beginDate = dayjs(dateRange[0]).format('YYYY-MM-DD HH:mm')
  searchForm.endDate = dayjs(dateRange[1]).format('YYYY-MM-DD HH:mm')
}

// datetimerange 确认后仅按精度归一化表单值，查询由查询按钮统一触发
const onConfirmDate = () => {
  normalizeRangeOnConfirm(searchForm)
}

const onClearDate = () => {
  applyDefaultRange(searchForm, searchForm.granularity)
}

const isEnableDate = (date) => isDateEnabled(date)

const options = computed(() => ({
  disabledDate(date) {
    return !isEnableDate(date)
  }
}))

// 按精度锁定时间选择器时分秒可选范围（steps），供 :time-picker-options 绑定
const timePickerOptions = computed(() => getTimePickerOptions(searchForm.granularity))

const totalModelList = ref([])
const providerList = ref([])
const filteredModelList = ref([])

// 日期格式化：非自定义快捷项由后端按 timePreset 计算范围，begin/end 传空串；自定义时保留 picker 选中的时分秒
const dateFormatString = (date) => {
  if (!date || searchForm.timePreset !== 'custom') {
    return ''
  } else {
    return dayjs(date).format('YYYY-MM-DD HH:mm')
  }
}

// 用统计列表接口(pageSize=99999 拉全量)一次派生 模型下拉 + 服务商下拉
// 注意：填下拉时不带 provider/apiKey 过滤，否则选中后下拉只剩自身一项无法切回
const getFilterOptions = () => {
  if (!isRangeValid()) {
    return
  }
  const params = {
    pageNo: 1,
    pageSize: 99999,
    // invokeType: +searchForm.invokeType,
    beginDate: dateFormatString(searchForm.beginDate),
    endDate: dateFormatString(searchForm.endDate),
    // ramIds: searchForm.ramIds || [],
    domainTypes: props.domainTypes,
    subType: props.subType || undefined,
    granularity: searchForm.granularity,
    timePreset: searchForm.timePreset
  }

  queryStatisticsList(params)
    .then((res) => {
      const rows = res?.dataRows || []
      // 模型下拉：按 inferenceId 去重（保留 provider 供按服务商过滤；displayName 为去除供应商后的展示名）
      totalModelList.value = rows
        .filter((item) => item.inferenceId)
        .map((item) => ({
          inferenceId: item.inferenceId,
          inferenceName: item.inferenceName,
          // displayName: cleanModelDisplayName(item.inferenceName, item.provider),
          provider: item.provider
        }))

      // 服务商下拉：按 provider 去重，value=provider 编码，label=providerName 展示名
      providerList.value = uniqBy(
        rows.filter((item) => item.provider),
        'provider'
      ).map((item) => ({
        value: item.provider,
        label: item.providerName || item.provider
      }))
      searchForm.provider = providerList.value.find((item) => item.value === searchForm.provider) ? searchForm.provider : ''
      resetSearchModelNames()
      refreshFilteredLists()
    })
    .catch(() => {
      modelList.value = []
      providerList.value = []
    })
}

const refreshFilteredLists = () => {
  filteredModelList.value = uniqBy(
    totalModelList.value.filter((item) => !searchForm.provider || item.provider === searchForm.provider),
    'inferenceId'
  )
}

const resetSearchModelNames = () => {
  searchForm.inferenceId =
    searchForm.inferenceId?.filter((inferenceId) =>
      totalModelList.value.some((item) => item.inferenceId === inferenceId && (!searchForm.provider || item.provider === searchForm.provider))
    ) || []
}

// 影响筛选项下拉的字段变化时防抖重拉（避免时间选择等连续变更触发多次请求）
const debouncedGetFilterOptions = debounce(() => getFilterOptions(), 100)

watch(
  () => [searchForm.timePreset, searchForm.beginDate, searchForm.endDate, searchForm.granularity],
  () => {
    debouncedGetFilterOptions()
  },
  { deep: true }
)

// 查询按钮前置校验：custom 校验本地日期范围，快捷项校验 preset 跨度与精度上限匹配（如 30d 只能选 DAY）
const isRangeValid = () => validateGranularityRange(searchForm)

// 切换分类（domainTypes）或子类型（subType）：重置旧分类下选中的模型/服务商并重新拉取观测数据（非按钮操作，不校验时间范围）
const onCategoryChange = () => {
  // 旧分类选中的模型/服务商在新分类下无意义，先清空
  searchForm.provider = ''
  searchForm.inferenceId = []
  searchForm.ramIds = []
  getFilterOptions()
  emit('search')
}

// 点击查询：先校验时间范围，再刷新筛选项下拉并从第 1 页查询（父级在 search 处理中重置分页）
const onClickSearch = () => {
  if (!isRangeValid()) {
    return
  }
  emit('search')
}

// 点击重置：全部查询参数恢复初始值（日期按当前时刻重算今日），再执行查询
const onClickReset = () => {
  Object.assign(searchForm, createInitialSearchForm())
  onClickSearch()
}

// 点击刷新：刷新中禁止重复触发；先校验时间范围，再按当前筛选条件刷新（保持当前页）
const onClickRefresh = () => {
  if (props.refreshLoading || !isRangeValid()) {
    return
  }
  emit('refresh')
}

const localCheckedMillion = ref(false)
const onChangeUnit = (val) => {
  emit('changeUnit', val)
}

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

// 累积记录已加载 apiKey 的删除标记，避免下拉列表重置/搜索后丢失选中项的"已删除"状态
const apiKeyDeletedMap = ref(new Map())

// 当前选中的 API Key 是否为已删除
const isDeletedApiKeySelected = computed(() => !!apiKeyDeletedMap.value.get(searchForm.apiKeyId))

const getApiKeyList = () => {
  resetApiKeyList()
}

const onApiKeyQueryChange = (query) => {
  if (query) {
    onApiKeyRemoteSearch(query)
  } else {
    resetApiKeyList()
  }
}

onMounted(() => {
  getFilterOptions()
  getApiKeyList()
})

// Keep the selected time range, units, subtype and chart/list view when switching projects.
watch(() => [route.query.workspaceId, route.query.key, route.query.model], ([id, key, model], previous) => {
  if (route.name !== 'statisticsList' || route.query.scope !== 'project') return
  if (id && id !== previous[0]) {
    searchForm.apiKeyId = ''
    apiKeyDeletedMap.value.clear()
    getApiKeyList()
    onCategoryChange()
  } else if (key !== previous[1] || model !== previous[2]) {
    searchForm.apiKeyId = typeof key === 'string' ? key : ''
    searchForm.inferenceId = typeof model === 'string' ? [model] : []
    emit('search')
  }
})

watch(
  () => props.checkedMillion,
  (val) => {
    localCheckedMillion.value = val
  }
)

watch(
  apiKeyList,
  (list) => {
    list.forEach((item) => {
      apiKeyDeletedMap.value.set(item.apiKey, !!item.deleted)
    })
  },
  { deep: true }
)

watch(
  () => searchForm.provider,
  () => {
    // 切换服务商：剔除不在过滤后列表内的已选模型（仅维护表单一致性，不触发查询）
    resetSearchModelNames()
    refreshFilteredLists()
  }
)

watch(
  () => [props.domainTypes, props.subType],
  () => {
    onCategoryChange()
  },
  { deep: true }
)

// 暴露给父组件：查询参数来源 searchForm 与日期格式化方法
defineExpose({
  searchForm,
  dateFormatString
})
</script>

<style lang="scss" scoped>
.granularity-label {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.granularity-tip-content {
  font-size: 12px;
  line-height: 18px;

  .granularity-tip-row {
    display: flex;
    align-items: center;
    gap: 6px;
    white-space: nowrap;

    & + & {
      margin-top: 2px;
    }
  }

  .granularity-tip-label {
    font-weight: 600;
  }

  .granularity-tip-text {
    color: #7b8495;
  }
}

.search-header {
  .one-row, .left-part {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: 12px 16px;
  }

  .one-row {
    justify-content: space-between;
    margin-bottom: 16px;
  }

  .extra-actions { padding-bottom: 7px; }

  :deep(.haloe-select-mutiple-tag) { max-width: calc(100% - 50px); }
  .refresh-icon {
    cursor: pointer;
    &:hover { color: #1a6aff; }
    &.spinning { animation: refresh-spin 0.8s linear infinite; }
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

.checkbox {
  margin-right: 10px;
}
:deep(.haloe-checkbox-wrapper) {
  display: flex-inline;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  font-weight: 400;
  line-height: 22px;
  letter-spacing: 0px;
  text-align: justify;
  margin-right: 5px;
  .haloe-checkbox-label-text {
    color: #1f1f21;
  }
}

:deep(.haloe-select-dropdown .haloe-search .haloe-input) {
  margin-left: 4px;
}

.api-key-option-name {
  display: inline-block;
  max-width: 200px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  vertical-align: middle;
}

.api-key-deleted-tag {
  display: inline-block;
  margin-left: 8px;
  padding: 0 4px;
  height: 15px;
  line-height: 15px;
  border-radius: 4px;
  font-size: 8px;
  color: #5c6a87;
  background: #eff1f7;
  vertical-align: middle;
}

/* 选中已删除的 API Key 时，在已选展示文案后追加"已删除"标记（保留 tag 样式） */
:deep(.api-key-select--deleted .haloe-select-selected-value)::after {
  content: var(--deleted-text);
  display: inline-block;
  margin-left: 8px;
  padding: 0 4px;
  height: 15px;
  line-height: 15px;
  border-radius: 4px;
  font-size: 8px;
  color: #5c6a87;
  background: #eff1f7;
  vertical-align: middle;
}
</style>
