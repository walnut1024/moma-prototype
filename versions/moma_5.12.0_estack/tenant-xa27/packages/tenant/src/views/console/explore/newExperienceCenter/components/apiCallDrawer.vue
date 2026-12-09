<template>
  <e-drawer
    v-model="apiCallVisible"
    :title="$t('explore.newExperienceCenter.apiCall')"
    width="766"
    @on-close="handleClose"
    class-name="params-drawer"
  >
    <div class="apiCall-wrapper">
      <e-collapse
        :value="currentStep"
        :accordion="false"
        ghost
        @on-change="toggleCurrentStep"
      >
        <e-panel
          name="1"
          hide-arrow
        >
          <img
            src="@/assets/img/experience/dot.svg"
            width="10"
          />
          {{ $t('explore.newExperienceCenter.getApiKey') }}
          <span
            class="text-right"
            v-if="currentStep.includes('1')"
            >{{ $t('explore.newExperienceCenter.collapse') }}</span
          >
          <span
            class="text-right"
            v-else
            >{{ $t('explore.newExperienceCenter.expand') }}</span
          >
          <e-icon
            type="caret-right1"
            size="10"
            class="icon-right"
          ></e-icon>
          <template #content>
            <div class="text-info">
              {{ $t('explore.newExperienceCenter.apiKeyTip') }}
            </div>
            <apiKeyTable :table-data="tableData.slice(0, 3)" />
            <div
              @click.stop="onGoApiKey"
              class="api-key-style"
            >
              {{ $t('explore.newExperienceCenter.viewAllApiKey') }}
              <e-icon
                type="skip"
                style="vertical-align: baseline"
              >
              </e-icon>
            </div>
          </template>
        </e-panel>
        <div
          class="empty-div"
          v-if="!currentStep.includes('1')"
        ></div>
        <e-panel
          name="2"
          hide-arrow
        >
          <img
            src="@/assets/img/experience/dot.svg"
            width="10"
          />
          {{ $t('explore.newExperienceCenter.quickAccess') }}
          <span
            class="text-right"
            v-if="currentStep.includes('2')"
            >{{ $t('explore.newExperienceCenter.collapse') }}</span
          >
          <span
            class="text-right"
            v-else
            >{{ $t('explore.newExperienceCenter.expand') }}</span
          >
          <e-icon
            type="caret-right1"
            size="10"
            class="icon-right"
          ></e-icon>
          <template #content>
            <div class="model-info">
              <span>模型</span>
              <div class="model-name">{{ currentinferenceName }}</div>
              <div
                class="model-desc"
                v-if="sessionObj.selfOperated && (isInit || isSigned) && subscribeRequired && !subscribed && (!isExpEnd || tokenNumValue !== 0)"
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
                v-if="!sessionObj.selfOperated && !(isInit || isSigned) && subscribeRequired && !subscribed && userInfo?.isInnerUser"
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
              <span>模型服务商</span>
              <div
                v-for="item in sessionObj.providerList"
                :key="item.providerName"
                :class="['model-provider-name', { 'is-selected': selectedProvider === item.providerName }]"
                @click="onSelectProvider(item.providerName)"
              >
                {{ item.displayName }}
              </div>
            </div>
            <div class="header-bar">
              <img src="@/assets/img/experience/header-bar.svg" />
              <span>{{ $t('explore.newExperienceCenter.exampleCode') }}</span>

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
              <button
                v-if="labelList.length > 0"
                type="button"
                class="copy-icon-style"
                :aria-label="$t('explore.newExperienceCenter.copyExampleCode')"
                :disabled="!currentCode"
                @click.stop="handleCopyCode"
                @mouseenter="handleMouseOver"
                @mouseleave="handleMouseOut"
              >
                <img :src="copyValue" alt="" />
              </button>
            </div>
            <p v-if="useSharedExample && !labelList.length" class="shared-example-tip" role="status">{{ $t(exampleTipKey) }}</p>
            <e-tabs
              v-model="currentType"
              v-if="labelList.length > 0"
            >
              <e-tab-pane
                v-for="(type, index) in labelList"
                :key="index"
                :name="type"
                :label="type"
              >
                <Codemirror
                  :key="useSharedExample ? currentCode : undefined"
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
            <div
              v-show="currentinferenceName && !currentinferenceName.includes('AICC')"
              class="header-bar"
            >
              <img src="@/assets/img/experience/header-bar.svg" />
              <span>{{ $t('explore.newExperienceCenter.callDataView') }}</span>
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
          </template>
        </e-panel>
      </e-collapse>
    </div>
  </e-drawer>
