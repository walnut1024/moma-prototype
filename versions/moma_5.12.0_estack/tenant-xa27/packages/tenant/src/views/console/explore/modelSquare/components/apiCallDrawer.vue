<template>
  <div class="apiCall-wrapper apiCall-inline">
    <div class="project-key-guide">
      <e-icon type="info-circle" size="15" color="#1a6aff" /><strong>{{ guide.title }}</strong> {{ guide.scope }}
      <RouterLink v-if="canPlaceOrder" :to="{name:'orderManageList', query:projectQuery}">{{ t('smartRoute.apiCallDrawer.alertOrderManagePage') }} ↗</RouterLink>
    </div>
    <div class="apiCall-table">
      <button type="button" class="apiCall-table-header" :aria-expanded="keysExpanded" @click="keysExpanded = !keysExpanded">
        <span class="step">1</span>{{ t('smartRoute.apiCallDrawer.getApiKey') }}
        <e-icon :type="keysExpanded ? 'chevron-up' : 'chevron-down'" size="16" class="toggle-arrow" />
      </button>
      <div class="apiCall-table-body key-step" v-show="keysExpanded">
        <p>{{ guide.safety }}</p>
        <div class="key-list">
          <table>
            <thead><tr>
              <th v-for="column in guide.columns" :key="column">{{ column }}</th>
            </tr></thead>
            <tbody>
              <tr v-for="key in latestKeys" :key="key.id">
                <td>{{ key.name }}</td><td>{{ key.id }}</td><td>{{ maskApiKey(key.masked) }}</td>
                <td>{{ key.description || '—' }}</td><td><e-tag :color="keyStatus(key)==='生效中' ? 'success' : 'default'">{{ keyStatus(key) }}</e-tag></td>
                <td>{{ time(key.at) }}</td>
              </tr>
              <tr v-if="!latestKeys.length"><td colspan="6">{{ t('apiKeyManage.noData') }}</td></tr>
            </tbody>
          </table>
        </div>
        <div class="key-actions" v-if="currentWorkspace">
          <RouterLink v-if="!isEnterprise || currentWorkspace.canEdit" class="create-key" :to="keyLocation(true)">+ {{ guide.create }}</RouterLink>
          <span>{{ t('smartRoute.apiCallDrawer.showLatestThree') }}
            <RouterLink :to="keyLocation(false)">{{ t('smartRoute.apiCallDrawer.viewAllApiKeys') }} ↗</RouterLink>
            {{ t('smartRoute.apiCallDrawer.afterAdd') }}
            <button type="button" :disabled="refreshing" @click="refreshKeys">{{ t('smartRoute.apiCallDrawer.refresh') }}</button>
          </span>
          <span v-if="refreshFailed" role="alert">{{ t('explore.modelSquare.discovery.error') }}</span>
        </div>
      </div>
    </div>
    <div class="apiCall-table">
      <button type="button" class="apiCall-table-header"
        :aria-expanded="exampleExpanded" @click="exampleExpanded = !exampleExpanded">
        <span class="step">2</span>{{ $t('smartRoute.apiCallDrawer.callModelService') }}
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
        <div v-if="sessionObj.providerList?.length > 1" class="model-provider">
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
        <div class="header-bar" v-if="currentinferenceName?.includes('AICC')">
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
        <div v-if="scenarios.length > 1 && !chatModes.length" class="example-scenario">
          <span>{{ t('explore.newExperienceCenter.callExampleScenario') }}</span>
          <e-select v-model="scenarioKey" transfer :aria-label="t('explore.newExperienceCenter.callExampleScenario')">
            <e-option v-for="item in scenarios" :key="item.key" :value="item.key"
              :label="displayLabel(item.protocolLabel, item.custom ? item.mode : t('explore.newExperienceCenter.callExampleModes.' + item.mode), locale === 'en-US')" />
          </e-select>
        </div>
        <p v-if="useSharedExample && !labelList.length" class="shared-example-tip" role="status">{{ $t(exampleTipKey) }}</p>
        <div
          class="code-tabs-wrapper"
          v-if="labelList.length > 0 || legacyLabels.length > 0"
        >
          <e-tabs
            v-if="labelList.length > 0"
            :key="scenarioKey"
            v-model="currentType"
          >
            <e-tab-pane
              v-for="type in labelList"
              :key="type"
              :name="type"
              :label="type === 'cURL' ? 'Curl' : type"
            >
              <Codemirror
                :key="useSharedExample ? currentCode : `${currentType}-${selectedProvider}-${streamMode}`"
                :model-value="currentCode"
                :style="{ marginTop: '12px', fontSize: '14px' }"
                :autofocus="false"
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
          <div v-if="chatModes.length" class="stream-toggle">
            <button v-for="item in chatModes" :key="item.key" type="button" class="stream-btn"
              :aria-pressed="scenarioKey===item.key" :class="{active:scenarioKey===item.key}" @click="scenarioKey=item.key">
              {{ item.mode==='流式对话' ? 'Streaming' : 'Non-Streaming' }}
            </button>
          </div>
          <div v-else-if="!linkedCardId && legacyLabels.length > 0" class="stream-toggle">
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
            <RouterLink :to="{ name:'statisticsList', query:projectQuery }">{{ $t('explore.newExperienceCenter.modelObsPage') }}</RouterLink>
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
import { canPlaceOrder, currentWorkspace, isEnterprise, reloadWorkspace, workspaceLocation, workspaceState } from '@workspace/workspaceNavigation'
import { recentBusinessKeys } from '@workspace/live-data.mjs'
import { keyStatus, time } from '@workspace/demo'
import { maskApiKey } from '@prototype/api-key-utils.mjs'
import { displayLabel } from '@prototype/display-label.mjs'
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
const guides = {
  'zh-CN': {
    title:'API Key 说明', scope:'当前展示所选项目的按量付费业务密钥。',
    safety:'请妥善保管 API Key，定期轮换，避免公开共享。完整密钥仅在创建时显示一次。',
    columns:['密钥名称','密钥 ID','API 密钥','描述','状态','创建时间'], create:'创建 API Key'
  },
  'zh-HK': {
    title:'API Key 說明', scope:'當前展示所選項目的按量付費業務密鑰。',
    safety:'請妥善保管 API Key，定期輪換，避免公開共用。完整密鑰僅在建立時顯示一次。',
    columns:['密鑰名稱','密鑰 ID','API 密鑰','描述','狀態','建立時間'], create:'建立 API Key'
  },
  'en-US': {
    title:'About API keys', scope:'Pay-as-you-go business keys for the selected project.',
    safety:'Keep keys private and rotate them regularly. The full key appears only once, when you create it.',
    columns:['Key name','Key ID','API key','Description','Status','Created'], create:'Create API key'
  }
}
const guide = computed(() => guides[locale.value] || guides['zh-CN'])
const keysExpanded = ref(true)
const refreshing = ref(false)
const refreshFailed = ref(false)
const projectQuery = computed(() => isEnterprise.value && currentWorkspace.value
  ? {scope:'project',workspaceId:currentWorkspace.value.id} : {})
