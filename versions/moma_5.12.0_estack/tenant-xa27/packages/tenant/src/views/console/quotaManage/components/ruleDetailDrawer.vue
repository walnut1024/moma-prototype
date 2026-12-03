<template>
  <e-drawer
    v-model="ruleDetailDrawer"
    width="620"
    :title="$t('orderManage.common.ruleDetail')"
    @on-close="onCloseDrawer"
    :mask-closable="false"
  >
    <div class="card-title">
      <div>
        <div class="border" />
        {{ $t('quotaManage.basicInfo') }}
      </div>
    </div>
    <div class="detail-item">
      <div class="label">{{ $t('quotaManage.ruleType') }}</div>
      <div class="value">{{ $t('quotaManage.personalRule') }}</div>
    </div>
    <div class="detail-item">
      <div class="label">{{ $t('quotaManage.limitObject') }}</div>
      <div class="value">{{ $t('apiKeyManage.apiKey') }}</div>
    </div>
    <div class="detail-item">
      <div class="label">{{ $t('quotaManage.apiKeyName') }}</div>
      <div class="value">{{ ruleDetail.apiKeyName }}</div>
    </div>
    <div class="detail-item">
      <div class="label">{{ $t('quotaManage.limitCondition') }}</div>
      <div class="value">
        {{ $t('quotaManage.every') }}{{ getRangeTypeLabel(ruleDetail.rangeType) }}{{ $t('quotaManage.maxCallVolume') }}{{ ruleDetail.tokens
        }}{{ $t('quotaManage.tokens') }}
      </div>
    </div>
    <!-- 使用量提醒暂时屏蔽
    <div class="detail-item">
      <div class="label">{{ $t('quotaManage.usageAlert') }}</div>
      <div class="value">
        {{
          ruleDetail.alertEnabled ? $t('quotaManage.alertEnabled', { percent: ruleDetail.alertThresholdPercent }) : $t('quotaManage.alertDisabled')
        }}
      </div>
    </div>
    -->
  </e-drawer>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'

const { t } = useI18n()
const router = useRouter()
const props = defineProps({
  ruleDetail: {
    type: Object,
    default: () => ({})
  }
})
const getRangeTypeLabel = (type) => {
  const map = {
    Minute: t('quotaManage.minute'),
    Day: t('quotaManage.day'),
    Month: t('quotaManage.month')
  }
  return map[type] || type
}
const ruleDetailDrawer = ref(false)
const modalLoading = ref(false)

const onCloseDrawer = () => {
  ruleDetailDrawer.value = false
  window.parent.postMessage({ isShowMask: false })
}

defineExpose({ ruleDetailDrawer })
</script>

<style scoped lang="scss">
.card-title {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
  color: #1f1f21;
  font-size: 16px;
  font-weight: 500;
  > div {
    display: flex;
    align-items: center;
  }
  .border {
    height: 18px;
    width: 4px;
    background: rgb(26, 106, 255);
    margin-right: 10px;
  }
}
.detail-item {
  display: flex;
  gap: 20px;
  margin-top: 16px;
  line-height: 22px;
  font-size: 14px;
  .label {
    color: #7d7e87;
  }
  .value {
    color: #1f1f21;
  }
}
</style>
