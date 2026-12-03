<template>
  <e-drawer
    v-model="apiCallVisible"
    :title="$t('smartRoute.apiCallDrawer.title')"
    width="820"
    class-name="params-drawer"
    @on-close="handleClose"
  >
    <div class="api-call-wrapper">
      <e-alert
        type="info"
        class="alert-info"
      >
        <template #desc>
          <div class="font-500">{{ $t('smartRoute.apiCallDrawer.billingNotice') }}</div>
          <div class="tip-sub">
            <span class="font-500">{{ $t('smartRoute.apiCallDrawer.apiKeyNote') }}</span>
            {{ $t('smartRoute.apiCallDrawer.payPerUseNoteXiongAn') }}
            <span
              class="text-link"
              @click="orderTokenPlan"
              >{{ $t('smartRoute.apiCallDrawer.orderPage') }}</span
            >
            {{ $t('smartRoute.apiCallDrawer.openServiceNote') }}
          </div>
        </template>
      </e-alert>

      <div class="api-container">
        <div class="api-card api-key-card">
          <div class="card-header">
            <div class="number">1</div>
            <div class="title">{{ $t('smartRoute.apiCallDrawer.getApiKey') }}</div>
            <div
              class="api-expand-btn"
              @click="apiDetail.apikeyExpand = !apiDetail.apikeyExpand"
            >
              <e-icon
                :type="apiDetail.apikeyExpand ? 'chevron-down' : 'chevron-right'"
                :size="20"
              />
            </div>
          </div>
          <div
            v-show="apiDetail.apikeyExpand"
            :class="['card-content', apiDetail.apikeyExpand ? '' : 'card-content-top']"
          >
            <div class="content-tip">
              {{ $t('smartRoute.apiCallDrawer.apiKeyTip') }}
            </div>
            <div class="cluster-table">
              <e-table
                size="default"
                :columns="apiKeyColumns"
                :data="tableData.slice(0, 3)"
              >
                <template #empty>
                  <div class="table-empty">
                    <p>{{ $t('apiKeyManage.noData') }}</p>
                  </div>
                </template>
                <template #apiKey="{ row }">
                  <ApiKeyCom
                    :api-obj="row"
                    :table-data="tableData.slice(0, 3)"
                    @toggle-encript="onToggleEncript"
                  />
                </template>
                <template #actions="{ row }">
                  <e-button
                    style="background: none"
                    type="text"
                    @click="onCopyApiKeyAction(row)"
                    >{{ $t('apiKeyManage.copy') }}</e-button
                  >
                  <e-button
                    style="background: none"
                    type="text"
                    @click="onFillApiKey(row)"
                    >{{ $t('smartRoute.apiCallDrawer.fillApiKey') }}</e-button
                  >
                </template>
              </e-table>
            </div>
            <div class="apikey-bottom-tip">
              <e-button
                type="text"
                @click="onCreateApiKey"
              >
                <span class="add-icon-circle"><e-icon type="add" /></span>
                {{ $t('smartRoute.apiCallDrawer.addApiKey') }}
              </e-button>
              <span>
                {{ $t('smartRoute.apiCallDrawer.showLatestThree') }}
                <span
                  class="api-key-style"
                  @click.stop="onGoApiKey"
                  >{{ $t('smartRoute.apiCallDrawer.viewAllApiKeys') }} <e-icon type="skip"
                /></span>
                {{ '，' + $t('smartRoute.apiCallDrawer.afterAdd') }}
                <span
                  class="api-key-style"
                  @click.stop="handleQueryApiKeyList"
                  >{{ $t('smartRoute.apiCallDrawer.refresh') }} <e-icon type="refresh"
                /></span>
              </span>
            </div>
          </div>
        </div>

        <div class="api-card">
          <div class="card-header">
            <div class="number">2</div>
            <div class="title">{{ $t('smartRoute.apiCallDrawer.callModelService') }}</div>
            <div
              class="api-expand-btn"
              @click="apiDetail.serviceExpand = !apiDetail.serviceExpand"
            >
              <e-icon
                :type="apiDetail.serviceExpand ? 'chevron-down' : 'chevron-right'"
                :size="20"
              />
            </div>
          </div>
          <div
            v-show="apiDetail.serviceExpand"
            :class="['card-content', apiDetail.serviceExpand ? '' : 'card-content-top']"
          >
            <div class="language-tabs">
              <e-tabs
                v-if="labelList.length > 0"
                v-model="currentType"
              >
                <e-tab-pane
                  v-for="type in labelList"
                  :key="type"
                  :name="type"
                  :label="type"
                >
                  <div class="code-editor-wrapper">
                    <Codemirror
                      :model-value="currentCode"
                      :style="{ fontSize: '14px' }"
                      :autofocus="true"
                      :indent-with-tab="true"
                      :tab-size="2"
                      :scrollbar-style="null"
                      :disabled="true"
                      class="code-mirror"
                    />
                    <img
                      :src="copyValue"
                      class="copy-icon"
                      @mouseover="copyValue = copyIconHover"
                      @mouseout="copyValue = copyIcon"
                      @click.stop="handleCopyCode"
                    />
                  </div>
                </e-tab-pane>
              </e-tabs>
            </div>

            <div
              v-if="sessionObj.endpoint"
              class="api-url-wrapper"
            >
              <span class="api-url-label">{{ $t('smartRoute.apiCallDrawer.endpoint') }}</span>
              <span class="api-url-value">
                {{ sessionObj.endpoint }}
                <img
                  :src="endpointCopyIcon"
                  class="api-url-copy"
                  @mouseover="endpointCopyIcon = copyIconHover"
                  @mouseout="endpointCopyIcon = copyIcon"
                  @click.stop="handleCopyEndpoint"
                />
              </span>
            </div>
            <div class="api-url-wrapper">
              <span class="api-url-label">{{ $t('smartRoute.apiCallDrawer.requestUrl') }}</span>
              <span class="api-url-value">
                {{ smartRouteApiUrl }}
                <img
                  :src="apiUrlCopyIcon"
                  class="api-url-copy"
                  @mouseover="apiUrlCopyIcon = copyIconHover"
                  @mouseout="apiUrlCopyIcon = copyIcon"
                  @click.stop="handleCopyApiUrl"
                />
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </e-drawer>

  <createApiModal
    ref="createApiKeyModalRef"
    @refresh="handleQueryApiKeyList"
  />
