<template>
  <e-modal
    v-model="isEstackModalVisible"
    class-name="market-modal"
    width="900"
    :closable="false"
    :mask-closable="false"
  >
    <template #header>
      <div class="title">
        <img
          style="margin-right: 8px"
          src="@/assets/img/experience/market-info-icon.svg"
        />
        {{ $t('explore.newExperienceCenter.useInstruction') }}
      </div>
    </template>
    <div
      v-if="isVoice"
      class="info-container"
    >
      <div class="info-item">
        <span>1.</span>
        <span>
          {{ $t('explore.newExperienceCenter.freeExpService') }}
          <span v-if="!isNotExpPage"> {{ $t('explore.newExperienceCenter.freeExpDialogApi') }} </span>
          <br />
          <span class="label-title">{{ $t('explore.newExperienceCenter.modelFreeQuota') }}</span>
          <ul style="margin-left: 20px">
            <li>
              <span class="label-title">{{ $t('explore.newExperienceCenter.speechRecognitionModel') }}</span
              ><span class="color-text">{{ $t('explore.newExperienceCenter.speechRecognitionFree') }}</span
              >，{{ $t('explore.newExperienceCenter.validHalfYear') }}
            </li>
            <li>
              <span class="label-title">{{ $t('explore.newExperienceCenter.speechSynthesisModel') }}</span
              ><span class="color-text">{{ $t('explore.newExperienceCenter.speechSynthesisFree') }}</span
              >，{{ $t('explore.newExperienceCenter.validHalfYear') }}
            </li>
          </ul>
        </span>
      </div>
      <div class="info-item">
        <span>2.</span>
        <span>
          {{ $t('explore.newExperienceCenter.freeExpEndOrder') }}
          <span
            class="click-item"
            @click="onGoIcpOrder"
          >
            {{ $t('explore.newExperienceCenter.order') }}
            <e-icon
              type="skip"
              size="16"
            ></e-icon>
          </span>
          {{ $t('explore.newExperienceCenter.orderPresetService') }}
        </span>
      </div>
      <div class="info-item">
        <span>3.</span>
        <span
          >{{ $t('explore.newExperienceCenter.accessModelThen') }}
          <span
            class="click-item"
            @click="onGoCallStatistics"
          >
            {{ $t('explore.newExperienceCenter.modelObsPage') }}
            <e-icon
              type="skip"
              size="16"
            ></e-icon>
          </span>
          {{ $t('explore.newExperienceCenter.modelObsView') }}</span
        >
      </div>
      <div class="info-item">
        <span>4.</span>
        <span>{{ $t('explore.newExperienceCenter.orderedFreeFirst') }}</span>
      </div>
    </div>
    <div
      v-else
      class="info-container"
    >
      <div class="info-item">
        <span>1.</span>
        <span>
          {{ $t('explore.newExperienceCenter.freeExpService') }}
          <span v-if="!isNotExpPage">
            {{ $t('explore.newExperienceCenter.freeExpDialogApiFull') }}<br />
            <span
              class="info-text"
              style="display: flex"
            >
              <img src="@/assets/img/experience/tip-icon.svg" />
              {{ $t('explore.newExperienceCenter.apiCallPartial') }}
            </span>
          </span>
          <ul style="margin-left: 20px">
            <li>
              <span class="label-title"
                >{{ $t('explore.newExperienceCenter.modelFreeQuota') }}{{ $t('explore.newExperienceCenter.tokenModelFree') }}</span
              >
              <span class="info-text">{{ $t('explore.newExperienceCenter.tokenModelFreeDesc') }}</span
              >：<span class="color-text">{{ $t('explore.newExperienceCenter.freeTokens25M') }}</span
              >{{ $t('explore.newExperienceCenter.freeTokens25MDesc')
              }}<span class="info-text">{{ $t('explore.newExperienceCenter.northHohhot') }}</span
              >。{{ $t('explore.newExperienceCenter.valid30Days') }}
            </li>
            <li>
              <span class="label-title">{{ $t('explore.newExperienceCenter.speechRecognitionModel') }}</span>
              <span class="color-text">{{ $t('explore.newExperienceCenter.speechRecognitionFree') }}</span
              >，{{ $t('explore.newExperienceCenter.validHalfYear') }}
            </li>
            <li>
              <span class="label-title">{{ $t('explore.newExperienceCenter.speechSynthesisModel') }}</span>
              <span class="color-text">{{ $t('explore.newExperienceCenter.speechSynthesisFree') }}</span
              >，{{ $t('explore.newExperienceCenter.validHalfYear') }}
            </li>
          </ul>
        </span>
      </div>
      <div class="info-item">
        <span>2.</span>
        <span>
          {{ $t('explore.newExperienceCenter.continueUseOrder') }}
          <span
            class="click-item"
            @click="onGoIcpOrder"
          >
            {{ $t('explore.newExperienceCenter.order') }}
            <e-icon
              type="skip"
              size="16"
            ></e-icon>
          </span>
          {{ $t('explore.newExperienceCenter.orderPresetService') }}
        </span>
      </div>
      <div class="info-item">
        <span>4.</span>
        <span
          >{{ $t('explore.newExperienceCenter.accessModelThen') }}
          <span
            class="click-item"
            @click="onGoCallStatistics"
          >
            {{ $t('explore.newExperienceCenter.modelObsPage') }}
            <e-icon
              type="skip"
              size="16"
            ></e-icon>
          </span>
          {{ $t('explore.newExperienceCenter.modelObsView') }}
        </span>
      </div>
      <div class="info-item">
        <span>5.</span>
        <span>{{ $t('explore.newExperienceCenter.platformFreePaid') }}</span>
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
        class="market-btn"
        @click="onExprience"
        type="primary"
        :loading="loading"
        >{{ $t('explore.newExperienceCenter.startFreeExp') }}</e-button
      >
    </template>
    <UsageAIAgent
      @cancelApprovalInfo="cancelApprovalInfo"
      @updateApprovalInfo="updateApprovalInfo"
      :is-modal-visible="usageAIAgentVisible"
    />
  </e-modal>
