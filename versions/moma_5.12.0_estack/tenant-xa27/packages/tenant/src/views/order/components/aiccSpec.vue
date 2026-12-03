<template>
  <!-- eslint-disable vue/no-mutating-props -->
  <div v-if="isOnceCharge">
    <operateContainer>
      <e-form
        v-if="aiccPeriodTypeList.length > 0"
        :model="aiccOrderData"
      >
        <e-formItem
          required
          prop="sourceSpec"
          style="margin-bottom: 0"
          :label-width="150"
        >
          <template #label>
            <span style="margin-right: 5px">{{ $t('orderManage.common.resourceSpec') }}</span>
          </template>
          <div
            class="charge-item"
            :class="{ active: item.chaGroupName === aiccOrderData.chaGroupName }"
            @click="onChangeValue(item)"
            v-for="(item, index) in aiccPeriodTypeList"
            :key="index"
          >
            {{ item.chaGroupName }}
          </div>
          <div class="period-type-info">
            {{ $t('orderManage.order.packageSpec.aiccPackageDesc') }}
          </div>
        </e-formItem>
        <e-formItem
          prop="orderNum"
          class="order-num"
          :label-width="150"
        >
          <template #label>
            <span class="prefix">*</span>
            <span style="margin-right: 5px">{{ $t('orderManage.common.orderQuantity') }}</span>
          </template>
          <e-input-number
            :max="99"
            :min="1"
            :precision="0"
            v-model="aiccOrderData.orderNum"
            :allow-empty="false"
            :active-change="false"
            style="width: 120px"
          >
          </e-input-number>
          <div class="period-type-info">{{ $t('orderManage.common.maxOrderQuantityTip') }}</div>
        </e-formItem>
      </e-form>
      <div
        v-else
        class="no-order"
      >
        <img
          src="@/assets/img/undercarriage.png"
          alt=""
        />
        <div>{{ $t('orderManage.common.specNotOnShelf') }}</div>
      </div>
    </operateContainer>
  </div>
  <div v-else>
    <operateContainer>
      <e-form-item v-if="aiccTableData?.length > 0">
        <template #label>
          <span class="prefix">*</span>
          <span style="margin-right: 5px">{{ $t('orderManage.common.resourceSpec') }}</span>
        </template>
        <div class="table-filter">
          <e-select
            v-model="modelType"
            @on-change="handleModelTypeChange"
            style="width: 240px; margin-right: 12px"
          >
            <e-option
              v-for="item in modelTypeList"
              :value="item.value"
              :key="item.value"
              >{{ item.label }}</e-option
            >
          </e-select>
          <e-select
            v-model="domainType"
            @on-change="handleModelCategoryChange"
            style="width: 240px; margin-right: 12px"
          >
            <e-option
              v-for="item in modelCategoryOptions"
              :value="item.value"
              :key="item.value"
              >{{ item.label }}</e-option
            >
          </e-select>
          <e-input
            v-model="modelName"
            :placeholder="$t('orderManage.order.aiccSpec.searchSpecNamePlaceholder')"
            :icon="modelName.length > 0 ? 'close' : 'search'"
            style="width: 240px"
            @on-change="handleModelNameChange"
            @on-enter="handleModelNameEnter"
            @on-click="handleModelNameClick"
          ></e-input>
          <e-checkbox
            v-model="isHideOrdered"
            @on-change="handleHideChange"
            >{{ $t('orderManage.common.hideOrderedSpec') }}</e-checkbox
          >
        </div>
        <e-table
          ref="tableRef"
          :columns="columns"
          :data="flattenedData"
          :loading="resourceLoading"
          @on-selection-change="onClickTableRow"
          class="custom-table"
          width="926"
          max-height="396"
        >
          <template #chaGroupName="{ row }">
            <div class="model-name">
              <span
                class="name-width"
                :class="row.isOrdered ? 'font-gray' : ''"
                >{{ row.chaGroupName }}</span
              >
              <div
                v-if="row.chaGroupName === 'SenseVoice'"
                class="voice"
              >
                {{ $t('orderManage.speechRecognition') }}
              </div>
              <div
                v-if="row.chaGroupName === 'CosyVoice'"
                class="voice"
              >
                {{ $t('orderManage.speechSynthesis') }}
              </div>
              <e-tag
                class="added-tag"
                v-if="row.isOrdered"
                color="warning"
                dark
                >{{ $t('orderManage.common.ordered') }}</e-tag
              >
            </div>
          </template>
          <template #domainType="{ row }">
            <span>{{ getModelDescription(row.domainType) }}</span>
          </template>
          <template #scenes="{ row }">
            <div class="scenes-list">
              <div
                v-for="scene in row.scenes"
                :key="scene.sceneId"
                class="scene-item"
              >
                {{ scene.sceneName }}
              </div>
            </div>
          </template>
          <template #fee="{ row }">
            <div class="scenes-list">
              <div
                v-for="scene in row.scenes"
                :key="scene.sceneId"
                class="scene-item fee-style"
              >
                {{ scene.fee + ' ' + $t('orderManage.unit.yuanPerUnit', { unit: scene.unit }) }}
              </div>
            </div>
          </template>
        </e-table>
        <span class="select-number"
          >{{ $t('orderManage.order.aiccSpec.currentlySelected') }}
          <span class="number">{{ selectChaGroupIdArr?.length }}{{ $t('orderManage.order.aiccSpec.countUnit') }}</span>
          {{ $t('orderManage.order.aiccSpec.specText') }}</span
        >
      </e-form-item>
      <div
        v-else
        class="no-order"
      >
        <img
          src="@/assets/img/undercarriage.png"
          alt=""
        />
        <div>{{ $t('orderManage.common.specNotOnShelf') }}</div>
      </div>
      <e-form-item
        v-if="selectChaGroupIdArr?.length > 0"
        :label="$t('orderManage.order.cooperativePlanSpec.currentSelected')"
      >
        <div class="tag-group">
          <div
            v-for="item in selectChaGroupIdArr"
            :key="item.chaGroupId || item"
            class="single-tag"
          >
            <e-tag
              size="large"
              dark
              closable
              :name="item.chaGroupId"
              @on-close="handleCloseTag"
              >{{ item.chaGroupName }}</e-tag
            >
          </div>
        </div>
      </e-form-item>
    </operateContainer>
  </div>