</template>

<script setup>
import { originUrl } from '@moma/shared'
import { useAppConfig } from '@/utils/appConfig'
import { ref, nextTick, defineExpose, computed, defineProps, onMounted, defineEmits, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { queryApiKeyList } from '@/api/experience'
import { queryAllProject, createProject, getAiccSDKUrl } from '@/api/modelSquare'
import Preview from './preview.vue'
import store from '@/store'
import { useRouter, useRoute } from 'vue-router'
import { useProxy } from '@/utils/vueApis'
import apiKeyTable from './apiKeyTable.vue'
import { pythonParamCode, javaParamCode, goParamCode, curlCode } from '@/utils/apiCallCode.js'
import { Codemirror } from 'vue-codemirror'
import copyIcon from '@/assets/img/experience/newCopy.svg'
import copyIconHover from '@/assets/img/experience/newCopyHover.svg'
import useClipboard from 'vue-clipboard3'
import { modelToOrder } from '@/views/console/explore/modelSquare/components/goToOrder.js'
import { CUSTOMER_TYPE, goApiKeyManagePage } from '@/utils/common'
import { useChatExample } from '@preview/use-chat-example.js'
import { PLANNING_BASE } from '@prototype/prototype-ui.mjs'
import { editionBase } from '@preview/live.js'
const { toClipboard } = useClipboard()
const config = useAppConfig()
const { userInfo } = store.userStore
const route = useRoute()
const router = useRouter()
const proxy = useProxy()
const { t } = useI18n()
const apiCallVisible = ref(false)
// 两个面板（获取 API Key / 快速接入）默认全部展开，支持独立收起
const currentStep = ref(['1', '2'])
const tableData = ref([])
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
// const currentType = ref('Python')
// const labelList = ['Python', 'Java', 'Golang', 'Curl']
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
const onGoApiKey = () => goApiKeyManagePage(router, route)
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

// 占位符：服务商标识为「服务商 + 模型名」拼接
const MODEL_PLACEHOLDER = '<服务商/模型名称>'

const getLabelList = (expData) => {
  return typeMap
    .filter((item) => {
      const value = expData[item.field]
      return value !== undefined && value !== null && value !== ''
    })
    .map((item) => item.label)
}

const useSharedExample = computed(() => editionBase === PLANNING_BASE && props.sessionObj.publicChatCompletions === true)
const { snippets: sharedSnippets, tipKey: exampleTipKey } = useChatExample(
  computed(() => apiCallVisible.value && useSharedExample.value),
  currentinferenceId
)
const labelList = computed(() => useSharedExample.value ? sharedSnippets.value.map(item => item.language) : getLabelList(props.sessionObj))
// 选中的模型服务商，默认选第一个
const selectedProvider = ref('')
const onSelectProvider = (providerName) => {
  selectedProvider.value = providerName
}
watch(
  () => props.sessionObj?.providerList,
  (list) => {
    selectedProvider.value = Array.isArray(list) && list.length ? list[0].providerName : ''
  },
  { immediate: true }
)

const currentType = ref('Python')
watch(useSharedExample, () => {
  currentType.value = 'Python'
})
watch(labelList, labels => {
  if (useSharedExample.value && labels.length && !labels.includes(currentType.value)) currentType.value = labels[0]
})
const currentCode = computed(() => {
  if (useSharedExample.value) return sharedSnippets.value.find(item => item.language === currentType.value)?.code || ''
  // 从接口返回的示例代码取当前语言，替换占位符为选中的服务商+模型名
  const currentFiled = typeMap.find((item) => item.label === currentType.value)?.field
  if (!props.sessionObj || !currentFiled) return ''
  const rawCode = props.sessionObj[currentFiled]
  if (!rawCode) return ''
  // 服务商 + 模型名拼接，任一为空则仅展示存在的部分
  const provider = selectedProvider.value || ''
  const modelName = currentinferenceName.value || ''
  const modelFullName = [provider, modelName].filter(Boolean).join('/')
  return rawCode.split(MODEL_PLACEHOLDER).join(modelFullName || MODEL_PLACEHOLDER)
})
// const currentCode = computed(() => {
//   switch (currentType.value) {
//     case 'Python':
//       return pythonParamCode
//         .replace(/formitem\.max_tokens/g, 4096)
//         .replace(/formitem\.temperature/g, 0.6)
//         .replace(/formitem\.top_p/g, 0.9)
//         .replace(/formitem\.system_prompt/g, '')
//     case 'Golang':
//       return goParamCode
//         .replace(/formitem\.max_tokens/g, 4096)
//         .replace(/formitem\.temperature/g, 0.6)
//         .replace(/formitem\.top_p/g, 0.9)
//         .replace(/formitem\.system_prompt/g, '')
//     case 'Java':
//       return javaParamCode
//         .replace(/formitem\.max_tokens/g, 4096)
//         .replace(/formitem\.temperature/g, 0.6)
//         .replace(/formitem\.top_p/g, 0.9)
//         .replace(/formitem\.system_prompt/g, '')
//     case 'Curl':
//       return curlCode
//   }
// })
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
const currentUserName = computed(() => store.user.userInfo.username)
const handleQueryApiKeyList = () => {
  queryApiKeyList(false).then((res) => {
    const list = Array.isArray(res) ? res : res?.data || []
    list.forEach((item) => {
      if (tableData.value.length > 0) {
        let historyKey = tableData.value.find((el) => el.id === item.id)
        item.isEncript = historyKey ? historyKey.isEncript : true
      } else {
        item.isEncript = true
      }
    })
    tableData.value = list.filter((item) => item.creatorStatus !== 'DISABLED')
  })
}
const toggleCurrentStep = (name) => {
  nextTick(() => {
    currentStep.value = Array.isArray(name) ? name : []
  })
}

const onExprience = () => {
  emit('updateExpstatus')
}

const handleClose = () => {
  apiCallVisible.value = false
  window.parent.postMessage({ isShowMask: false })
}

const onOpenNoProjectModal = () => {
  proxy.$Modal.warning({
    width: 400,
    title: t('explore.newExperienceCenter.apiCallDrawerNoProjectTitle'),
    content: t('explore.newExperienceCenter.apiCallDrawerNoProjectContent1'),
    okText: t('explore.newExperienceCenter.apiCallDrawerNoProjectOkText1')
  })
}

const onOpenCreateProjectModal = (callback) => {
  proxy.$Modal.confirm({
    width: 400,
    title: t('explore.newExperienceCenter.apiCallDrawerNoProjectTitle'),
    content: t('explore.newExperienceCenter.apiCallDrawerNoProjectContent2'),
    okText: t('common.confirm'),
    loading: true,
    onOk: () => {
      createDefaultProject()
        .then((res) => {
          if (res?.projectId) {
            proxy.$Message.success(t('explore.newExperienceCenter.apiCallDrawerCreateSuccess'))
            callback(res?.projectId)
          } else {
            proxy.$Message.error(t('explore.newExperienceCenter.apiCallDrawerCreateFailed'))
          }
          proxy.$Modal.remove()
        })
        .catch(() => {
          proxy.$Modal.cancelLoading()
        })
    }
  })
}

const createDefaultProject = async () => {
  const defaultParams = {
    projectName: 'default',
    projectDesc: '',
    members: [],
    storageQuota: null
  }
  const result = await createProject(defaultParams, route.query.poolId)
  return result
}

const allProjects = ref([])
const goCreateAgent = () => {
  queryAllProject(route.query.poolId).then((res) => {
    allProjects.value = [...res]
    // 若在项目空间内，则取当前projectId，否则取默认projectId
    const defaultProjectId = route.query.projectId || res.find((item) => item.isDefault)?.projectId
    if (defaultProjectId) {
      // 有项目空间，直接跳转
      window.open(
        `${originUrl('/estack/web/icp/console/agentCenter/myAgent')}?projectId=${defaultProjectId}&poolId=${route.query.poolId}&inferenceId=${currentinferenceId.value}&inferenceName=${currentinferenceName.value}&agentType=LLM&pageType=create&from=maas`,
        '_blank'
      )
    } else if (!userInfo.isRamUser) {
      // 非Ram账号可以创建项目空间
      onOpenCreateProjectModal((projectId) => {
        window.open(
          `${originUrl('/estack/web/icp/console/agentCenter/myAgent')}?projectId=${projectId}&poolId=${route.query.poolId}&inferenceId=${currentinferenceId.value}&inferenceName=${currentinferenceName.value}&agentType=LLM&pageType=create&from=maas`,
          '_blank'
        )
      })
    } else {
      // Ram账号弹出提示
      onOpenNoProjectModal()
    }
  })
}

// 下载火山引擎RAS远程证明报告文件
const clickDownloadVolcano = () => {
  try {
    const downloadLink = document.createElement('a')
    downloadLink.href = `${originUrl('/api/web/maas/model/partner/volcano/ras-evidence')}`
    document.body.appendChild(downloadLink)
    downloadLink.click()
    document.body.removeChild(downloadLink)
  } catch (error) {
    console.error('下载失败:', error)
  }
}

const aiccSDKUrl = config.AICC_SDK_URL
// SDK下载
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

watch(
  () => apiCallVisible.value,
  () => {
    if (apiCallVisible.value && useSharedExample.value) currentType.value = labelList.value.includes('Python') ? 'Python' : labelList.value[0] || 'Python'
    window.parent.postMessage({ isShowMask: apiCallVisible.value })
  }
)
const onModelToken = () => {
  emit('goModelToken')
}
onMounted(() => {
  handleQueryApiKeyList()
})
defineExpose({
  apiCallVisible
})
</script>
<style scoped lang="scss">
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
.api-key-style {
  margin-top: 10px;
  cursor: pointer;
  color: rgb(26, 106, 255);
  font-size: 12px;
  width: 120px;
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
  .copy-icon-style {
    cursor: pointer;
    position: absolute;
    right: 30px;
    top: 70px;
    z-index: 2;
    padding: 0;
    border: 0;
    background: none;
    &:focus-visible {
      outline: 2px solid #1a6aff;
    }
  }
  .api-style {
    cursor: pointer;
    color: rgb(26, 106, 255);
    font-size: 12px;
  }
}
.shared-example-tip {
  margin: 10px 0;
  color: #66748e;
  font-size: 14px;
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
.empty-div {
  height: 25px;
  margin-left: 4px;
  border-left: 1px solid rgb(217, 217, 217);
}
.icon-right {
  position: absolute;
  top: 15px;
  right: 25px;
  color: rgb(26, 106, 255);
}
.text-right {
  position: absolute;
  top: 10px;
  right: -4px;
  color: rgb(26, 106, 255);
  font-size: 14px;
}
.text-info {
  width: 675px;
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
:deep(.haloe-collapse) {
  border: none;
}

:deep(.haloe-collapse-content) {
  background: none;
  border-left: 1px solid rgb(217, 217, 217) !important;
  padding-left: 20px !important;
  margin-left: 4px !important;
  border-radius: 0 !important;
}
:deep(.haloe-collapse-header) {
  padding: 0 !important;
  display: flex;
  gap: 16px;
  font-size: 16px;
  color: rgb(31, 31, 33);
}
:deep(.haloe-collapse-content-box) {
  padding: 0 !important;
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
</style>