</template>

<script setup>
import { useAppConfig } from '@/utils/appConfig'
import { originUrl } from '@moma/shared'
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Codemirror } from 'vue-codemirror'
import useClipboard from 'vue-clipboard3'
import { useProxy } from '@/utils/vueApis'
import { queryApiKeyList } from '@/api/experience'
import createApiModal from '@/views/console/apiKeyManage/components/createApiModal.vue'
import ApiKeyCom from '@/views/console/apiKeyManage/components/apiKeyCom.vue'
import copyIcon from '@/assets/img/experience/newCopy.svg'
import copyIconHover from '@/assets/img/experience/newCopyHover.svg'
import { getCurlCode, getRuleMatchCurlCode } from './apiCallCode'

const { toClipboard } = useClipboard()
const proxy = useProxy()
const route = useRoute()
const router = useRouter()
const { t } = useI18n()

const apiCallVisible = ref(false)
const tableData = ref([])
const currentType = ref('Curl')
const copyValue = ref(copyIcon)
const apiUrlCopyIcon = ref(copyIcon)
const endpointCopyIcon = ref(copyIcon)
const createApiKeyModalRef = ref(null)
const apiDetail = reactive({ apikeyExpand: true, serviceExpand: true })

const config = useAppConfig()
const props = defineProps({
  sessionObj: {
    type: Object,
    default: () => ({})
  },
  isRuleMatch: {
    type: Boolean,
    default: false
  }
})

// 智能路由 API 调用示例地址：smartRouteChatUrl 站点绝对路径经 originUrl 拼底座源、完整 URL 原样透传；
// 未配置时回退 maasApi 前缀拼对话接口
const smartRouteApiUrl = computed(() => {
  if (config.experience?.smartRouteChatUrl) {
    return originUrl(config.experience.smartRouteChatUrl)
  }
  const baseUrl = config.order?.maasApi || ''
  if (baseUrl) {
    return `${originUrl(baseUrl)}v1/chat/completions`
  }
  return ''
})

const exampleCode = ref({
  apiExampleCurl: props.isRuleMatch ? getRuleMatchCurlCode(t) : getCurlCode(t)
})

const typeMap = [
  { label: 'Python', field: 'apiExamplePython' },
  { label: 'Java', field: 'apiExampleJava' },
  { label: 'Golang', field: 'apiExampleGolang' },
  { label: 'Curl', field: 'apiExampleCurl' }
]

