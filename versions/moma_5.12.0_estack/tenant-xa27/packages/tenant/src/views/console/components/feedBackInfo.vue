<template>
  <e-modal
    :model-value="isEstackModalVisible"
    :footer-hide="!modelSet"
    :closable="false"
    :mask-closable="false"
  >
    <div class="mess-detail">
      <img src="@/assets/img/experience/experienceAlertUser.svg" />
      <span style="margin-left: 5px; font-size: 16px">{{ $t('consoleComponents.feedback.title') }}</span>
    </div>
    <p class="text-detail">
      {{ $t('consoleComponents.feedback.freeQuotaTip') }}
    </p>
    <div class="footer">
      <e-button
        style="margin-right: 12px"
        no-border
        @click="onCancel"
      >
        {{ $t('consoleComponents.feedback.notNow') }}
      </e-button>
      <e-button
        @click="getAccountStatus"
        type="primary"
        >{{ $t('consoleComponents.feedback.mainAccountClaimed') }}</e-button
      >
    </div>
  </e-modal>
</template>

<script setup>
import { ref, watch } from 'vue'
import { queryExperienceStatus } from '@/api/experience'
import { useProxy } from '@/utils/vueApis'
const modelSet = ref(false)
const isModalVisible = ref(false)
const isEstackModalVisible = ref(false)
const proxy = useProxy()
const { t } = useI18n()
const getAccountStatus = () => {
  queryExperienceStatus().then((res) => {
    if (res?.result?.init) {
      isModalVisible.value = false
    } else {
      proxy.$Message.error(t('consoleComponents.feedback.notClaimed'))
    }
  })
}
watch(
  () => isModalVisible.value,
  () => {
    window.parent.postMessage({ isShowMask: isModalVisible.value })
  }
)
const onCancel = () => {
  isModalVisible.value = false
}
defineExpose({
  isModalVisible
})
</script>

<style scoped>
.text-detail {
  margin-top: 10px;
  margin-left: 20px;
  font-size: 14px;
}
.mess-detail {
  display: flex;
  align-items: center;
}
.footer {
  display: flex;
  margin-top: 20px;
  justify-content: flex-end; /* 按钮靠右对齐 */
}
</style>
