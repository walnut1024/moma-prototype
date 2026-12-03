<template>
  <e-modal
    v-model="isModalVisible"
    class-name="use-info-modal"
    :closable="false"
    :mask-closable="false"
  >
    <div class="info-container">
      <div class="title">
        <e-icon
          type="info-circle-filled"
          color="#FF9933"
          size="20"
        >
        </e-icon>
        <!-- <div class="label">{{ modalTitle }}</div> -->
      </div>
      <div
        class="info-item"
        :style="{ width: props.reason === 1 ? '320px' : '340px' }"
      >
        {{ $t('explore.newExperienceCenter.paidModelPrefix') }}
        <span
          class="click-item"
          @click="onGoIcpOrder"
        >
          {{ $t('explore.newExperienceCenter.order') }}
        </span>
        {{ $t('explore.newExperienceCenter.paidModelSuffix') }}
      </div>
    </div>
    <template #footer>
      <e-button
        @click="onOk"
        type="primary"
        :loading="loading"
        >{{ $t('explore.newExperienceCenter.okNoMoreReminder') }}</e-button
      >
    </template>
  </e-modal>
</template>
<script setup>
import { pageUrl } from '@moma/shared'
import { useAppConfig } from '@/utils/appConfig'
import { ref, computed, watch } from 'vue'
import { useRouter } from 'vue-router'
import { initExperience } from '@/api/experience'
import { useI18n } from 'vue-i18n'

const router = useRouter()
const { t } = useI18n()
const config = useAppConfig()

const emit = defineEmits(['closeReminder'])

const props = defineProps({
  reason: Number
})

const loading = ref(false)
const isModalVisible = ref(false)

const modalTitle = computed(() => {
  if (props.reason === 1) {
    return t('explore.newExperienceCenter.freeExpExpired')
  } else if (props.reason === 2) {
    return t('explore.newExperienceCenter.freeExpReachedLimit')
  }

  return ''
})

const modalContent = computed(() => {
  if (props.reason === 1) {
    return t('explore.newExperienceCenter.freeExpAlreadyExpired')
  } else if (props.reason === 2) {
    return t('explore.newExperienceCenter.freeExpAlreadyReachedLimit')
  }

  return ''
})

const onOk = () => {
  emit('closeReminder')
}

const onGoIcpOrder = () => {
  window.open(`${pageUrl(config.order?.icpUrls?.order)}?serviceType=presetModelService`, '_blank')
}

watch(
  () => isModalVisible.value,
  () => {
    window.parent.postMessage({ isShowMask: isModalVisible.value })
  }
)

defineExpose({
  isModalVisible
})
</script>
<style lang="scss">
.use-info-modal {
  .haloe-modal .haloe-modal-content {
    width: 480px !important;
    .haloe-modal-header {
      display: none;
    }
    .haloe-modal-footer {
      padding-bottom: 20px;
      padding-right: 30px;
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
  gap: 12px;
  font-size: 14px;
  .title {
    display: flex;
    align-items: center;
    color: #1f1f21;
    font-size: 16px;
    font-weight: 500;
  }

  .label {
    margin-left: 14px;
    color: rgb(31, 31, 33);
    font-size: 14px;
    font-weight: 500;
    line-height: 24px;
    letter-spacing: 0px;
    text-align: left;
  }
  .info-item {
    margin-left: 34px;
    // display: flex;
    font-size: 14px;
    font-weight: 400;
    line-height: 22px;
    letter-spacing: 0px;
    text-align: left;
  }
}
</style>
