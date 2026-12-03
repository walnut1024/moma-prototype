<template>
  <e-modal
    :model-value="visibleValue"
    :title="modalTitle"
    @on-cancel="onCancel"
    @on-ok="onOk"
    :ok-text="okText"
    class-name="model-footer-no-border"
    width="800px"
  >
    <div>
      <div
        class="alert"
        type="info"
      >
        <e-alert type="info"
          ><template #desc>
            <p>{{ $t('orderManage.autoRenew.alertLine1') }}</p>
            <p>
              {{ $t('orderManage.autoRenew.alertLine2')
              }}<span
                class="tokens-info"
                @click="goToHelp"
                >{{ $t('orderManage.autoRenew.viewRenewHelp') }}</span
              >
            </p>
          </template></e-alert
        >
      </div>
    </div>
    <span class="bottom-tips">{{ $t('orderManage.autoRenew.selectedResource') }} </span>
    <e-table
      class="table-content"
      :columns="columns"
      :data="tableData"
    >
      <template #expireTime="{ row }">
        <div v-if="row.expireTime">
          <span>{{ row.expireTime }}</span>
        </div>
      </template>
    </e-table>
    <div
      class="form-item"
      v-if="isRenew"
    >
      <span class="form-title">{{ $t('orderManage.common.autoRenew') }}</span>
      <e-switch
        v-model="openRenew"
        size="large"
      >
        <template #open>
          <span>{{ $t('orderManage.common.turnOn') }}</span>
        </template>
        <template #close>
          <span>{{ $t('orderManage.common.turnOff') }}</span>
        </template>
      </e-switch>
    </div>
    <!-- <div
      class="form-item"
      v-if="openRenew"
    >
      <span class="form-title">{{ $t('orderManage.autoRenew.renewCycle') }}</span>
      <e-tooltip
        placement="top"
        content="1-12"
      >
        <e-input-number
          v-model="dateValue"
          :max="12"
          :min="1"
          size="middle"
          style="width: 120px"
          :allow-empty="false"
        >
        </e-input-number>
        {{ $t('orderManage.common.monthUnit') }}
      </e-tooltip>
    </div> -->
  </e-modal>
</template>
<script setup>
import { opLink } from '@/utils/opLink'
import { useAppConfig } from '@/utils/appConfig'
import { ref, computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { updateAutoRenew } from '@/api/newOrder'
import dayjs from 'dayjs'
import { useProxy } from '@/utils/vueApis'
import { max } from 'lodash-es'
const { t } = useI18n()
const config = useAppConfig()
const dateValue = ref(1)
const openRenew = ref(true)
const proxy = useProxy()
const emit = defineEmits(['getListInfo'])
const goToHelp = () => {
  window.open(`${opLink('CODING_PLAN_REORDER_HELP')}`, '_blank')
}
const onOk = () => {
  if (dateValue.value > 12 || dateValue.value < 1) {
    proxy.$Message.error(t('orderManage.autoRenew.renewCycleRule'))
    return
  }
  if (isRenew.value == false) {
    //未开始自动续订实例，默认开启自动续订
    openRenew.value = true
  }
  let data = {
    autoRenewList: [
      {
        // 续订周期，单位月,当前为1个月
        renewDuration: 1,
        instanceId: props.orderData.instanceId,
        autoRenew: openRenew.value
      }
    ]
  }
  updateAutoRenew(data).then((res) => {
    if (res.result) {
      if (openRenew.value) {
        proxy.$Message.success(t('orderManage.autoRenew.autoRenewOpened'))
      } else {
        proxy.$Message.success(t('orderManage.autoRenew.autoRenewClosed'))
      }
    }
    emit('getListInfo')
  })
  visibleValue.value = false
  dateValue.value = 1
}
const modalTitle = computed(() => {
  return isRenew.value ? t('orderManage.common.modifyAutoRenew') : t('orderManage.common.enableAutoRenew')
})
const okText = computed(() => {
  return isRenew.value ? t('common.confirm') : t('orderManage.common.enableAutoRenew')
})
const onCancel = () => {
  visibleValue.value = false
  dateValue.value = 1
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
const feetypeMap = computed(() => ({
  BILL: t('orderManage.common.payByUsage'),
  MONTH: t('orderManage.common.monthlyBilling'),
  ONCE: t('orderManage.common.oneTimeBilling')
}))
const columns = computed(() => [
  {
    title: t('orderManage.autoRenew.specName'),
    key: 'chaGroupName',
    width: 150,
    tooltip: true
  },
  {
    title: t('orderManage.autoRenew.resourceId'),
    key: 'instanceId',
    width: 250,
    tooltip: true
  },
  {
    title: t('orderManage.common.feeType'),
    key: 'type',
    width: 150
  },
  {
    title: t('orderManage.autoRenew.expireTime'),
    key: 'expireTime',
    slot: 'expireTime'
  }
])
const props = defineProps({
  orderData: Object
})
const tableData = ref([])
const initTableData = () => {
  tableData.value = [
    {
      chaGroupName: props.orderData.chaGroupName || '',
      expireTime: props.orderData.expireTime || '',
      instanceId: props.orderData.instanceId || '',
      type: feetypeMap.value[props.orderData.feeType] || ''
    }
  ]
}
watch(
  () => props.orderData,
  (newVal) => {
    if (newVal) {
      initTableData()
    }
  },
  {
    deep: true,
    immediate: true
  }
)

const visibleValue = ref(false)
const isRenew = ref(false)

watch(
  () => visibleValue.value,
  (newVal) => {
    window.parent.postMessage({ isShowMask: visibleValue.value })
    if (newVal) {
      openRenew.value = isRenew.value
    }
  }
)
defineExpose({ visibleValue, isRenew })
</script>
<style lang="scss" scoped>
.form-item {
  display: flex;
  align-items: center;
  margin-bottom: 20px;
}
.form-title {
  color: rgba(31, 31, 33, 1);
  font-weight: 500;
  font-size: 14px;
  width: 160px;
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
.top-tips {
  display: flex;
  align-items: center;
  padding: 10px;
  margin-bottom: 10px;
  background-color: rgb(232, 240, 255);
  border: 1px solid rgb(197, 217, 255);
  border-radius: 8px;
}
.table-content {
  margin-top: 10px;
  margin-bottom: 20px;
}
:deep(.haloe-form-item-label) {
  font-weight: 600;
}
.bottom-tips {
  color: rgb(125, 126, 135);
}
.tokens-info {
  color: #1a6aff;
  cursor: pointer;
}
</style>
