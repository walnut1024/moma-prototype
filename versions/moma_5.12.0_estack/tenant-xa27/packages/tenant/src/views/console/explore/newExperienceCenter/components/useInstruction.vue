<template>
  <e-modal
    v-model="isEstackModalVisible"
    class-name="use-info-modal"
    :closable="false"
    :mask-closable="false"
  >
    <div class="info-container">
      <div class="title">
        <e-icon
          type="info-circle-filled"
          color="#1a6aff"
        >
        </e-icon>
        {{ $t('explore.newExperienceCenter.useInstruction') }}
      </div>
      <div class="info-item">
        <span>1.</span>
        <span>{{ $t('explore.newExperienceCenter.freeExp25MTokens') }}</span>
      </div>
      <div class="info-item">
        <span>2.</span>
        <span
          >{{ $t('explore.newExperienceCenter.freeExpPeriod') }}
          <span
            class="click-item"
            @click="onGoIcpOrder"
            >{{ $t('explore.newExperienceCenter.orderResourceDeploy') }}</span
          >
          {{ $t('explore.newExperienceCenter.resourceDeploy') }}</span
        >
      </div>
      <div class="info-item">
        <span>3.</span>
        <span
          >{{ $t('explore.newExperienceCenter.accessModelThen') }}
          <span
            class="click-item"
            @click="onGoCallStatistics"
            >{{ $t('explore.newExperienceCenter.modelObsPage') }}</span
          >
          {{ $t('explore.newExperienceCenter.modelObsViewStat') }}</span
        >
      </div>
    </div>
    <template #footer>
      <e-button
        type="secondary"
        no-border
        @click="isModalVisible = false"
        :disabled="loading"
        >{{ $t('explore.newExperienceCenter.notUseForNow') }}</e-button
      >
      <e-button
        @click="onExprience"
        type="primary"
        :loading="loading"
        >{{ $t('explore.newExperienceCenter.startFreeExp') }}</e-button
      >
    </template>
  </e-modal>
</template>
<script setup>
import { pageUrl } from '@moma/shared'
import { useAppConfig } from '@/utils/appConfig'
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { initExperience, queryApiKey } from '@/api/experience'

const router = useRouter()
const config = useAppConfig()

const emit = defineEmits(['updateExperienceInfo'])

const props = defineProps({
  modelId: {
    type: String,
    default: ''
  }
})

const loading = ref(false)
const isModalVisible = ref(false)
const isEstackModalVisible = ref(false)

const onExprience = () => {
  loading.value = true
  initExperience()
    .then(async (res) => {
      if (res?.result) {
        await queryApiKey()
        emit('updateExperienceInfo')
      }
    })
    .finally(() => {
      loading.value = false
    })
}

const onGoCallStatistics = () => {
  router.push({ name: 'statisticsCenter' })
}

const onGoIcpOrder = () => {
  window.open(`${pageUrl(config.order?.icpUrls?.order)}?serviceType=presetModelService`, '_blank')
}

defineExpose({
  isModalVisible
})
</script>
<style lang="scss">
.use-info-modal {
  .haloe-modal .haloe-modal-content {
    width: 560px !important;
    .haloe-modal-header {
      display: none;
    }
    .haloe-modal-footer {
      padding-bottom: 20px;
      border: none;
    }
  }
}
</style>
<style scoped lang="scss">
.info-container {
  padding: 20px 30px 0 30px;
  display: flex;
  flex-direction: column;
  gap: 20px;
  font-size: 14px;
  .title {
    color: #1f1f21;
    font-size: 16px;
    font-weight: 500;
  }
  .info-item {
    margin-left: 20px;
    display: flex;
  }
}
</style>
