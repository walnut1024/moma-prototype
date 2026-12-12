<template>
  <div class="apiCall-wrapper apiCall-inline">
    <e-alert class="project-key-guide" type="info">{{ projectKeyGuide }}</e-alert>
    <div class="apiCall-table">
      <button type="button" class="apiCall-table-header"
        :aria-expanded="exampleExpanded" @click="exampleExpanded = !exampleExpanded">
        {{ $t('smartRoute.apiCallDrawer.callModelService') }}
        <e-icon :type="exampleExpanded ? 'chevron-up' : 'chevron-down'" size="16" class="toggle-arrow" />
      </button>
      <div class="apiCall-table-body" v-show="exampleExpanded">
        <div class="model-info">
          <!-- <span>模型</span>
          <div class="model-name">{{ currentinferenceName }}</div> -->
          <div
            class="model-desc"
            v-if="canPlaceOrder && sessionObj.selfOperated && (isInit || isSigned) && subscribeRequired && !subscribed && (!isExpEnd || tokenNumValue !== 0)"
          >
            {{ $t('explore.newExperienceCenter.paidModelOrder') }}
            <span
              @click="goSubscribeLink"
              style="cursor: pointer; color: rgb(26, 106, 255); font-size: 12px"
              >{{ $t('explore.newExperienceCenter.order') }}
              <e-icon
                type="skip"
                style="vertical-align: baseline"
              >
              </e-icon
            ></span>
          </div>
          <div
            class="model-desc"
            v-if="canPlaceOrder && !sessionObj.selfOperated && !(isInit || isSigned) && subscribeRequired && !subscribed && userInfo?.isInnerUser"
          >
            <span
              >{{ $t('explore.newExperienceCenter.youCanOrderPayUse') }}
              <span
                @click="goSubscribeLink"
                style="cursor: pointer; color: rgb(26, 106, 255); font-size: 12px"
                >{{ $t('explore.newExperienceCenter.order') }}
                <e-icon
                  type="skip"
                  style="vertical-align: baseline"
                >
                </e-icon
              ></span>
              {{ $t('explore.newExperienceCenter.afterOrderPayUse') }}</span
            >
          </div>
        </div>
        <div class="model-provider">
          <!-- <span>模型服务商</span> -->
          <button
            v-for="item in sessionObj.providerList"
            :key="providerKey(item)"
            type="button"
            :class="['model-provider-name', { 'is-selected': selectedProviderKey === providerKey(item) }]"
            :aria-pressed="selectedProviderKey === providerKey(item)"
            @click="selectedProviderKey = providerKey(item)"
          >
            {{ providerLabel(item) }}
          </button>
        </div>
        <div class="header-bar">
          <div
            class="api-style"
            @click.stop="clickDownloadVolcano"
            v-show="currentinferenceName && currentinferenceName.includes('AICC')"
          >
            {{ $t('explore.newExperienceCenter.apiCallDrawerDownloadRAS') }}
            <e-icon
              type="skip"
              size="14"
            ></e-icon>
          </div>
          <div
            class="api-style"
            @click.stop="clickDownloadSDK"
            v-show="currentinferenceName && currentinferenceName.includes('AICC')"
          >
            {{ $t('explore.newExperienceCenter.apiCallDrawerDownloadSDK') }}
            <e-icon
              type="skip"
              size="14"
            ></e-icon>
          </div>
        </div>
        <p v-if="useSharedExample && !labelList.length" class="shared-example-tip" role="status">{{ $t(exampleTipKey) }}</p>
        <div
          class="code-tabs-wrapper"
          v-if="labelList.length > 0 || legacyLabels.length > 0"
        >
          <e-tabs
            v-if="labelList.length > 0"
            v-model="currentType"
            class="code-tabs"
          >
            <e-tab-pane
              v-for="(type, index) in labelList"
              :key="index"
              :name="type"
              :label="type"
            >
              <Codemirror
                :key="useSharedExample ? currentCode : `${currentType}-${selectedProvider}-${streamMode}`"
                :model-value="currentCode"
                :style="{ marginTop: '12px', fontSize: '14px' }"
                :autofocus="true"
                :indent-with-tab="true"
                :tab-size="2"
                :scrollbar-style="null"
                :disabled="true"
                class="code-mirror"
              />
            </e-tab-pane>
          </e-tabs>
          <button
            v-if="labelList.length > 0"
            type="button"
            class="copy-icon-style"
            :aria-label="$t('explore.newExperienceCenter.copyExampleCode')"
            :title="$t('explore.newExperienceCenter.copyExampleCode')"
            :disabled="useSharedExample && !currentCode"
            @click.stop="handleCopyCode"
            @mouseenter="handleMouseOver"
            @mouseleave="handleMouseOut"
          >
            <img :src="copyValue" alt="" width="20" height="20" />
          </button>
          <div v-if="!linkedCardId && legacyLabels.length > 0" class="stream-toggle">
            <span
              :class="['stream-btn', { active: streamMode === 'streaming' }]"
              @click="streamMode = 'streaming'"
              >Streaming</span
            >
            <span
              :class="['stream-btn', { active: streamMode === 'non-streaming' }]"
              @click="streamMode = 'non-streaming'"
              >Non-Streaming</span
            >
          </div>
        </div>
        <div
          v-show="currentinferenceName && !currentinferenceName.includes('AICC')"
          class="header-bar"
        >
          <!-- <img src="@/assets/img/experience/header-bar.svg" /> -->
          <!-- <span>{{ $t('explore.newExperienceCenter.callDataView') }}</span> -->
          <div class="token-style">
            {{ $t('explore.newExperienceCenter.accessModelThen') }}
            <span
              style="cursor: pointer; color: rgb(26, 106, 255)"
              @click.stop="onModelToken"
              >{{ $t('explore.newExperienceCenter.modelObsPage') }}</span
            >
            {{ $t('explore.newExperienceCenter.modelCallDetail') }}
          </div>
        </div>
        <div
          v-if="!useSharedExample && sessionObj.requestUrl && currentinferenceName && !currentinferenceName.includes('AICC') && sessionObj.selfOperated"
          class="api-url-wrapper"
        >
          <span class="api-url-label">{{ $t('explore.newExperienceCenter.apiCallDrawerRequestUrl') }}</span>
          <span class="api-url-value">
            {{ sessionObj.requestUrl }}
            <img
              style="height: 16px; width: 16px; margin-bottom: -2px"
              :src="apiUrlCopyIcon"
              @mouseover="handleApiUrlMouseOver"
              @mouseout="handleApiUrlMouseOut"
              @click.stop="handleCopyApiUrl"
            />
          </span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { canPlaceOrder } from '@workspace/workspaceNavigation'
