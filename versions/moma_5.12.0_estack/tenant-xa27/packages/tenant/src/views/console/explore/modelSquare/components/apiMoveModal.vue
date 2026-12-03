<template>
  <e-modal
    :title="$t('explore.modelSquare.apiServiceUpdateTitle')"
    :width="640"
    class-name="api-move-modal"
    v-model="isModalVisible2"
    :closable="false"
    :mask-closable="false"
  >
    <template #footer>
      <e-button
        type="primary"
        @click="toggleKnown"
      >
        {{ $t('explore.modelSquare.gotIt') }}
      </e-button>
    </template>
    <div class="api-update-modal-content">
      <div class="api-update-modal-info">
        <e-icon
          type="info-circle-filled"
          color="#1a6aff"
          class="icon-style"
          :size="16"
        ></e-icon>
        <div>
          <p>{{ $t('explore.modelSquare.apiUpdateInfo1') }}</p>
          <p>{{ $t('explore.modelSquare.apiUpdateInfo2') }}</p>
          <p>{{ $t('explore.modelSquare.apiUpdateInfo3') }}</p>
        </div>
      </div>
      <div class="api-urls">
        <div class="url-item">
          <div class="url-title">{{ $t('explore.modelSquare.oldUrlExample') }}</div>
          <div class="url-content">{{ oldUrl }}</div>
        </div>
        <div class="url-item">
          <div class="url-title">{{ $t('explore.modelSquare.newUrlExample') }}</div>
          <div class="url-content">{{ newUrl }}</div>
        </div>
      </div>
    </div>
  </e-modal>
</template>
<script setup>
import { opLink } from '@/utils/opLink'
import { useAppConfig } from '@/utils/appConfig'
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'

const { t } = useI18n()
const config = useAppConfig()

const emit = defineEmits(['updateKnown'])

const goNewAPI = () => {
  window.open(`${opLink('deepseekUrl')}`, '_blank')
}
const loading = ref(false)
const isModalVisible = ref(false)
const isModalVisible2 = ref(false)

const oldUrl = 'https://zhenze-huhehaote.cmecloud.cn/inference-api/exp-api/inf-xxxxxx/v1/chat/completions'
const newUrl = 'https://zhenze-huhehaote.cmecloud.cn/v1/chat/completions'
const toggleKnown = () => {
  emit('updateKnown')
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
.api-move-modal {
  .haloe-modal .haloe-modal-content {
    .haloe-modal-footer {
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
.api-update-modal-content {
  padding-left: 15px;
  color: rgb(31, 31, 33);
  font-size: 14px;
}

.api-update-modal-info {
  width: 556px;
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin-left: 10px;
  margin-bottom: 16px;
  padding: 12px 14px;
  background-color: rgb(232, 240, 255);
  border: 1px solid rgb(117, 165, 255);
  border-radius: 8px;
  font-size: 12px;
  line-height: 18px;
  .icon-style {
    width: 20px;
    height: 20px;
    margin-top: 5px;
  }
}

.help-center-link {
  color: rgb(26, 106, 255);
  cursor: pointer;
}

.api-urls {
  width: 100%;
  display: flex;
  flex-direction: column;
}

.url-item {
  width: 100%;
  font-size: 14px;
  line-height: 22px;
  color: rgb(31, 31, 33);
  display: flex;

  .url-title {
    margin-left: 15px;
    width: 100px;
  }
  .url-content {
    white-space: normal;
    word-break: break-all;
    overflow-wrap: anywhere;
    width: 410px;
    height: 40px;
  }
}
.url-item:nth-child(1) {
  margin-bottom: 20px;
}
</style>
