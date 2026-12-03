<template>
  <div class="model-info">
    <e-popconfirm
      width="349"
      trigger="hover"
      placement="right"
      :title="$t('explore.newExperienceCenter.modelInfoTitle')"
      class="custom-popconfirm"
      transfer
      :visible-arrow="false"
    >
      <template #content>
        <e-form
          :model="modelInfoList"
          label-position="left"
          :label-width="100"
        >
          <e-form-item :label="$t('explore.newExperienceCenter.modelInfoName')"> {{ modelInfoList.modelName }} </e-form-item>
          <e-form-item :label="$t('explore.newExperienceCenter.modelInfoProvider')"> {{ modelInfoList.provider }} </e-form-item>
          <e-form-item :label="$t('explore.newExperienceCenter.modelInfoType')"> {{ modelInfoList.modelType }} </e-form-item>
          <e-form-item :label="$t('explore.newExperienceCenter.modelInfoStatus')">
            <e-tag
              :color="statusInfo.color"
              style="text-align: center"
              >{{ statusInfo.text }}</e-tag
            ></e-form-item
          >
          <e-form-item :label="$t('explore.newExperienceCenter.modelInfoFreeQuota')">
            {{ modelInfoList.freeTokens }} / {{ totalFreeTokens }}</e-form-item
          >
        </e-form>
      </template>
      <e-button>去除popconfirm指示小箭头</e-button>
    </e-popconfirm>
  </div>
</template>
<script setup>
import { ref, computed } from 'vue'
import { useI18n } from 'vue-i18n'
const { t } = useI18n()
const totalFreeTokens = 25000000
const statusMap = computed(() => ({
  0: { text: t('explore.newExperienceCenter.modelInfoNotOrdered'), color: 'rgba(76, 74, 157, 0.7)' },
  1: { text: t('explore.newExperienceCenter.modelInfoOrdered'), color: 'rgb(11, 180, 50)' }
}))
const modelInfoList = ref({
  modelName: 'DeepSeek-R1',
  provider: 'DeepSeek',
  modelType: t('explore.newExperienceCenter.modelInfoPaid'),
  status: 0,
  freeTokens: '50000'
})
const statusInfo = computed(() => {
  return statusMap.value[modelInfoList.value.status] || { text: t('explore.newExperienceCenter.modelInfoUnknown'), color: 'rgb(156, 156, 156)' }
})
</script>
<style scoped lang="scss">
.custom-popconfirm {
  color: red;
}
</style>
