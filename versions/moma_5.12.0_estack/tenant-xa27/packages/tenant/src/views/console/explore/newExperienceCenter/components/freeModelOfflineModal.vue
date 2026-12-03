<template>
  <e-modal
    v-model="isModalVisible"
    width="600"
    :closable="false"
    :mask-closable="false"
  >
    <template #header>
      <div class="title">
        <img
          style="margin-right: 8px"
          src="@/assets/img/experience/title-red-tip.svg"
        />
        <span class="color-text">{{ $t('explore.newExperienceCenter.freeModelOfflineTitle') }}</span
        >{{ $t('explore.newExperienceCenter.freeModelOfflineActivityEnding') }}
      </div>
    </template>
    <div class="info-container">
      <div class="info-item">
        <div>{{ $t('explore.newExperienceCenter.freeModelOfflineGreeting') }}</div>
        <div>
          {{ $t('explore.newExperienceCenter.freeModelOfflineActivityDesc') }}
          <span class="color-text">{{ $t('explore.newExperienceCenter.freeModelOfflineActivityName') }}</span>
          {{ $t('explore.newExperienceCenter.freeModelOfflineActivityEndOn') }}
          <span class="red-color-text">{{ config.FREE_MODEL_OFFLINE_DATE }}</span>
          {{ $t('explore.newExperienceCenter.freeModelOfflineActivityEndSuffix') }}
        </div>
        <div>
          {{ $t('explore.newExperienceCenter.freeModelOfflineRemainingQuota') }}
          <span class="info-text">{{ $t('explore.newExperienceCenter.freeModelOfflineRemainingQuotaNote') }}</span>
          {{ $t('explore.newExperienceCenter.freeModelOfflineRemainingQuotaSuffix') }}
        </div>
        <div>
          {{ $t('explore.newExperienceCenter.freeModelOfflineDeploySuggestion') }}
          <span style="color: #0051ff; font-weight: 500">{{ $t('explore.newExperienceCenter.freeModelOfflineDeploySuggestionAction') }}</span>
          {{ $t('explore.newExperienceCenter.freeModelOfflineDeploySuggestionSuffix') }}
        </div>
      </div>
    </div>
    <template #footer>
      <e-checkbox v-model="isChecked">{{ $t('explore.newExperienceCenter.freeModelOfflineNoMoreReminder') }}</e-checkbox>
      <e-button
        type="secondary"
        no-border
        @click="onOk"
        >{{ $t('explore.newExperienceCenter.freeModelOfflineIKnow') }}</e-button
      >
    </template>
  </e-modal>
</template>
<script setup>
import { useAppConfig } from '@/utils/appConfig'
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'

const emit = defineEmits(['onSubmit'])
const config = useAppConfig()
const { t } = useI18n()

const isModalVisible = ref(false)
const isChecked = ref(false)

const onOk = () => {
  if (isChecked.value) {
    localStorage.setItem('freeModelOfflineReminded', 'true')
  }
  isModalVisible.value = false
  emit('onSubmit')
}

defineExpose({
  isModalVisible
})
</script>
<style scoped lang="scss">
.title {
  display: flex;
  line-height: 32px;
  color: rgb(15, 15, 16);
  font-size: 16px;
  font-weight: 500;
}
.info-container {
  padding: 10px 10px 0 10px;
  display: flex;
  flex-direction: column;
  font-size: 16px;
  line-height: 32px;
  color: rgb(31, 31, 33);
  .info-item {
    margin-left: 20px;
  }
}
.color-text {
  font-weight: 500;
  background: linear-gradient(to right, rgb(195, 78, 237), rgb(117, 78, 237), rgb(26, 106, 255));
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
.red-color-text {
  font-weight: 500;
  background: linear-gradient(to right, rgb(255, 0, 0), rgb(255, 122, 0));
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
.info-text {
  color: rgb(159, 159, 161);
}
</style>
