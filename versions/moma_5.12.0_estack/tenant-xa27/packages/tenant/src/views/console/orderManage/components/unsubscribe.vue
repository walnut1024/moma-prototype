<template>
  <e-modal
    :model-value="visibleValue"
    :title="$t('orderManage.batchUnsubscribeTitle')"
    @on-cancel="onCancel"
    @on-ok="onOk"
    :ok-text="$t('orderManage.unsubscribe')"
    class-name="model-footer-no-border"
  >
    <div class="tokens-info">
      <div
        class="alert"
        type="info"
      >
        <div class="top-tips">
          <img src="@/assets/img/alertIcon.svg" /><span style="margin-left: 5px">{{ $t('orderManage.unsubscribeWarning') }}</span>
        </div>
      </div>
    </div>
    <e-table
      class="table-content"
      :columns="columns"
      :data="props.orderData"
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
  </e-modal>
</template>
<script setup>
import { ref, watch } from 'vue'
import { cancelOrder } from '@/api/newOrder'
import { useProxy } from '@/utils/vueApis'
const { t } = useI18n()
const proxy = useProxy()
const emit = defineEmits(['getListInfo'])
const onOk = () => {
  const instanceIds = props.orderData.map((order) => order.instanceId)
  const urlParams = new URLSearchParams(window.location.search)
  const params = Object.fromEntries(urlParams)
  let data = {
    poolId: params.poolId,
    instanceIds: instanceIds
  }
  cancelOrder(data)
    .then((res) => {
      proxy.$Message.success(t('orderManage.batchUnsubscribeSuccess'))
      emit('getListInfo')
    })
    .catch((err) => {
      proxy.$Message.error(t('orderManage.batchUnsubscribeFailed'))
    })
    .finally(() => {
      visibleValue.value = false
    })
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
const onCancel = () => {
  visibleValue.value = false
}
const columns = [
  {
    title: t('orderManage.column.modelName'),
    key: 'chaGroupName'
  },
  {
    title: t('orderManage.column.expireTime'),
    key: 'expireTime',
    slot: 'expireTime'
  }
]
const props = defineProps({
  orderData: Object,
  isModalVisible: Boolean,
  title: String,
  type: String
})
const visibleValue = ref(false)
watch(
  () => props.isModalVisible,
  (newValue) => {
    if (newValue) {
      visibleValue.value = props.isModalVisible
    }
  },
  {
    immediate: true,
    deep: true
  }
)
watch(
  () => visibleValue.value,
  () => {
    window.parent.postMessage({ isShowMask: visibleValue.value })
  }
)
defineExpose({ visibleValue })
</script>
<style lang="scss" scoped>
.top-tips {
  display: flex;
  align-items: flex-start; //center;
  padding: 10px;
  background-color: rgb(253, 245, 230);
  border: 1px solid rgb(233, 201, 143);
  border-radius: 8px;
}
.table-content {
  margin-top: 10px;
  margin-bottom: 30px;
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