import { useI18n } from 'vue-i18n'
import { getAiccSDKUrl } from '@/api/modelSquare'
import store from '@/store'
import { useRoute } from 'vue-router'
import { useProxy } from '@/utils/vueApis'
import { Codemirror } from 'vue-codemirror'
import copyIcon from '@/assets/img/experience/newCopy.svg'
import copyIconHover from '@/assets/img/experience/newCopyHover.svg'
import useClipboard from 'vue-clipboard3'
import { modelToOrder } from '@/views/console/explore/modelSquare/components/goToOrder.js'
import { useChatExample } from '@preview/use-chat-example.js'
const { toClipboard } = useClipboard()
const { config } = store.configStore
const { userInfo } = store.userStore
const route = useRoute()
const proxy = useProxy()
const { t, locale } = useI18n()
const projectKeyGuideCopy = {
  'zh-CN': '请在项目空间管理 API Key，调用时使用所选项目的密钥。',
  'zh-HK': '請在項目空間管理 API Key，呼叫時使用所選項目的密鑰。',
  'en-US': 'Manage API keys in project spaces. Use a key from the project that will make the call.'
}
const projectKeyGuide = computed(() => projectKeyGuideCopy[locale.value] || projectKeyGuideCopy['zh-CN'])
const exampleExpanded = ref(true)
const streamMode = ref('streaming')
const props = defineProps({
  isInit: {
    type: Boolean,
    default: false
  },
  isSigned: {
    type: Boolean,
    default: false
  },
  tokenNum: {
    type: Number
  },
  expEnd: {
    type: Boolean,
    default: false
  },
  sessionObj: {
    type: Object,
    default: () => ({})
  }
})
const tokenNumValue = computed(() => {
  return props.tokenNum
})
const linkedCardId = computed(() => props.sessionObj.callExampleCardId)
const selectedProviderKey = ref('')
const providerKey = item => item.serviceId || item.providerName
const serviceFor = item => item?.serviceId && props.sessionObj.inferenceIds?.find(service => service.id === item.serviceId)
const supportsSharedExample = service => service?.apiEnable === true && (Boolean(linkedCardId.value) || service.publicChatCompletions === true)
const providerLabel = item => {
  const service = serviceFor(item)
  const duplicate = props.sessionObj.providerList.some(other => other !== item && other.displayName === item.displayName)
  if (item.displayName && duplicate && service?.inferenceId) return `${item.displayName} · ${service.inferenceId}`
  return item.displayName || service?.inferenceId || item.providerName
}
const selectedProviderRow = computed(() => props.sessionObj.providerList?.find(item => providerKey(item) === selectedProviderKey.value))
const selectedProvider = computed(() => selectedProviderRow.value?.providerName || '')
const exampleService = computed(() => {
  const service = serviceFor(selectedProviderRow.value)
  return supportsSharedExample(service) ? service : null
})
const useSharedExample = computed(() => Boolean(exampleService.value) && (Boolean(linkedCardId.value) || streamMode.value === 'non-streaming'))
watch(
  () => props.sessionObj?.providerList,
  (list) => {
    const preferred = list?.find(item => supportsSharedExample(serviceFor(item)))
    const first = preferred || list?.[0]
    selectedProviderKey.value = first ? providerKey(first) : ''
  },
  { immediate: true }
)
watch(exampleService, (service, previous) => {
  if (Boolean(service) !== Boolean(previous)) streamMode.value = service ? 'non-streaming' : 'streaming'
}, { immediate: true })
const isExpEnd = computed(() => {
  return props.expEnd
})
const quotaText = computed(() => {
  let text = t('explore.newExperienceCenter.apiCallDrawerFreeTokens25M')
  if (props.sessionObj?.domainType === 'SPEECH' && props.sessionObj?.subTypes[0].startsWith('AUDIO_COMPREHENSION')) {
    text = t('explore.newExperienceCenter.apiCallDrawerFreeHours20')
  }
  if (props.sessionObj?.domainType === 'SPEECH' && props.sessionObj?.subTypes[0] === 'AUDIO_GENERATION_TEXT') {
    text = t('explore.newExperienceCenter.apiCallDrawerFreeChars20K')
  }
  return text
})
const emit = defineEmits(['goPageAgent', 'goModelToken', 'updateExpstatus'])
const isAgentSupported = computed(() => {
  return props.sessionObj?.agentSupported
})
const currentinferenceId = computed(() => {
  return props.sessionObj?.inferenceId
})
const currentinferenceName = computed(() => {
  return props.sessionObj?.inferenceName
})
const apiHelpUrl = computed(() => {
  return props.sessionObj?.apiExample
})
const subscribeRequired = computed(() => {
  return props.sessionObj?.subscribeRequired
})
const subscribed = computed(() => {
  return props.sessionObj?.subscribed
})
const onGoApi = () => {
  window.open(`${apiHelpUrl.value}`, '_blank')
}
const copyValue = ref(copyIcon)
const handleMouseOver = () => {
  copyValue.value = copyIconHover
}
const handleMouseOut = () => {
  copyValue.value = copyIcon
}
const apiUrlCopyIcon = ref(copyIcon)
const handleApiUrlMouseOver = () => {
  apiUrlCopyIcon.value = copyIconHover
}
const handleApiUrlMouseOut = () => {
  apiUrlCopyIcon.value = copyIcon
}

