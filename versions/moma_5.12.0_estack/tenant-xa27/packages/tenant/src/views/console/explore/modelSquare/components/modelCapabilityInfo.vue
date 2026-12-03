<template>
  <div class="capability-card xa-surface">
    <div class="xa-card-title card-title">
      <div>
        <div class="border" />
        {{ $t('explore.modelSquare.modelCapability') }}
      </div>
    </div>
    <div class="card-container">
      <e-tooltip
        class="card-tooltip"
        :max-width="260"
        transfer
        placement="top"
        :disabled="
          modelInfo.subscribed || // 已订购 → 禁用
          !modelInfo.subscribeRequired || // 无需订购 → 禁用
          (modelInfo.domainType === 'TEXT' && tokenNum !== 0) || // TEXT模型：token未用尽 → 禁用
          (modelInfo.domainType === 'SPEECH' && modelInfo.subTypes[0] == 'AUDIO_GENERATION_TEXT' && remainVoiceChart !== 0) || // SPEECH-TTS：字符余量未用尽 → 禁用
          (modelInfo.domainType === 'SPEECH' && modelInfo.subTypes[0].startsWith('AUDIO_COMPREHENSION') && remainVoiceDuration !== 0) // SPEECH-ASR：时长余量未用尽 → 禁用
        "
      >
        <template #content>
          <div
            v-if="
              (modelInfo.domainType === 'SPEECH' && modelInfo.subTypes[0] == 'AUDIO_GENERATION_TEXT' && remainVoiceChart == 0) ||
              (modelInfo.domainType === 'SPEECH' && modelInfo.subTypes[0].startsWith('AUDIO_COMPREHENSION') && remainVoiceDuration == 0)
            "
          >
            {{ $t('explore.modelSquare.pleaseGoTo') }}
            <span
              class="click-item"
              @click="onClickOrder"
              >{{ $t('explore.modelSquare.orderManage') }}</span
            >
            {{ $t('explore.modelSquare.subscribe') }}
          </div>
          <div v-else>
            {{ $t('explore.modelSquare.paidModelPleaseGoTo') }}
            <span
              class="click-item"
              @click="onClickOrder"
              >{{ $t('explore.modelSquare.orderManage') }}</span
            >
            {{ $t('explore.modelSquare.subscribe') }}
          </div>
        </template>
        <div :class="['card-item', { enabled: modelInfo.expSupported, disabled: !modelInfo.expSupported }]">
          <div class="title">{{ $t('explore.modelSquare.onlineExperience') }}</div>
          <div
            class="operate"
            v-if="modelInfo.expSupported"
            @click="onGoExp(modelInfo)"
          >
            {{ $t('explore.modelSquare.goNow') }}
            <img
              src="@/assets/img/modelSquare/arrow-right.svg"
              width="12px"
            />
          </div>
        </div>
      </e-tooltip>
      <e-tooltip
        class="card-tooltip"
        :max-width="260"
        transfer
        placement="top"
        :disabled="
          modelInfo.subscribed || // 已订购 → 禁用
          !modelInfo.subscribeRequired || // 无需订购 → 禁用
          (modelInfo.domainType === 'TEXT' && tokenNum !== 0) || // TEXT模型：token未用尽 → 禁用
          (modelInfo.domainType === 'SPEECH' && modelInfo.subTypes[0] == 'AUDIO_GENERATION_TEXT' && remainVoiceChart !== 0) || // SPEECH-TTS：字符余量未用尽 → 禁用
          (modelInfo.domainType === 'SPEECH' && modelInfo.subTypes[0].startsWith('AUDIO_COMPREHENSION') && remainVoiceDuration !== 0) // SPEECH-ASR：时长余量未用尽 → 禁用
        "
      >
        <template #content>
          <div
            v-if="
              (modelInfo.domainType === 'SPEECH' && modelInfo.subTypes[0] == 'AUDIO_GENERATION_TEXT' && remainVoiceChart == 0) ||
              (modelInfo.domainType === 'SPEECH' && modelInfo.subTypes[0].startsWith('AUDIO_COMPREHENSION') && remainVoiceDuration == 0)
            "
          >
            {{ $t('explore.modelSquare.pleaseGoTo') }}
            <span
              class="click-item"
              @click="onClickOrder"
              >{{ $t('explore.modelSquare.orderManage') }}</span
            >
            {{ $t('explore.modelSquare.subscribe') }}
          </div>
          <div v-else>
            {{ $t('explore.modelSquare.paidModelPleaseGoTo') }}
            <span
              class="click-item"
              @click="onClickOrder"
              >{{ $t('explore.modelSquare.orderManage') }}</span
            >
            {{ $t('explore.modelSquare.subscribe') }}
          </div>
        </template>
        <div
          :class="[
            'card-item',
            {
              enabled: modelInfo.apiSupported && enableApiCall && (!modelInfo.subscribeRequired || modelInfo.subscribed),
              disabled: !(modelInfo.apiSupported && enableApiCall && (!modelInfo.subscribeRequired || modelInfo.subscribed))
            }
          ]"
        >
          <div class="title">{{ $t('explore.modelSquare.apiCall') }}</div>
          <div
            class="operate"
            v-if="modelInfo.apiSupported && enableApiCall && (!modelInfo.subscribeRequired || modelInfo.subscribed)"
            @click="onApiCall()"
          >
            {{ $t('explore.modelSquare.clickToCall') }}
          </div>
        </div>
      </e-tooltip>
      <div :class="['card-item', { enabled: modelInfo.tuneSupported, disabled: !modelInfo.tuneSupported }]">
        <div class="title">{{ $t('explore.modelSquare.modelTuning') }}</div>
        <div
          class="operate"
          v-if="modelInfo.tuneSupported"
        >
          <PoolPop
            :btn-text="$t('explore.modelSquare.modelTuning')"
            :support-pool="modelInfo.tunePoolIds"
            show-pool-text-btn
            @onChangePool="(poolObj) => onChangePool(poolObj, 'tune', modelInfo)"
          />
        </div>
      </div>
      <div :class="['card-item', { enabled: modelInfo.deploySupported, disabled: !modelInfo.deploySupported }]">
        <div class="title">{{ $t('explore.modelSquare.modelDeploy') }}</div>
        <div
          class="operate"
          v-if="modelInfo.deploySupported"
        >
          <PoolPop
            :btn-text="$t('explore.modelSquare.modelDeploy')"
            :support-pool="modelInfo.deployPoolIds"
            show-pool-text-btn
            @onChangePool="(poolObj) => onChangePool(poolObj, 'deploy', modelInfo)"
          />
        </div>
      </div>
      <e-tooltip
        :disabled="!modelInfo.functionCallSupported"
        :max-width="330"
        theme="light"
        placement="top-start"
        class="card-tooltip"
      >
        <template #content>
          {{ $t('explore.modelSquare.functionCallDesc') }}
          <span
            class="click-item"
            @click="onToHelp(opLink('FUNCTION_CALL_HELP'))"
          >
            {{ $t('explore.modelSquare.viewDocument') }}
            <e-icon
              type="skip"
              size="12"
              style="vertical-align: baseline"
            ></e-icon>
          </span>
        </template>
        <div :class="['card-item', { enabled: modelInfo.functionCallSupported, disabled: !modelInfo.functionCallSupported }]">
          <div class="title">Function Call</div>
          <img
            class="operate"
            src="@/assets/img/modelSquare/check-circle.svg"
          />
        </div>
      </e-tooltip>
      <!-- <e-tooltip
        :disabled="!modelInfo.structuredOutputSupported"
        :max-width="330"
        theme="light"
        placement="top-start"
        class="card-tooltip"
      >
        <template #content>
          当您需要模型像程序一样输出标准格式（这里主要指 JSON
          格式）而不是自然语言，方便工具进行标准化处理或展示时，可以使用格式化输出能力。启用该能力，需在请求时配置 response_format
          对象，来指定模型输出 JSON 格式，甚至通过定义 JSON 结构，进一步定义模型输出哪些字段信息。
          <span
            class="click-item"
            @click="onToHelp"
          >
            查看文档
            <e-icon
              type="skip"
              size="12"
              style="vertical-align: baseline"
            ></e-icon>
          </span>
        </template>
        <div :class="['card-item', { enabled: modelInfo.structuredOutputSupported, disabled: !modelInfo.structuredOutputSupported }]">
          <div class="title">结构化输出</div>
          <img
            class="operate"
            src="@/assets/img/modelSquare/check-circle.svg"
          />
        </div>
      </e-tooltip> -->
      <div :class="['card-item', { enabled: modelInfo.webSearchSupported, disabled: !modelInfo.webSearchSupported }]">
        <div class="title">{{ $t('explore.modelSquare.webSearch') }}</div>
        <div
          class="operate"
          v-if="modelInfo.webSearchSupported"
          @click="onGoExp(modelInfo, true)"
        >
          {{ $t('explore.modelSquare.goNow') }}
          <img
            src="@/assets/img/modelSquare/arrow-right.svg"
            width="12px"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { originUrl, pageUrl } from '@moma/shared'
