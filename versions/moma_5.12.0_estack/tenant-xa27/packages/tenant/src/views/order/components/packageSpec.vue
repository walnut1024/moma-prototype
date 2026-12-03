<template>
  <operateContainer>
    <!-- 模型类型单选按钮 -->
    <e-form-item>
      <template #label>
        <span class="prefix">*</span>
        <span>{{ $t('orderManage.common.modelType') }}</span>
      </template>
      <e-radio-group
        v-model="modelCategory"
        @on-change="onModelCategoryChange"
      >
        <e-radio label="presetModelService">{{ $t('orderManage.common.normalModel') }}</e-radio>
        <e-radio label="aicc">{{ $t('orderManage.order.packageSpec.aiccModel') }}</e-radio>
        <!-- <e-radio label="voice">语音通话</e-radio> -->
      </e-radio-group>
    </e-form-item>
    <!-- 自营模型一次性计费 -->
    <div v-if="modelCategory === 'presetModelService'">
      <e-form
        v-if="periodTypeList.length > 0"
        :model="onceChargeVal"
      >
        <e-formItem
          required
          prop="sourceSpec"
          style="margin-bottom: 0"
          :label-width="150"
        >
          <template #label>
            <span style="margin-right: 5px">{{ $t('orderManage.common.resourceSpec') }}</span>
            <e-tooltip
              max-width="300"
              placement="top"
              transfer
            >
              <e-icon
                class="title-info"
                type="help-circle"
                size="14"
              />
              <template #content>
                <span>{{ $t('orderManage.order.packageSpec.resourcePointFormula') }} </span>
              </template>
            </e-tooltip>
          </template>
          <div
            class="charge-item"
            :class="{ active: item.chaGroupId === selectedId }"
            @click="onSelectSelfOnce(item)"
            v-for="(item, index) in periodTypeList"
            :key="index"
          >
            {{ item.chaGroupName }}
          </div>
          <div class="period-type-info">
            {{ $t('orderManage.order.packageSpec.packageDesc') }}
          </div>
        </e-formItem>
        <e-formItem
          prop="orderNum"
          class="order-num"
          :label-width="150"
          v-model="onceChargeVal.orderNum"
        >
          <template #label>
            <span class="prefix">*</span>
            <span style="margin-right: 5px">{{ $t('orderManage.common.orderQuantity') }}</span>
          </template>
          1
          <!-- <e-input-number
            :max="99"
            :min="1"
            :precision="0"
            v-model="onceChargeVal.orderNum"
            :allow-empty="false"
            :active-change="false"
            style="width: 120px"
          >
          </e-input-number> -->
          <!-- <div class="period-type-info">{{ $t('orderManage.common.maxOrderQuantityTip') }}</div> -->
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
    </div>
    <!-- 机密模型一次性计费 -->
    <div v-if="modelCategory === 'aicc'">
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
            :class="{ active: item.chaGroupId === aiccOrderData.chaGroupId }"
            @click="onSelectAiccOnce(item)"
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
          1
          <!-- <e-input-number
            :max="99"
            :min="1"
            :precision="0"
            v-model="aiccOrderData.orderNum"
            :allow-empty="false"
            :active-change="false"
            style="width: 120px"
          >
          </e-input-number> -->
          <!-- <div class="period-type-info">{{ $t('orderManage.common.maxOrderQuantityTip') }}</div> -->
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
    </div>
    <!-- 智能设备语音通话（暂不开放） -->
    <!-- <div v-if="modelCategory === 'voice'">
      <VoiceOnceSpec
        :voiceSpecificationsList="voiceSpecificationsList"
        :voiceOnceOrderData="voiceOnceOrderData"
        @handleSpecChange="handleVoiceSpecChange"
        @handleOrderNumChange="handleVoiceOrderNumChange"
      />
    </div> -->
  </operateContainer>
</template>