const typeMap = [
  { label: 'Python', field: 'apiExamplePython' },
  { label: 'Java', field: 'apiExampleJava' },
  { label: 'Golang', field: 'apiExampleGolang' },
  { label: 'Curl', field: 'apiExampleCurl' }
]
const MODEL_PLACEHOLDER = '<服务商/模型名称>'

const getLabelList = (expData) => {
  return typeMap
    .filter((item) => {
      const value = expData[item.field]
      return value !== undefined && value !== null && value !== ''
    })
    .map((item) => item.label)
}

const legacyLabels = computed(() => getLabelList(props.sessionObj))
const { snippets: sharedSnippets, tipKey: exampleTipKey } = useChatExample(
  useSharedExample,
  computed(() => exampleService.value?.inferenceId),
  { cardId: linkedCardId }
)
const labelList = computed(() => useSharedExample.value ? sharedSnippets.value.map(item => item.language) : legacyLabels.value)
const currentType = ref('Python')
watch(useSharedExample, () => {
  currentType.value = 'Python'
}, { immediate: true })
watch(labelList, labels => {
  if (useSharedExample.value && labels.length && !labels.includes(currentType.value)) currentType.value = labels[0]
})

const splitStreamCode = (rawCode) => {
  const streamingMatch = rawCode.match(/^([#\/\/]+)\s*streaming\b/im)
  const nonStreamingMatch = rawCode.match(/^([#\/\/]+)\s*non-streaming\b/im)
  if (!streamingMatch && !nonStreamingMatch) {
    return { header: '', streaming: rawCode, nonStreaming: rawCode }
  }
  const streamingIdx = streamingMatch ? streamingMatch.index : -1
  const nonStreamingIdx = nonStreamingMatch ? nonStreamingMatch.index : -1
  const firstMarkerIdx =
    streamingIdx > -1 && (nonStreamingIdx === -1 || streamingIdx < nonStreamingIdx)
      ? streamingIdx
      : nonStreamingIdx > -1
        ? nonStreamingIdx
        : rawCode.length
  const header = rawCode.substring(0, firstMarkerIdx).trim()
  let streamingSection = ''
  if (streamingMatch) {
    const end = nonStreamingMatch && nonStreamingMatch.index > streamingMatch.index ? nonStreamingMatch.index : rawCode.length
    streamingSection = rawCode.substring(streamingMatch.index, end).trim()
  }
  let nonStreamingSection = ''
  if (nonStreamingMatch) {
    nonStreamingSection = rawCode.substring(nonStreamingMatch.index).trim()
  }
  return { header, streaming: streamingSection, nonStreaming: nonStreamingSection }
}

const currentCode = computed(() => {
  if (useSharedExample.value) return sharedSnippets.value.find(item => item.language === currentType.value)?.code || ''
  const currentFiled = typeMap.find((item) => item.label === currentType.value)?.field
  if (!props.sessionObj || !currentFiled) return ''
  const rawCode = props.sessionObj[currentFiled]
  if (!rawCode) return ''
  const parts = splitStreamCode(rawCode)
  const section = streamMode.value === 'streaming' ? parts.streaming : parts.nonStreaming
  const header = parts.header
    .split('\n')
    .filter((line) => !line.includes('<API_ENDPOINT>'))
    .join('\n')
  let code = header ? header + '\n' + section : section
  if (!code) code = rawCode
  const provider = selectedProvider.value || ''
  const modelName = currentinferenceName.value || ''
  const modelFullName = [provider, modelName].filter(Boolean).join('/')
  code = code.split(MODEL_PLACEHOLDER).join(modelFullName || MODEL_PLACEHOLDER)
  const providerList = props.sessionObj?.providerList || []
  providerList.forEach((p) => {
    if (p.providerName && p.providerName !== provider) {
      code = code.split(`${p.providerName}/`).join(`${provider}/`)
    }
  })
  if (streamMode.value === 'streaming') {
    code = code.replace(/(["']stream["']\s*[,:]\s*)(False|false|FALSE)/gi, (match, prefix, val) => {
      return prefix + (val[0] === 'F' ? 'True' : 'true')
    })
  } else {
    code = code.replace(/(["']stream["']\s*[,:]\s*)(True|true|TRUE)/gi, (match, prefix, val) => {
      return prefix + (val[0] === 'T' && val.length === 4 ? 'False' : 'false')
    })
  }
  return code
})
const handleCopyCode = async () => {
  if (useSharedExample.value) {
    if (!currentCode.value) return
    try {
      await navigator.clipboard.writeText(currentCode.value)
      proxy.$Message.success(t('explore.common.copySuccess'))
    } catch {
      proxy.$Message.error(t('common.copyFailed'))
    }
    return
  }
  toClipboard(`${currentCode.value}`)
  proxy.$Message.success(t('explore.common.copySuccess'))
}
const handleCopyApiUrl = () => {
  toClipboard(props.sessionObj.requestUrl)
  proxy.$Message.success(t('explore.common.copySuccess'))
}
const goSubscribeLink = () => {
  modelToOrder({ ...props.sessionObj, poolId: route.query.poolId })
}
const clickDownloadVolcano = () => {
  try {
    const downloadLink = document.createElement('a')
    downloadLink.href = `${config.OP_URL}/api/web/maas/model/partner/volcano/ras-evidence`
    document.body.appendChild(downloadLink)
    downloadLink.click()
    document.body.removeChild(downloadLink)
  } catch (error) {
    console.error('下载失败:', error)
  }
}

const aiccSDKUrl = config.AICC_SDK_URL
const clickDownloadSDK = () => {
  getAiccSDKUrl(currentType.value.toLowerCase()).then((res) => {
    if (res?.downloadUrl) {
      const downloadLink = document.createElement('a')
      downloadLink.href = res?.downloadUrl
      document.body.appendChild(downloadLink)
      downloadLink.click()
      document.body.removeChild(downloadLink)
    }
  })
}

const onModelToken = () => {
  emit('goModelToken')
}
</script>
<style scoped lang="scss">
.project-key-guide { margin-bottom: 16px; }
.code-mirror {
  :deep(.cm-editor) {
    height: 352px;
    color: #098658;
    margin-top: -10px;
    background-color: rgb(248, 249, 249);
    overflow: hidden;
    border-radius: 8px;
    .cm-gutters {
      display: none;
    }
    .cm-activeLine {
      background-color: transparent;
    }
    .cm-line {
      &::selection {
        background-color: #b4d5fe !important;
      }
    }
    .cm-content {
      flex-shrink: 1 !important;
      word-wrap: break-word;
      white-space: pre-wrap;
      word-break: break-all;
      padding: 16px;
    }
  }
}
.header-bar {
  position: relative;
  height: 22px;
  font-size: 14px;
  display: flex;
  align-items: center;
  gap: 15px;
  margin-top: 15px;
  span {
    margin-left: -5px;
  }
  .api-style {
    cursor: pointer;
    color: rgb(26, 106, 255);
    font-size: 12px;
  }
}
.api-url-wrapper {
  position: relative;
  display: flex;
  gap: 8px;
  padding: 8px 12px;
  background: rgb(246, 247, 249);
  border-radius: 4px;
  margin-top: 8px;
  font-size: 14px;
  .api-url-label {
    flex-shrink: 0;
  }
  .api-url-value {
    word-break: break-all;
  }
}
.apiCall-wrapper {
  position: relative;
  height: 100%;
  .restore {
    cursor: pointer;
    position: absolute;
    top: 10px;
    right: 10px;
    z-index: 1;
  }
}
.text-info {
  font-size: 14px;
  color: rgb(125, 126, 135);
  line-height: 22px;
  padding-top: 0;
}
.model-info {
  display: flex;
  align-items: center;
  gap: 13px;
  .model-name {
    margin-left: 15px;
    min-width: 116px;
    padding: 8px 14px;
    border-radius: 4px;
    color: #1a6aff;
    font-weight: 500;
    font-size: 14px;
    background:
      linear-gradient(rgba(220, 232, 255), rgba(220, 232, 255)) padding-box,
      linear-gradient(to right, rgb(26, 106, 255), rgb(136, 25, 255)) border-box;
    border: 1px solid transparent;
  }
  .model-desc {
    flex: 1;
    color: rgb(127, 127, 158);
    font-size: 12px;
    line-height: 18px;
  }
}
.create-agent {
  display: flex;
  align-items: center;
  gap: 12px;
  border-radius: 6px;
  height: 100px;
  background: linear-gradient(to right, rgb(241, 244, 255), rgb(241, 244, 255, 0));
  .go-create {
    color: rgb(127, 127, 158);
    font-size: 12px;
    div {
      margin-bottom: 10px;
      margin-top: 5px;
    }
  }
}

:deep(.haloe-steps-title) {
  font-size: 16px;
  color: rgb(31, 31, 33) !important;
}
:deep(.haloe-steps-noNumber .haloe-steps-item.haloe-steps-status-finish .haloe-steps-head-inner) {
  border-width: 2.5px;
}
:deep(.haloe-tabs-bar:not(.haloe-tabs-bar-vertical)) {
  border-bottom: 1px solid rgb(225, 229, 238);
}
.model-provider {
  margin-top: 20px;
  display: flex;
  gap: 15px;
  align-items: center;
}
.model-provider-name {
  min-width: 116px;
  height: 34px;
  border-radius: 4px;
  box-shadow: 2px 2px 5px 0px rgba(225, 232, 244, 0.5);
  background: rgba(239, 241, 247, 1);
  display: flex;
  align-items: center;
  justify-content: center;
  color: rgba(62, 63, 67, 1);
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  &:hover {
    color: rgba(26, 106, 255, 1);
    background: rgba(220, 232, 255, 0.5);
  }
  &.is-selected {
    color: rgba(26, 106, 255, 1);
    background: rgba(220, 232, 255, 0.5);
  }
}
button.model-provider-name {
  border: 0;
  padding: 0 12px;
}
.shared-example-tip {
  margin: 10px 0;
  color: #66748e;
  font-size: 14px;
}
.apiCall-table {
  border: 1px solid rgba(232, 234, 239, 1);
  border-radius: 8px;
  background: rgba(255, 255, 255, 1);
  overflow: hidden;
  & + .apiCall-table {
    margin-top: 16px;
  }
}
.apiCall-table-header {
  width: 100%;
  border: 0;
  padding: 10px 20px;
  background-color: #f6f7fb;
  color: #66748e;
  font-size: 14px;
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  &:focus-visible { outline: 2px solid #1a6aff; outline-offset: -2px; }
  .toggle-arrow {
    margin-left: auto;
    flex-shrink: 0;
  }
}
.apiCall-table-body {
  padding: 16px 20px;
}
.code-tabs-wrapper {
  position: relative;
}
.copy-icon-style {
  position: absolute;
  inset: 46px 28px auto auto;
  z-index: 2;
  display: grid;
  place-items: center;
  min-inline-size: 24px;
  min-block-size: 24px;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: rgb(248, 249, 249);
  cursor: pointer;
  &:focus-visible {
    outline: 2px solid #1a6aff;
  }
  &:disabled {
    cursor: default;
    opacity: 0.5;
  }
}
.stream-toggle {
  position: absolute;
  top: 0;
  right: 0;
  display: flex;
  gap: 8px;
  z-index: 1;
}
.stream-btn {
  padding: 4px 12px;
  font-size: 12px;
  color: #7d7e87;
  cursor: pointer;
  border-radius: 4px;
  &.active {
    color: #1a6aff;
    background: rgba(26, 106, 255, 0.1);
  }
}
.apiCall-inline {
  .text-info {
    width: auto;
    max-width: 100%;
  }
}
</style>