const labelList = computed(() =>
  typeMap
    .filter((item) => {
      const value = exampleCode.value[item.field]
      return value !== undefined && value !== null && value !== ''
    })
    .map((item) => item.label)
)

const apiKeyColumns = computed(() => [
  {
    title: t('apiKeyManage.name'),
    key: 'name',
    minWidth: 120,
    ellipsis: true,
    tooltip: true
  },
  {
    title: t('apiKeyManage.apiKey'),
    key: 'apiKey',
    minWidth: 200,
    slot: 'apiKey'
  },
  {
    title: t('apiKeyManage.descriptionLabel'),
    key: 'description',
    minWidth: 80,
    ellipsis: true,
    tooltip: true
  },
  {
    title: t('apiKeyManage.createdTime'),
    key: 'createdTime',
    minWidth: 130,
    ellipsis: true,
    tooltip: true
  },
  {
    title: t('apiKeyManage.createBy'),
    key: 'createBy',
    minWidth: 100,
    ellipsis: true,
    tooltip: true
  },
  {
    title: t('apiKeyManage.action'),
    width: 150,
    fixed: 'right',
    slot: 'actions'
  }
])

const currentCode = computed(() => {
  const currentField = typeMap.find((item) => item.label === currentType.value)?.field
  if (!exampleCode.value || !currentField) return ''
  let value = exampleCode.value[currentField] ?? ''
  const endpoint = props.sessionObj.endpoint || '<MODEL_NAME>'
  value = value.replace(/<MODEL_NAME>/g, endpoint)
  value = value.replace(/<API_ENDPOINT>/g, smartRouteApiUrl.value)
  return value
})

const onGoApiKey = () => {
  const objectRoute = router.resolve({
    name: 'apiKeyManage',
    query: { poolId: route.query.poolId }
  })
  window.open(objectRoute.href, '_blank')
}

const orderTokenPlan = () => {
  const objectRoute = router.resolve({
    name: 'orderManage'
  })
  window.open(objectRoute.href, '_blank')
}

const onToggleEncript = (apiObj) => {
  apiObj.isEncript = !apiObj.isEncript
}

const onCopyApiKeyAction = async (row) => {
  try {
    const { cryptKey } = await import('@/utils/common')
    const { aesDecrypt } = await import('@/utils/rsaDecrypt.js')
    const decryKey = aesDecrypt(row.apiKey, cryptKey)
    if (decryKey) {
      await toClipboard(String(decryKey))
      proxy.$Message.success(t('smartRoute.common.copySuccess'))
    }
  } catch (error) {
    console.error('复制失败', error)
  }
}

const onFillApiKey = async (row) => {
  try {
    const { cryptKey } = await import('@/utils/common')
    const { aesDecrypt } = await import('@/utils/rsaDecrypt.js')
    const decryKey = aesDecrypt(row.apiKey, cryptKey)
    if (decryKey) {
      exampleCode.value = {
        apiExampleCurl: (props.isRuleMatch ? getRuleMatchCurlCode(t) : getCurlCode(t)).replace(/<API_KEY>/g, decryKey)
      }
      proxy.$Message.success(t('smartRoute.apiCallDrawer.fillSuccess'))
    }
  } catch (error) {
    console.error('填充失败', error)
  }
}

const handleCopyCode = async () => {
  try {
    await toClipboard(String(currentCode.value))
    proxy.$Message.success(t('smartRoute.common.copySuccess'))
  } catch (error) {
    console.error('复制失败', error)
  }
}

const handleCopyApiUrl = async () => {
  try {
    await toClipboard(smartRouteApiUrl.value)
    proxy.$Message.success(t('smartRoute.common.copySuccess'))
  } catch (error) {
    console.error('复制失败', error)
  }
}

const handleCopyEndpoint = async () => {
  try {
    await toClipboard(props.sessionObj.endpoint)
    proxy.$Message.success(t('smartRoute.common.copySuccess'))
  } catch (error) {
    console.error('复制失败', error)
  }
}

const handleQueryApiKeyList = async () => {
  try {
    const result = await queryApiKeyList(false)
    const previousRows = new Map(tableData.value.map((item) => [item.id, item]))
    tableData.value = (result || [])
      .filter((item) => item.creatorStatus !== 'DISABLED')
      .map((item) => ({ ...item, isEncript: previousRows.get(item.id)?.isEncript ?? true }))
  } catch (error) {
    console.error('获取 API Key 列表失败', error)
  }
}