</template>

<script setup>
/* eslint-disable vue/no-mutating-props */
import { useAppConfig } from '@/utils/appConfig'
import { ref, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { buildDomainTypeOptions, getDomainTypeLabel } from '@moma/shared'
import { operateContainer } from '@/views/order/components'
import { onOpenHelperModal } from '@/utils/index.js'
import { debounce } from 'lodash-es'

const config = useAppConfig()
const { t } = useI18n()

const props = defineProps({
  aiccOrderData: { type: Object, default: () => ({}) },
  isOnceCharge: Boolean,
  aiccPeriodTypeList: { type: Array, default: () => [] },
  aiccTableData: { type: Array, default: () => [] },
  resourceLoading: Boolean
})

const flattenedData = ref([]) // 当前按量计费视图表格数据
const currentViewSelectedId = ref([]) // 当前按量计费视图表格已选项ID

const selectChaGroupIdArr = ref([])
const modelType = ref('All')
const modelTypeList = computed(() => [
  {
    label: t('orderManage.common.allModelSeries'),
    value: 'All'
  },
  {
    label: t('orderManage.specSeries.doubao'),
    value: 'doubao'
  }
])
const domainType = ref('All')
// 类别筛选与回显统一走 @moma/shared modelDomain 注册表
const modelCategoryOptions = computed(() => buildDomainTypeOptions(t, ['VISION'], { label: t('orderManage.common.allModelCategory'), value: 'All' }))
const modelName = ref('')
const isHideOrdered = ref(true)

const columns = computed(() => [
  {
    type: 'selection',
    title: '',
    width: 50
  },
  {
    title: t('orderManage.column.specName'),
    key: 'chaGroupName',
    slot: 'chaGroupName',
    width: 340
  },
  {
    title: t('orderManage.column.modelCategory'),
    key: 'domainType',
    slot: 'domainType',
    width: 100,
    tooltip: true
  },
  {
    title: t('orderManage.column.billingScene'),
    key: 'scenes',
    slot: 'scenes',
    width: 210,
    tooltip: true
  },
  {
    title: t('orderManage.order.aiccSpec.referencePrice'),
    key: 'fee',
    slot: 'fee',
    width: 210,
    tooltip: true
  }
])

const tableRef = ref()

/**
 * 根据模型类别值获取对应的描述
 */
const getModelDescription = (domainType) => getDomainTypeLabel(t, domainType, '')

const onClickTableRow = (selectedRows) => {
  const selectedIds = selectedRows.map((row) => row.chaGroupId) || []
  const toCancelSelectIds = currentViewSelectedId.value?.filter((item) => !selectedIds?.includes(item)) || [] // 要取消选中的行ID
  const toAddSelectIds = selectedIds?.filter((item) => !currentViewSelectedId.value?.includes(item)) || [] // 要增加选中的行ID
  props.aiccTableData?.forEach((item) => {
    if (toAddSelectIds?.includes(item.chaGroupId)) {
      item._checked = true
    } else if (toCancelSelectIds?.includes(item.chaGroupId)) {
      item._checked = false
    }
  }) // 更新全量表格勾选状态
  selectChaGroupIdArr.value =
    props.aiccTableData
      ?.filter((item) => item._checked)
      ?.map((item) => {
        return {
          chaGroupId: item.chaGroupId,
          chaGroupName: item.chaGroupName,
          productOrderNum: 1
        }
      }) || []
  filterTableData() // 更新表格勾选状态和currentViewSelectedId
}

const handleCloseTag = (_, name) => {
  props.aiccTableData.forEach((item) => {
    if (item.chaGroupId === name) {
      item._checked = false
    }
  }) // 更新全量表格勾选状态
  selectChaGroupIdArr.value =
    props.aiccTableData
      ?.filter((item) => item._checked)
      ?.map((item) => {
        return {
          chaGroupId: item.chaGroupId,
          chaGroupName: item.chaGroupName,
          productOrderNum: 1
        }
      }) || []
  filterTableData() // 更新表格勾选状态和currentViewSelectedId
}

const filterTableData = () => {
  let filteredData = []
  filteredData = props.aiccTableData
  switch (modelType.value) {
    case 'All':
      filteredData = filteredData
      break
    case 'doubao':
      filteredData = filteredData?.filter((item) => /doubao/.test(item.chaGroupName))
      break
  }
  if (domainType.value !== 'All') {
    filteredData = filteredData?.filter((item) => item?.domainType === domainType.value)
  }
  if (modelName.value?.length > 0) {
    const regex = new RegExp(modelName.value, 'i')
    filteredData = filteredData?.filter((item) => regex.test(item.chaGroupName))
  }
  if (isHideOrdered.value) {
    filteredData = filteredData?.filter((item) => !item.isOrdered)
  }
  flattenedData.value = filteredData || []
  currentViewSelectedId.value = filteredData?.filter((item) => item._checked)?.map((item) => item.chaGroupId) || []
}

const handleModelTypeChange = () => {
  filterTableData()
}
const handleModelCategoryChange = () => {
  filterTableData()
}

const handleModelNameChange = debounce(() => filterTableData(), 300)

const handleModelNameEnter = () => {
  filterTableData()
}

const handleModelNameClick = () => {
  if (modelName.value?.length > 0) {
    modelName.value = ''
  }
  filterTableData()
}

const handleHideChange = () => {
  filterTableData()
}

const onChangeValue = (item) => {
  props.aiccOrderData.chaGroupName = item.chaGroupName
  props.aiccOrderData.price = item.scenes[0].fee
  props.aiccOrderData.chaGroupId = item.chaGroupId
}

defineExpose({
  selectChaGroupIdArr,
  filterTableData
})
</script>

<style lang="scss" scoped>
.charge-item {
  margin-bottom: 10px;
  padding: 0 12px;
  height: 36px;
  line-height: 36px;
  margin-right: 12px;
  display: inline-block;
  text-align: center;
  border: 1px solid #cdd3e3;
  border-radius: 4px;
  cursor: pointer;
  background-color: #f6f7fb;
}

.charge-item.active {
  background-color: rgb(220, 232, 255);
  color: rgb(26, 106, 255);
  border-color: #1a6aff;
}

.charge-item:hover {
  color: rgb(26, 106, 255);
}
.order-num {
  margin-top: 10px;
  margin-bottom: 20px;
}
.haloe-checkbox-wrapper {
  margin-left: 0px;
  margin-right: 0;
}
.scenes-list {
  width: 100%;
}

.scene-item {
  padding: 10px 0;
  position: relative;
}

.scene-item::after {
  content: '';
  position: absolute;
  left: -20px;
  right: 0;
  bottom: 0;
  width: 210px;
  height: 0.5px;
  background-color: #e1e5ee;
}

.scene-item:last-child::after {
  display: none;
}

.fee-style {
  color: #e63a2e;
  font-weight: 500;
}
.no-order {
  margin: 0px 0px 20px 0px;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.period-type-info {
  margin-top: 4px;
  margin-bottom: 10px;
  font-size: 12px;
  line-height: 12px;
  color: #7d7e87;
}

.table-filter {
  display: flex;
  margin-bottom: 20px;

  :deep(.haloe-checkbox-wrapper) {
    margin-left: 24px;
  }
}

.select-number {
  color: #7d7e87;
  .number {
    color: #3e3f43;
  }
}

.model-name {
  display: flex;
  align-items: center;
}

.voice {
  height: 18px;
  width: 56px;
  line-height: 18px;
  text-align: center;
  margin-left: 8px;
  border-radius: 2px;
  background: linear-gradient(rgba(0, 79, 255, 0.1), rgba(0, 255, 246, 0.1), rgba(0, 237, 255, 0.1));
  color: #001aff;
  font-size: 12px;
  font-weight: 500;
}
.added-tag {
  margin-left: 10px;
  line-height: 20px;
  flex-shrink: 0;
  white-space: nowrap;
}

.tag-group {
  display: flex;
  flex-wrap: wrap;

  .single-tag {
    margin-right: 12px;

    :deep(.haloe-tag .haloe-icon-close) {
      color: #979797 !important;
      top: 0;
    }
  }
}

.link {
  cursor: pointer;
  color: #1a6aff;
}

.prefix {
  display: inline-block;
  margin-right: 4px;
  line-height: 1;
  font-family: SimSun;
  color: #e63a2e;
}
</style>