const keyLocation = create => workspaceLocation('keys', currentWorkspace.value.id, {
  ...projectQuery.value, ...(create && {createKey:'1'})
})
const latestKeys = computed(() => recentBusinessKeys(workspaceState.value.keys, currentWorkspace.value?.id))
async function refreshKeys() {
  refreshing.value = true
  refreshFailed.value = false
  try { await reloadWorkspace() }
  catch { refreshFailed.value = true }
  finally { refreshing.value = false }
}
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
const linkedCardId = computed(() => props.sessionObj.callExampleCardId || props.sessionObj.approvalCardId)
const selectedProviderKey = ref('')
const providerKey = item => item.serviceId || item.providerName
const serviceFor = item => item?.serviceId && props.sessionObj.inferenceIds?.find(service => service.id === item.serviceId)
const supportsSharedExample = service => service?.apiEnable === true && (Boolean(linkedCardId.value) || service.publicChatCompletions === true)
const providerLabel = item => {
  const service = serviceFor(item)
  const duplicate = props.sessionObj.providerList.some(other => other !== item && other.displayName === item.displayName)
  if (item.displayName && duplicate && service?.inferenceId) return displayLabel(item.displayName, service.inferenceId, locale.value === 'en-US')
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
const emit = defineEmits(['goPageAgent', 'updateExpstatus'])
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
const { snippets: sharedSnippets, tipKey: exampleTipKey, scenarios, scenarioKey } = useChatExample(
  useSharedExample,
  computed(() => exampleService.value?.inferenceId),
  { cardId: linkedCardId, serviceId: computed(() => exampleService.value?.id), projectId: computed(() => currentWorkspace.value?.id) }
)
const chatModes = computed(() => {
  const rows = scenarios.value
  if (rows.length !== 2 || rows[0].protocol !== rows[1].protocol || rows.some(row => row.custom)) return []
  const stream = rows.find(row => row.mode === '流式对话')
  const chat = rows.find(row => row.mode === '普通对话')
  return stream && chat ? [stream, chat] : []
})
const labelList = computed(() => {
  if (!useSharedExample.value) return linkedCardId.value ? [] : legacyLabels.value
  const labels = sharedSnippets.value.map(item => item.language)
  const preferred = ['Python', 'Java', 'Golang', 'cURL']
  return [...preferred.filter(label => labels.includes(label)), ...labels.filter(label => !preferred.includes(label))]
})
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

</script>
<style scoped lang="scss">
.project-key-guide {
  margin-bottom: 10px;
  padding: 8px 12px;
  background: #eaf2ff;
  border-radius: 2px;
  line-height: 20px;
  font-size: 12px;
  color:#515764;
  strong { margin-inline:8px; color:#303746; }
}
a, .key-actions button { color:#1a6aff; text-decoration:none; cursor:pointer; }
.step { display:grid; place-items:center; width:20px; height:20px; background:#e3e6ee; font-size:12px; border-radius:50%; }
.key-step { font-size:12px; color:#555963; }
.key-step p { margin:0 0 12px; }
.key-list { overflow:auto; }
table { width:100%; border-collapse:collapse; white-space:nowrap; }
th,td { text-align:left; padding:10px 14px; border-bottom:1px solid #edf0f5; }
th { background:#f6f7fb; color:#363941; font-weight:500; }
td[colspan] { text-align:center; color:#7d7e87; padding:18px; }
.key-actions { display:flex; align-items:center; flex-wrap:wrap; gap:10px 16px; margin-top:14px; }
.create-key { border:1px solid #1a6aff; border-radius:4px; padding:6px 12px; }
.key-actions button { border:0; background:none; padding:0; }
.key-actions button:disabled { opacity:.5; }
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
.example-scenario {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 16px 0 8px;
  font-size: 14px;
  span { flex-shrink: 0; }
  .haloe-select { width: 360px; min-width: 0; }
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
  border:0;
  background:none;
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
@media (max-width: 1080px) {
  .code-tabs-wrapper:has(.stream-toggle) { padding-top:36px; }
}
.apiCall-inline {
  .text-info {
    width: auto;
    max-width: 100%;
  }
}
</style>
