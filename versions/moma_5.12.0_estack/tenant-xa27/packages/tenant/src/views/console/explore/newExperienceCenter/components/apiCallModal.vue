<template>
  <e-modal
    v-model="isModalVisible"
    :title="$t('explore.newExperienceCenter.apiCall')"
    width="700"
    transfer
    class-name="api-call-modal"
    :mask-closable="false"
    @on-visible-change="onVisibleChange"
  >
    <div class="inmfo-container">
      <!-- <div>
        <div
          class="info-item"
          style="align-items: flex-start"
        >
          <div
            class="label"
            :style="{ width: showWebSearch ? '200px' : '80px' }"
          >
            {{ $t('explore.newExperienceCenter.apiCallUrl') }}<span v-if="showWebSearch">{{ $t('explore.newExperienceCenter.webSearchOff') }}</span>
          </div>
          <div
            class="value"
            style="align-items: flex-start"
          >
            {{ apiUrl || '--' }}
            <e-icon
              type="copy"
              size="16"
              color="#1a6aff"
              style="cursor: pointer; margin-left: 5px; margin-top: 3px"
              v-if="apiUrl"
              @click="handleCopyApiUrl"
            />
          </div>
        </div>
        <e-tooltip
          :content="$t('explore.newExperienceCenter.webSearchApiTip')"
          placement="top"
          transfer
          :max-width="400"
        >
          <div
            class="info-item"
            v-if="showWebSearch"
            style="align-items: flex-start"
          >
            <div class="label">{{ $t('explore.newExperienceCenter.apiCallUrlWebSearch') }}</div>
            <div
              class="value"
              style="align-items: flex-start"
            >
              {{ webSearchUrl || '--' }}
              <e-icon
                type="copy"
                size="16"
                color="#1a6aff"
                style="cursor: pointer; margin-left: 5px; margin-top: 3px"
                v-if="webSearchUrl"
                @click="handleCopyWebSearchUrl"
              />
            </div>
          </div>
        </e-tooltip>
      </div> -->
      <div class="info-item">
        <div
          class="label"
          style="width: 80px"
        >
          API Key
        </div>
        <div
          class="value"
          v-if="apiKey"
        >
          <div
            class="click-item"
            @click="onGoApiKey"
            style="width: fit-content"
          >
            <span>{{ $t('explore.newExperienceCenter.goToGetApiKey') }} </span>
            <e-icon
              type="skip"
              style="vertical-align: baseline"
            >
            </e-icon>
          </div>
        </div>
        <div
          class="value"
          v-else
        >
          --
        </div>
      </div>
      <div class="info-item">
        <div
          class="label"
          style="width: 80px"
        >
          {{ $t('explore.newExperienceCenter.apiCall') }}
        </div>
      </div>
      <!-- <div class="code-item">
        <div class="label">{{ $t('explore.newExperienceCenter.exampleCode') }}</div>
        <div style="position: relative">
          <Codemirror
            :model-value="code"
            :style="{ marginTop: '12px', fontSize: '14px' }"
            :autofocus="true"
            :indent-with-tab="true"
            :tab-size="2"
            :scrollbar-style="null"
            :disabled="true"
            class="code-mirror"
          />
          <e-icon
            type="copy"
            size="16"
            color="#1a6aff"
            style="cursor: pointer; position: absolute; right: 15px; top: 5px"
            @click="handleCopyCode"
          />
        </div>
      </div> -->
    </div>
    <e-spin
      fix
      :show="loading"
    ></e-spin>
    <template #footer>
      <e-button
        @click="isModalVisible = false"
        type="primary"
        >{{ $t('explore.newExperienceCenter.close') }}</e-button
      >
    </template>
  </e-modal>
</template>
<script setup>
import { useAppConfig } from '@/utils/appConfig'
import { computed, ref, watch } from 'vue'
import { goApiKeyManagePage } from '@/utils/common'
import { useI18n } from 'vue-i18n'
import useClipboard from 'vue-clipboard3'
import { useProxy, useRoute, useRouter } from '@/utils/vueApis'
import { Codemirror } from 'vue-codemirror'
import { queryApiKey, resetApikey } from '@/api/experience'
import { curlCode, curlAudioCode, curlVisionCode } from '@/utils/apiCallCode.js'