const onCreateApiKey = () => {
  createApiKeyModalRef.value.modalVisible = true
}

const handleClose = () => {
  apiCallVisible.value = false
  window.parent.postMessage({ isShowMask: false })
}

watch(apiCallVisible, (visible) => window.parent.postMessage({ isShowMask: visible }))

watch(
  () => createApiKeyModalRef.value?.modalVisible,
  async (visible, previousVisible) => {
    if (previousVisible && !visible && apiCallVisible.value) {
      await nextTick()
      window.parent.postMessage({ isShowMask: true })
    }
  }
)

watch(
  labelList,
  (labels) => {
    currentType.value = labels.includes(currentType.value) ? currentType.value : labels[0] || 'Curl'
  },
  { immediate: true }
)

onMounted(handleQueryApiKeyList)

defineExpose({ apiCallVisible })
</script>

<style scoped lang="scss">
.api-call-wrapper {
  height: 100%;
}
.font-500 {
  font-family: 'PingFangSC', '苹方-简', sans-serif;
  font-weight: 500;
  font-size: 14px;
}
.tip-sub {
  margin-top: 4px;
}
.text-link {
  color: #1a6aff;
  cursor: pointer;
}
.api-card {
  padding: 10px 20px;
  background: #e8f0ff40;
  border-radius: 8px;
}
.api-key-card {
  margin-bottom: 12px;
}
.card-header {
  display: flex;
  align-items: center;
  gap: 8px;
}
.number {
  width: 28px;
  height: 28px;
  color: #1a6aff;
  font-size: 14px;
  line-height: 28px;
  text-align: center;
  background: #e8f0ffb3;
  border-radius: 50%;
}
.title {
  color: #1f1f21;
  font-weight: 500;
  font-size: 14px;
}
.api-expand-btn {
  margin-left: auto;
  cursor: pointer;
}
.card-content {
  padding: 12px 0 12px 20px;
}
.card-content-top {
  margin-top: 10px;
}
.content-tip {
  margin-bottom: 20px;
  color: #7d7e87;
  font-size: 12px;
}
.apikey-bottom-tip {
  display: flex;
  align-items: center;
  gap: 10px;
  color: #7d7e87;
  font-size: 14px;
}
.add-icon-circle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  vertical-align: middle;
  background: #e8f0ff;
  border-radius: 50%;
}
.api-key-style {
  display: inline-block;
  color: #1a6aff;
  font-size: 14px;
  cursor: pointer;
}
.code-editor-wrapper {
  position: relative;
}
.copy-icon {
  position: absolute;
  top: 20px;
  right: 20px;
  z-index: 2;
  width: 16px;
  height: 16px;
  cursor: pointer;
}
.code-mirror {
  :deep(.cm-editor) {
    height: 352px;
    overflow: hidden;
    color: #098658;
    background-color: #f8f9f9;
    border-radius: 8px;
    .cm-gutters {
      display: none;
    }
    .cm-activeLine {
      background-color: transparent;
    }
    .cm-line::selection {
      background-color: #b4d5fe !important;
    }
    .cm-content {
      flex-shrink: 1 !important;
      padding: 16px 20px 16px 16px;
      word-wrap: break-word;
      word-break: break-all;
      white-space: pre-wrap;
    }
  }
}
.api-url-wrapper {
  display: flex;
  gap: 8px;
  padding: 8px 12px 8px 8px;
  margin-top: 12px;
  font-size: 14px;
  background: #f6f7f9;
  border-radius: 4px;
}
.api-url-label {
  flex-shrink: 0;
}
.api-url-value {
  word-break: break-all;
}
.api-url-copy {
  width: 16px;
  height: 16px;
  margin-bottom: -2px;
  cursor: pointer;
}
:deep(.haloe-alert-info) {
  border: 1px solid rgb(117, 165, 255);
  border-radius: 10px;
  background: rgb(232, 240, 255);
  margin-bottom: 20px;
}
.language-tabs {
  :deep(.haloe-tabs-bar:not(.haloe-tabs-bar-vertical)) {
    border-bottom: none;
    margin-bottom: 0px;
  }
}
:deep(.haloe-btn-text > span) {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 14px;
}
@media (max-width: 1100px) {
  .apikey-bottom-tip {
    align-items: flex-start;
    flex-direction: column;
  }
}
</style>