<script setup>
import { useAppConfig } from '@/utils/appConfig'
import { ref, reactive, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { onOpenHelperModal } from '@/utils/index.js'
import { operateContainer } from '@/views/order/components'

const { t } = useI18n()
const config = useAppConfig()

const props = defineProps({
  periodTypeList: Array,
  aiccPeriodTypeList: Array,
  replyOnceChaGroupId: String,
  replyAiccOnceChaGroupId: String,
  replySelfOnceOrderNum: Number,
  replyAiccOnceOrderNum: Number,
  initModelCategory: {
    type: String,
    default: 'presetModelService'
  }
})

const emit = defineEmits(['updateModelCategory', 'selectSelfOnce', 'selectAiccOnce', 'updateSelfOnceOrderNum', 'updateAiccOnceOrderNum'])

const modelCategory = ref(props.initModelCategory)
watch(
  () => props.initModelCategory,
  (val) => {
    modelCategory.value = val
  }
)
const onceChargeVal = ref({ orderNum: 1 })
const selectedKey = ref()
const singleOncePrice = ref()
const selectedId = ref()
const aiccOrderData = reactive({
  orderNum: 1,
  chaGroupId: null,
  chaGroupName: null,
  price: 0
})

const onModelCategoryChange = () => {
  emit('updateModelCategory', modelCategory.value)
}

const onSelectSelfOnce = (item) => {
  selectedKey.value = item.chaGroupName
  singleOncePrice.value = item.scenes[0].fee
  selectedId.value = item.chaGroupId
  emit('selectSelfOnce', {
    chaGroupId: item.chaGroupId,
    chaGroupName: item.chaGroupName,
    price: item.scenes[0].fee
  })
}

const onSelectAiccOnce = (item) => {
  aiccOrderData.chaGroupId = item.chaGroupId
  aiccOrderData.chaGroupName = item.chaGroupName
  aiccOrderData.price = item.scenes[0].fee
  emit('selectAiccOnce', {
    chaGroupId: item.chaGroupId,
    chaGroupName: item.chaGroupName,
    price: item.scenes[0].fee
  })
}

// 监听规格列表变化，回显统一订购页返回的规格或默认选中第一个
watch(
  () => props.periodTypeList,
  (list) => {
    if (list?.length > 0) {
      // 统一订购确认页返回时，回显之前选中的规格和数量
      if (props.replyOnceChaGroupId) {
        const tempItem = list.find((item) => item.chaGroupId === props.replyOnceChaGroupId)
        if (tempItem) {
          selectedId.value = tempItem.chaGroupId
          selectedKey.value = tempItem.chaGroupName
          singleOncePrice.value = tempItem.scenes[0]?.fee
          emit('selectSelfOnce', {
            chaGroupId: tempItem.chaGroupId,
            chaGroupName: tempItem.chaGroupName,
            price: tempItem.scenes[0]?.fee
          })
          return
        }
      }
      const first = list[0]
      selectedId.value = first.chaGroupId
      selectedKey.value = first.chaGroupName
      singleOncePrice.value = first.scenes[0]?.fee
      emit('selectSelfOnce', {
        chaGroupId: first.chaGroupId,
        chaGroupName: first.chaGroupName,
        price: first.scenes[0]?.fee
      })
    }
  },
  { immediate: true }
)

watch(
  () => props.replySelfOnceOrderNum,
  (num) => {
    if (num) {
      onceChargeVal.value.orderNum = num
    }
  },
  { immediate: true }
)

watch(
  () => onceChargeVal.value.orderNum,
  (num) => {
    emit('updateSelfOnceOrderNum', num)
  },
  { immediate: true }
)

watch(
  () => props.aiccPeriodTypeList,
  (list) => {
    if (list?.length > 0) {
      // 统一订购确认页返回时，回显之前选中的规格和数量
      if (props.replyAiccOnceChaGroupId) {
        const tempItem = list.find((item) => item.chaGroupId === props.replyAiccOnceChaGroupId)
        if (tempItem) {
          aiccOrderData.chaGroupId = tempItem.chaGroupId
          aiccOrderData.chaGroupName = tempItem.chaGroupName
          aiccOrderData.price = tempItem.scenes[0]?.fee
          emit('selectAiccOnce', {
            chaGroupId: tempItem.chaGroupId,
            chaGroupName: tempItem.chaGroupName,
            price: tempItem.scenes[0]?.fee
          })
          return
        }
      }
      const first = list[0]
      aiccOrderData.chaGroupId = first.chaGroupId
      aiccOrderData.chaGroupName = first.chaGroupName
      aiccOrderData.price = first.scenes[0]?.fee
      emit('selectAiccOnce', {
        chaGroupId: first.chaGroupId,
        chaGroupName: first.chaGroupName,
        price: first.scenes[0]?.fee
      })
    }
  },
  { immediate: true }
)

watch(
  () => props.replyAiccOnceOrderNum,
  (num) => {
    if (num) {
      aiccOrderData.orderNum = num
    }
  },
  { immediate: true }
)

watch(
  () => aiccOrderData.orderNum,
  (num) => {
    emit('updateAiccOnceOrderNum', num)
  },
  { immediate: true }
)

defineExpose({
  modelCategory,
  onceChargeVal,
  selectedId,
  selectedKey,
  singleOncePrice,
  aiccOrderData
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
.period-type-info {
  margin-top: 4px;
  margin-bottom: 10px;
  font-size: 12px;
  line-height: 12px;
  color: #7d7e87;
}
.no-order {
  margin: 0px 0px 20px 0px;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.prefix {
  display: inline-block;
  margin-right: 4px;
  line-height: 1;
  font-family: SimSun;
  color: #e63a2e;
}
:deep(.haloe-radio-group) {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  .haloe-radio-group-item {
    border-radius: 4px !important;
    border: 1px solid #d9d9d9;
    &::after {
      width: 0 !important;
    }
    &::before {
      width: 0 !important;
    }
    display: flex;
    align-items: center;
    justify-content: center;
    min-width: 120px;
    background-color: #f6f7fb;
  }
  .haloe-radio {
    display: none;
  }
  .haloe-radio-wrapper-checked {
    border: 1px solid #1a6aff !important;
    box-shadow: none;
    background-color: #dce8ff;
    color: #1a6aff;
  }
}
.link {
  cursor: pointer;
  color: #1a6aff;
}
</style>