</template>
<script setup>
import { originUrl, pageUrl } from '@moma/shared'
import { opLink } from '@/utils/opLink'
import { useAppConfig } from '@/utils/appConfig'
import { ref, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { initExperience, queryApiKey, initAudioExperience } from '@/api/experience'
import UsageAIAgent from './usageAIAgent.vue'
const router = useRouter()
const route = useRoute()
const config = useAppConfig()

const emit = defineEmits(['updateExperienceInfo'])

const props = defineProps({
  isNotExpPage: {
    type: Boolean,
    default: false
  },
  modelId: {
    type: String,
    default: ''
  },
  isVoice: {
    type: Boolean,
    default: false
  }
})
const usageAIAgentVisible = ref(false)
const loading = ref(false)
const isModalVisible = ref(false)
const isEstackModalVisible = ref(false)
const regularAlert = ref(false)
const newInfoAlert = ref(false)
const formCustom = ref({
  passwd: false
})
const ruleCustom = ref({
  passwd: [{ required: true, trigger: 'change' }]
})
const onTo = (address) => {
  window.open(`${opLink(address)}`, '_blank')
}
const verifyExprience = () => {
  if (newInfoAlert.value) {
    onExprience()
  } else {
    if (!formCustom.value.passwd) {
      // 跳出弹窗
      usageAIAgentVisible.value = true
      isModalVisible.value = false
    } else {
      onExprience()
    }
  }
}
const updateApprovalInfo = () => {
  formCustom.value.passwd = true
  isModalVisible.value = true
  usageAIAgentVisible.value = false
}
const cancelApprovalInfo = () => {
  usageAIAgentVisible.value = false
  isModalVisible.value = true
}
const onExprience = () => {
  loading.value = true
  // isVoice为true 只初始化语音，为false 初始化文本和语音
  if (props.isVoice) {
    // 仅初始化语音
    initAudioExperience()
      .then(async (audioRes) => {
        if (audioRes?.result) {
          emit('updateExperienceInfo')
          isModalVisible.value = false
        }
      })
      .finally(() => {
        loading.value = false
      })
  } else {
    initExperience() // 初始化文本
      .then(async (textRes) => {
        if (textRes?.result) {
          const audioRes = await initAudioExperience()
          if (audioRes?.result) {
            await queryApiKey()
            emit('updateExperienceInfo')
            isModalVisible.value = false
          }
        }
      })
      .finally(() => {
        loading.value = false
      })
  }
}

const onGoCallStatistics = () => {
  window.open(
    `${originUrl('/estack/web/icp/console/usageObservation/invokeOverview')}?poolId=${route.query.poolId}&projectInfo=&project_id=&from=maas`,
    '_blank'
  )
}

const onGoIcpOrder = () => {
  window.open(`${pageUrl(config.order?.icpUrls?.order)}?serviceType=presetModelService`, '_blank')
}

const onGoOrderManage = () => {
  window.open(`${pageUrl(config.order?.icpUrls?.orderManage)}?poolId=${route.query.poolId}`, '_blank')
}

watch(
  () => isModalVisible.value,
  () => {
    window.parent.postMessage({ isShowMask: isModalVisible.value })
  }
)

defineExpose({
  isModalVisible,
  newInfoAlert,
  regularAlert
})
</script>
<style lang="scss">
.market-modal {
  display: flex;
  align-items: flex-start;
  justify-content: center;
  .haloe-modal .haloe-modal-content {
    .haloe-modal-footer {
      padding-bottom: 20px;
      border: none;
    }
  }
  .haloe-modal-body {
    max-height: calc(100vh - 330px);
    overflow-y: auto;
    &::-webkit-scrollbar {
      width: 5px;
      height: 5px;
    }

    /* 设置滚动条轨道的样式 */
    &::-webkit-scrollbar-track {
      background: white;
      border-radius: 5px;
    }

    /* 设置滚动条的样式 */
    &::-webkit-scrollbar-thumb {
      background: rgb(176, 187, 211);
      border-radius: 2px;
    }
  }
  .title {
    display: flex;
    margin-left: 28px;
    line-height: 32px;
    color: rgb(15, 15, 16);
    font-size: 16px;
    font-weight: 500;
  }
}
</style>
<style scoped lang="scss">
:deep(.haloe-form-item-label) {
  font-weight: 700;
  font-size: 12px;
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
    display: flex;
  }
}
:deep(.haloe-form-item) {
  margin-bottom: 0;
}
.color-text {
  font-weight: 500;
  background: linear-gradient(to right, rgb(195, 78, 237), rgb(117, 78, 237), rgb(26, 106, 255));
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
.info-text {
  color: rgb(159, 159, 161);
}
.market-btn {
  background: linear-gradient(-60.26deg, rgb(167, 0, 255) 1.504%, rgb(0, 132, 255) 104.375%);
  border: none;
}
.label-title {
  font-weight: 500;
}
.click-item {
  display: inline-flex;
  align-items: baseline;
}
</style>
