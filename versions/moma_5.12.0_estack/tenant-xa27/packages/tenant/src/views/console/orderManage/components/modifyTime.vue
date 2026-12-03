<template>
  <e-modal
    :model-value="visibleValue"
    :title="$t('orderManage.modifyTimeTitle')"
    :closable="false"
    :mask-closable="false"
    class-name="model-footer-no-border"
  >
    <div class="tokens-info">
      <div
        class="alert"
        type="info"
      >
        <div class="top-tips">
          <img src="@/assets/img/infoIcon.svg" /><span style="margin-left: 5px">{{ $t('orderManage.modifyTimeTip') }}</span>
        </div>
      </div>
    </div>
    <e-table
      class="table-content"
      :columns="columns"
      :data="tableData"
    >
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
    </e-table>
    <e-form
      ref="formRef"
      :model="ordersInfo"
      :rule="rules"
    >
      <e-formItem
        required
        prop="agreement"
        :label="$t('orderManage.setExpireTime')"
        style="margin-bottom: 0"
      >
        <e-date-picker
          type="datetime"
          :placeholder="$t('orderManage.dateTimeRangePlaceholder')"
          :options="options"
          v-model="dateValue"
          style="width: 250px"
        ></e-date-picker>
      </e-formItem>
    </e-form>
    <span class="bottom-tips">{{ $t('orderManage.modifyTimeBottomTip') }}</span>
    <template #footer>
      <e-button
        type="secondary"
        no-border
        @click="onCancel"
      >
        {{ $t('common.cancel') }}
      </e-button>
      <e-button
        type="primary"
        @click="onOk"
      >
        {{ $t('common.confirm') }}
      </e-button>
    </template>
  </e-modal>
</template>
<script setup>
import { ref, computed, watch } from 'vue'
import { updateOrderExpire } from '@/api/newOrder'
import dayjs from 'dayjs'
const dateValue = ref('')
import { useProxy } from '@/utils/vueApis'
const { t } = useI18n()
const proxy = useProxy()
const emit = defineEmits(['getListInfo'])
const onOk = () => {
  if (!dateValue.value) {
    proxy.$Message.error(t('orderManage.pleaseSelectExpireTime'))
    return
  }
  let data = {
    autoEndTime: dayjs(dateValue.value).format('YYYY-MM-DD HH:mm:ss'),
    instanceId: props.orderData.instanceId
  }
  updateOrderExpire(data).then((res) => {
    proxy.$Message.success(t('orderManage.modifyTimeSuccess'))
    emit('getListInfo')
  })
  visibleValue.value = false
  dateValue.value = ''
}
const rules = {
  agreement: [{ required: true, message: t('orderManage.setExpireTime'), trigger: 'change' }]
}
const ordersInfo = ref({
  agreement: false
})
const orderInfoAgreement = ref(true)
const options = computed(() => {
  if (!props.orderData?.expireTime) return {}

  const expireTime = new Date(props.orderData.expireTime)
  const oneYearLater = new Date(expireTime)
  oneYearLater.setFullYear(oneYearLater.getFullYear() + 1)

  return {
    disabledDate(date) {
      return date < expireTime || date > oneYearLater
    }
  }
})
const onCancel = () => {
  visibleValue.value = false
  dateValue.value = ''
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
  if (daysDifference <= 0) {
    return 'font-red'
  } else if (daysDifference <= 7) {
    return 'font-orange'
  } else {
    return ''
  }
}
const columns = [
  {
    title: t('orderManage.column.modelName'),
    key: 'chaGroupName'
  },
  {
    title: t('orderManage.column.originalExpireTime'),
    key: 'expireTime',
    slot: 'expireTime'
  }
]
const tableData = computed(() => {
  return [
    {
      chaGroupName: props.orderData.chaGroupName,
      expireTime: props.orderData.expireTime,
      resourceStatus: props.orderData.resourceStatus,
      ordered: props.orderData.ordered
    }
  ]
})

const props = defineProps({
  orderData: Object,
  // isModalVisible: false,
  title: String
})
const finalData = computed(() => {
  return props.orderData.map((item) => {
    return {
      chaGroupName: item.chaGroupName,
      expireTime: item.expireTime
    }
  })
})

const visibleValue = ref(false)
watch(
  () => visibleValue.value,
  () => {
    window.parent.postMessage({ isShowMask: visibleValue.value })
  }
)
defineExpose({ visibleValue })
</script>
<style lang="scss" scoped>
.font-gray {
  color: #9d9ea9;
}
.font-orange {
  color: #ff9900;
}
.font-red {
  color: #ff4d4f;
}
.top-tips {
  display: flex;
  align-items: center;
  padding: 10px;
  background-color: rgb(232, 240, 255);
  border: 1px solid rgb(197, 217, 255);
  border-radius: 8px;
}
.table-content {
  margin-top: 10px;
  margin-bottom: 30px;
}
:deep(.haloe-form-item-label) {
  font-weight: 600;
}
.bottom-tips {
  color: rgb(125, 126, 135);
  margin-left: 95px;
}
</style>