import { opLink } from '@/utils/opLink'
import { useAppConfig } from '@/utils/appConfig'
import { onMounted, ref, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { getMaasGroup } from '@/api/modelSquare'
import PoolPop from './poolPop.vue'
import store from '@/store'
import { useRoute, useRouter } from 'vue-router'

const { t } = useI18n()
const config = useAppConfig()
const { userInfo } = store.userStore
const route = useRoute()
const router = useRouter()
const props = defineProps({
  modelInfo: Object,
  enableApiCall: Boolean,
  tokenNum: Number,
  hasInit: Boolean,
  isExpEnd: Boolean,
  hasVoiceInit: Boolean,
  remainVoiceChart: Number,
  remainVoiceDuration: Number,
  hasVoiceEnd: Boolean
})
const emit = defineEmits(['onChangePool', 'openForbiddenModal', 'openMarketModal', 'onApiCall'])
const currentProjectId = computed(() => {
  return route.query.projectId
})
const domainType = computed(() => {
  return props.modelInfo.domainType
})

const onChangePool = (poolObj, type, item) => {
  emit('onChangePool', poolObj, type, item)
}

const getDisabled = (model = props.modelInfo) => {
  let disabled = false
  // 免费模型未签约，提示签约
  if (!model.subscribeRequired && !props.hasInit && !userInfo?.isInnerUser) {
    disabled = true
    emit('openMarketModal', false)
  } else if (!model.subscribeRequired && props.hasInit && !userInfo?.isInnerUser && !props.hasVoiceInit && model.domainType == 'SPEECH') {
    // 语音没有签约，在点击语音卡片时，进行签约。true表示弹窗isVoice
    disabled = true
    emit('openMarketModal', true)
  } else if (model.subscribeRequired && !model.subscribed) {
    // 付费模型未签约、未订购，提示签约
    if (!props.hasInit && !userInfo?.isInnerUser) {
      disabled = true
      emit('openMarketModal', false)
    } else if (props.hasInit && !props.hasVoiceInit && !userInfo?.isInnerUser && model.domainType == 'SPEECH') {
      // 语音没有签约，在点击语音卡片时，进行签约。true表示弹窗isVoice
      disabled = true
      emit('openMarketModal', true)
    }
    // 付费模型已签约、已过期、未订购，提示订购
    else if ((props.hasInit || userInfo?.isInnerUser) && model.domainType !== 'SPEECH' && (props.isExpEnd || props.tokenNum === 0)) {
      disabled = true
      emit('openForbiddenModal')
    }
    // 语音免费用量不足或者到期且未订购
    else if (
      props.hasVoiceInit &&
      model.domainType == 'SPEECH' &&
      (props.hasVoiceEnd || props.remainVoiceChart === 0 || props.remainVoiceDuration == 0)
    ) {
      disabled = true
    }
  }
  return disabled
}

const onGoExp = (item, enableSearch = false) => {
  if (getDisabled()) {
    return
  }
  // 优先选择已付费资源池模型实例
  const inferenceId =
    item.inferenceIds.find((inference) => inference.creditSubscribed || inference.planSubscribed)?.inferenceId || item.inferenceIds[0]?.inferenceId
  const inferenceName = item.modelName
  const defaultProjectId = currentProjectId.value
  const poolId = route.query.poolId
  let url = `${originUrl(config.textExperience)}console/experienceCenter?inferenceId=${inferenceId}&inferenceName=${inferenceName}&enableSearch=${enableSearch}&projectId=${defaultProjectId}&poolId=${poolId}`
  if (item.domainType == 'SPEECH') {
    if (item.subTypes.length > 0 && item.subTypes.includes('AUDIO_GENERATION_TEXT')) {
      url = `${originUrl(config.textExperience)}console/speechModel?type=agt&inferenceId=${inferenceId}&inferenceName=${inferenceName}&projectId=${defaultProjectId}&poolId=${poolId}&from=maas`
    } else if (item.subTypes.length > 0 && item.subTypes.includes('AUDIO_COMPREHENSION_REALTIME')) {
      url = `${originUrl(config.textExperience)}console/speechModel?type=realtime&inferenceId=${inferenceId}&inferenceName=${inferenceName}&projectId=${defaultProjectId}&poolId=${poolId}&from=maas`
    } else if (item.subTypes.length > 0 && item.subTypes.includes('AUDIO_COMPREHENSION_UPLOAD')) {
      url = `${originUrl(config.textExperience)}console/speechModel?type=upload&inferenceId=${inferenceId}&inferenceName=${inferenceName}&projectId=${defaultProjectId}&poolId=${poolId}&from=maas`
    } else {
      url = `${originUrl(config.textExperience)}console/speechModel?inferenceId=${inferenceId}&inferenceName=${inferenceName}&projectId=${defaultProjectId}&poolId=${poolId}&from=maas`
    }
  } else if (item.domainType == 'VISION') {
    if (item.subTypes.length > 0 && item.subTypes.includes('IMAGE_COMPREHENSION')) {
      url = `${originUrl(config.textExperience)}console/visualModel?type=iu&inferenceId=${inferenceId}&inferenceName=${inferenceName}&projectId=${defaultProjectId}&poolId=${poolId}&from=maas`
    } else if (item.subTypes.length > 0 && item.subTypes.includes('VIDEO_GENERATION_IMAGE')) {
      url = `${originUrl(config.textExperience)}console/visualModel?type=i2v&inferenceId=${inferenceId}&inferenceName=${inferenceName}&projectId=${defaultProjectId}&poolId=${poolId}&from=maas`
    } else if (item.subTypes.length > 0 && item.subTypes.includes('VIDEO_GENERATION_TEXT')) {
      url = `${originUrl(config.textExperience)}console/visualModel?type=t2v&inferenceId=${inferenceId}&inferenceName=${inferenceName}&projectId=${defaultProjectId}&poolId=${poolId}&from=maas`
    } else if (item.subTypes.length > 0 && item.subTypes.includes('IMAGE_GENERATION_TEXT')) {
      url = `${originUrl(config.textExperience)}console/visualModel?type=t2i&inferenceId=${inferenceId}&inferenceName=${inferenceName}&projectId=${defaultProjectId}&poolId=${poolId}&from=maas`
    } else {
      url = `${originUrl(config.textExperience)}console/visualModel?type=iu&inferenceId=${inferenceId}&inferenceName=${inferenceName}&projectId=${defaultProjectId}&poolId=${poolId}&from=maas`
    }
  }
  window.open(url, '_blank')
}

const onToHelp = (url) => {
  window.open(`${originUrl(url)}`, '_blank')
}

const onApiCall = () => {
  if (!getDisabled()) {
    emit('onApiCall', props.modelInfo)
  }
}

const onClickOrder = () => {
  window.open(`${pageUrl(config.order?.icpUrls?.orderManage)}?poolId=${route.query.poolId}`, '_blank')
}

onMounted(() => {})
</script>

<style scoped lang="scss">
.capability-card {
  border-radius: 16px;
  padding: 20px;
  margin-bottom: 20px;
  background: #fff;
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
  .card-container {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 20px;
    .card-item {
      height: 52px;
      display: flex;
      justify-content: space-between;
      padding: 16px 24px;
      border-radius: 8px;
      box-shadow: 0px 1px 6px 0px rgba(155, 168, 200, 0.4);
      background-size: cover;
      background-position: center;
      background-repeat: no-repeat;
      font-size: 14px;
      .title {
        font-weight: 500;
      }
      &.enabled {
        background-image: url('@/assets/img/modelSquare/cap-bg.svg');
        .title {
          color: #1f1f21;
        }
        &::after {
          content: '';
          background-image: url('@/assets/img/modelSquare/check-circle.svg');
          background-size: contain;
          background-repeat: no-repeat;
          width: 20px;
          height: 20px;
        }
        .operate {
          display: none;
          font-size: 12px;
          font-weight: 500;
          color: #008dff;
          cursor: pointer;
        }
        &:hover {
          outline: 1px solid #1a6aff;
          outline-offset: -1px;
          .operate {
            display: block;
          }
          &::after {
            display: none;
          }
        }
      }
      &.disabled {
        background-image: url('@/assets/img/modelSquare/cap-bg-grey.svg');
        .title {
          color: #5e5e65;
        }
        .operate {
          display: none;
        }
        &::after {
          content: '—';
          display: flex;
          align-items: center;
        }
        &:hover {
          outline: 1px solid #1a6aff;
          outline-offset: -1px;
        }
      }
    }
    .card-tooltip {
      :deep(.haloe-tooltip-rel) {
        width: 100%;
      }
    }
  }
}
</style>