const config = useAppConfig()
const route = useRoute()
const router = useRouter()
const proxy = useProxy()
const { toClipboard } = useClipboard()

const props = defineProps({
  apiUrl: {
    type: String,
    default: ''
  },
  showWebSearch: {
    type: Boolean,
    default: false
  },
  inferenceId: {
    type: String,
    default: ''
  },
  domainType: {
    type: String,
    default: 'TEXT'
  },
  apiExample: String
})

const apiKey = ref('')
const { t } = useI18n()
const isModalVisible = ref(false)
const viewApiKey = ref(false)
const loading = ref(false)
const codeTip = t('explore.newExperienceCenter.codeTipReplace')
const audioTip = t('explore.newExperienceCenter.audioTipReplace')
const visionTip = t('explore.newExperienceCenter.visionTipReplace')
const apiHelpUrl = computed(() => {
  return props.apiExample || '/estack/web/estack/help-view'
})
const openAPIhelper = () => {
  window.open(apiHelpUrl.value, '_blank')
}
const code = computed(() => {
  let result = codeTip
  switch (props.domainType) {
    case 'TEXT':
      result += props.apiExample
      break
    case 'SPEECH':
      result += audioTip + props.apiExample
      break
    case 'VISION':
      result += visionTip + props.apiExample
      break
    default:
      result += props.apiExample // 默认为文本 codeTip提示
      break
  }
  return result
})

const onGoApiKey = () => goApiKeyManagePage(router, route)
const handleCopy = () => {
  if (apiKey.value) {
    toClipboard(`${apiKey.value}`)
    proxy.$Message.success(t('explore.common.copySuccess'))
  }
}

const handleCopyApiUrl = () => {
  if (props.apiUrl) {
    toClipboard(`${props.apiUrl}`)
    proxy.$Message.success(t('explore.common.copySuccess'))
  }
}

const copyCode = computed(() => {
  return props.apiExample
})

const handleCopyCode = () => {
  toClipboard(`${copyCode.value}`)
  proxy.$Message.success(t('explore.common.copySuccess'))
}

const getApikey = async () => {
  loading.value = true
  const res = await queryApiKey()
  apiKey.value = res?.result
  loading.value = false
}

const onVisibleChange = async (val) => {
  if (val) {
    await getApikey()
  } else {
    viewApiKey.value = false
  }
}

const onResetApikey = () => {
  proxy.$Modal.confirm({
    okText: t('common.confirm'),
    title: t('explore.newExperienceCenter.confirmResetApiKey'),
    loading: true,
    cancelText: t('common.cancel'),
    onOk: () => {
      resetApikey()
        .then(async (res) => {
          if (res?.result) {
            proxy.$Message.success(t('explore.newExperienceCenter.resetSuccess'))
            proxy.$Modal.remove()
            await getApikey()
          } else {
            proxy.$Message.error(t('explore.newExperienceCenter.resetFailed'))
            proxy.$Modal.remove()
          }
        })
        .finally(() => {
          proxy.$Modal.cancelLoading()
        })
    }
  })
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
.api-call-modal {
  .haloe-modal .haloe-modal-content {
    .haloe-modal-footer {
      border: none;
    }
  }
}
</style>
<style scoped lang="scss">
.inmfo-container {
  padding: 0 30px;
  display: flex;
  flex-direction: column;
  gap: 20px;
  .info-item {
    padding: 20px 30px;
    display: flex;
    // background-color: #f6f7fb;
    gap: 20px;
    font-size: 14px;
    align-items: center;
    .label {
      color: rgb(31, 31, 33);
      width: 200px;
    }
    .value {
      color: #1f1f21;
      flex: 1;
      word-break: break-all;
      display: flex;
      align-items: center;
    }
    .helpclass {
      cursor: pointer;
      font-size: 14px;
      color: rgb(26, 106, 255);
    }
  }
  .code-item {
    padding: 20px 30px;
    background-color: #f6f7fb;
    color: #7d7e87;
    .code-mirror {
      :deep(.cm-editor) {
        border: 1px solid #cdd3e3;
        height: 280px;
        color: #098658;
        margin-top: 12px;
        overflow: hidden;
        border-radius: 4px;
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
          padding-right: 30px;
        }
      }
    }
  }
}
</style>
