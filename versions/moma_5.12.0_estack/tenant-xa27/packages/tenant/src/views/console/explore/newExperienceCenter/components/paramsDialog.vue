<template>
  <e-drawer
    v-model="operationVisible"
    :title="$t('explore.newExperienceCenter.paramsConfigTitle')"
    width="620"
    @on-close="handleClose"
    class-name="params-drawer"
    :mask-closable="false"
  >
    <div class="header-bar">
      <img src="@/assets/img/experience/header-bar.svg" />
      <span>{{ $t('explore.newExperienceCenter.paramsConfigTitle') }}</span>
      <button v-if="apiHelpUrl" class="api-style" type="button" @click="onGoApi">API 文档 <e-icon type="skip" /></button>

      <div
        class="restore"
        @click="onReset"
      >
        <e-icon type="refresh"> </e-icon>
        {{ $t('explore.newExperienceCenter.reset') }}
      </div>
    </div>

    <e-form
      :model="formItem"
      :label-width="110"
      label-position="top"
    >
      <e-formItem prop="systemPrompt"
        ><template #label>
          System Prompt
          <e-tooltip
            placement="top"
            max-width="300"
          >
            <e-icon
              type="help-circle"
              style="cursor: pointer"
            >
            </e-icon>
            <template #content> {{ $t('explore.newExperienceCenter.systemRoleTip') }} </template>
          </e-tooltip>
        </template>
        <e-input
          ref="inputRef"
          :placeholder="placeholderContent"
          v-model="formItem.systemPrompt"
          :autosize="{ minRows: 5 }"
          type="textarea"
          maxlength="8000"
        ></e-input>
        <div class="system-prompt-actions">
          <button class="pre-prompt" type="button" @click="fillPrompt">{{ $t('explore.newExperienceCenter.expertPrompt') }}</button>
          <span class="prompt-count">{{ formItem.systemPrompt?.length || 0 }}/8000</span>
        </div>
      </e-formItem>
      <e-formItem prop="temperature"
        ><template #label>
          temperature
          <e-tooltip
            placement="top"
            max-width="320"
          >
            <e-icon
              type="help-circle"
              style="cursor: pointer"
            >
            </e-icon>
            <template #content>
              <ul>
                <li>{{ $t('explore.newExperienceCenter.temperatureTip') }}</li>
                <li>{{ $t('explore.newExperienceCenter.temperatureTip2') }}</li>
              </ul>
            </template>
          </e-tooltip>
        </template>
        <div class="content-type">
          <e-row
            align="middle"
            justify="space-between"
          >
            <e-col span="23">
              <input
                type="range"
                class="parameter-slider"
                aria-label="temperature"
                v-model.number="formItem.temperature"
                :max="2"
                :min="0.001"
                :step="0.001"
                :style="{ '--progress': (formItem.temperature / 2) * 100 + '%' }"
              />
            </e-col>
            <e-col
              span="1"
              push="3"
            >
              <e-input-number
                v-model="formItem.temperature"
                :max="2"
                :min="0.001"
                :step="0.001"
                :precision="3"
              />
            </e-col>
          </e-row>
        </div>
      </e-formItem>
      <e-formItem prop="top_p">
        <template #label>
          top_p
          <e-tooltip
            placement="top"
            max-width="300"
          >
            <e-icon
              type="help-circle"
              style="cursor: pointer"
            >
            </e-icon>
            <template #content>
              <ul>
                <li>
                  {{ $t('explore.newExperienceCenter.topPTip') }}
                </li>
                <li>{{ $t('explore.newExperienceCenter.topPTip2') }}</li>
              </ul>
            </template>
          </e-tooltip>
        </template>
        <div class="content-type">
          <e-row
            align="middle"
            justify="space-between"
          >
            <e-col span="23">
              <input
                type="range"
                class="parameter-slider"
                aria-label="top_p"
                v-model.number="formItem.top_p"
                :max="1"
                :min="0.001"
                :step="0.001"
                :style="{ '--progress': (formItem.top_p / 1) * 100 + '%' }"
              />
            </e-col>
            <e-col
              span="1"
              push="3"
            >
              <e-input-number
                v-model="formItem.top_p"
                :min="0.001"
                :max="1"
                :step="0.001"
                :precision="3"
              />
            </e-col>
          </e-row>
        </div>
      </e-formItem>
      <e-formItem v-if="maxTokensUplimit" prop="max_tokens"
        ><template #label>
          max_tokens
          <e-tooltip
            placement="top"
            max-width="300"
          >
            <e-icon
              type="help-circle"
              style="cursor: pointer"
            >
            </e-icon>
            <template #content> {{ $t('explore.newExperienceCenter.maxTokensTip') }} {{ $t('explore.newExperienceCenter.maxTokensTip2') }} </template>
          </e-tooltip>
        </template>
        <div class="content-type">
          <e-row
            align="middle"
            justify="space-between"
          >
            <e-col span="23">
              <input
                type="range"
                class="parameter-slider"
                aria-label="max_tokens"
                v-model.number="formItem.max_tokens"
                :step="1"
                :min="1"
                :max="maxTokensUplimit"
                :style="{ '--progress': (formItem.max_tokens / maxTokensUplimit) * 100 + '%' }"
              />
            </e-col>
            <e-col
              span="1"
              push="3"
            >
              <e-input-number
                v-model="formItem.max_tokens"
                :min="1"
                :max="maxTokensUplimit"
                :step="1"
                :precision="0"
              />
            </e-col>
          </e-row>
        </div>
      </e-formItem>
    </e-form>
    <div v-show="apiEnabled">
      <div class="header-bar">
        <img src="@/assets/img/experience/header-bar.svg" />
        <span>{{ $t('explore.newExperienceCenter.exampleCode') }}</span>
        <div
          class="copy-style"
          @click="handleCopyCode"
        >
          <img
            :src="copyValue"
            @mouseover="handleMouseOver"
            @mouseout="handleMouseOut"
          />
        </div>
      </div>
      <div class="code-header">
        <e-dropdown
          trigger="click"
          @on-click="onCheckType"
          transfer
        >
          <div
            class="select-btn"
            @click="toggleVisible"
          >
            <img
              :src="arrowIcon"
              :alt="$t('explore.newExperienceCenter.expand')"
              class="arrow-icon"
            />
            <div class="text">{{ currentType }}</div>
          </div>
          <template #list>
            <e-dropdown-menu style="max-width: 240px">
              <e-dropdown-item
                v-for="type in codeTypeList"
                :key="type"
                :name="type"
              >
                {{ type }}</e-dropdown-item
              >
            </e-dropdown-menu>
          </template>
        </e-dropdown>
      </div>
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
    </div>
    <div
      v-if="requestUrl"
      class="api-url-wrapper"
    >
      <span class="api-url-label">{{ $t('explore.newExperienceCenter.paramsDialogRequestUrl') }}</span>
      <span class="api-url-value">
        {{ requestUrl }}
        <img
          style="height: 16px; width: 16px; margin-bottom: -2px"
          :src="apiUrlCopyIcon"
          @mouseover="handleApiUrlMouseOver"
          @mouseout="handleApiUrlMouseOut"
          @click.stop="handleCopyApiUrl"
        />
      </span>
    </div>
    <div class="footer">
      <e-button
        @click="handleClose"
        type="default"
        style="margin-right: 20px"
        >{{ $t('explore.newExperienceCenter.cancel') }}</e-button
      >
      <e-button
        @click="handleOk"
        type="primary"
        >{{ $t('explore.newExperienceCenter.confirm') }}</e-button
      >
    </div>
  </e-drawer>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import FormLabelTooltip from './FormLabelTooltip.vue'
import { Codemirror } from 'vue-codemirror'
import arrowDownIcon from '@/assets/img/experience/arrowDown.svg'
import arrowUpIcon from '@/assets/img/experience/arrowUp.svg'
import useClipboard from 'vue-clipboard3'
import { useProxy } from '@/utils/vueApis'
import copyIcon from '@/assets/img/experience/newCopy.svg'
import copyIconHover from '@/assets/img/experience/newCopyHover.svg'
import { pythonParamCode, javaParamCode, goParamCode } from '@/utils/apiCallCode.js'

const props = defineProps({
  apiExample: String,
  modelId: String,
  maxTokensUplimit: Number,
  isApiCallEnabled: Boolean,
  requestUrl: String
})
const apiHelpUrl = computed(() => {
  return props.apiExample
})
const apiEnabled = computed(() => {
  return props.isApiCallEnabled
})
const emit = defineEmits(['okParams', 'lastParams'])
const { t } = useI18n()
const proxy = useProxy()
const { toClipboard } = useClipboard()
const operationVisible = ref(false)
const placeholderContent = computed(() => t('explore.newExperienceCenter.systemPromptPlaceholder'))
const formItem = reactive({
  systemPrompt: '',
  max_tokens: props.maxTokensUplimit,
  top_p: 0.9,
  temperature: 0.7,
  token_limit: props.maxTokensUplimit
})
const copyValue = ref(copyIcon)
const apiUrlCopyIcon = ref(copyIcon)
const handleMouseOver = () => {
  copyValue.value = copyIconHover
}
const handleMouseOut = () => {
  copyValue.value = copyIcon
}
const handleApiUrlMouseOver = () => {
  apiUrlCopyIcon.value = copyIconHover
}
const handleApiUrlMouseOut = () => {
  apiUrlCopyIcon.value = copyIcon
}
const handleCopyApiUrl = () => {
  toClipboard(props.requestUrl)
  proxy.$Message.success(t('explore.common.copySuccess'))
}
const codeTypeList = ['Python', 'Java', 'Golang']
const currentType = ref('Python')
const dropdownVisible = ref(false)
const arrowIcon = ref(arrowDownIcon)
const toggleVisible = () => {
  dropdownVisible.value = !dropdownVisible.value
  arrowIcon.value = dropdownVisible.value ? arrowUpIcon : arrowDownIcon
}
const onCheckType = (value) => {
  currentType.value = value
}
const onGoApi = () => {
  window.open(`${apiHelpUrl.value}`, '_blank')
}
const fillPrompt = () => {
  formItem.systemPrompt = t('explore.newExperienceCenter.expertPrompt')
}
const escapeCodeString = value => JSON.stringify(String(value || '')).slice(1, -1)
const code = computed(() => {
  const templates = { Python: pythonParamCode, Java: javaParamCode, Golang: goParamCode }
  const template = templates[currentType.value] || ''
  return (props.maxTokensUplimit ? template : template.replace(/^.*formitem\.max_tokens.*\n?/gm, ''))
    .replace(/formitem\.max_tokens/g, () => String(formItem.max_tokens))
    .replace(/formitem\.temperature/g, () => String(formItem.temperature))
    .replace(/formitem\.top_p/g, () => String(formItem.top_p))
    .replace(/xxxxxxxx\/v1\/chat\/completions/g, () => escapeCodeString(props.requestUrl || '<YOUR_API_URL>'))
    .replace(/\bmodelname\b/g, () => escapeCodeString(props.modelId || '<MODEL_ID>'))
    .replace(/formitem\.system_prompt/g, () => escapeCodeString(formItem.systemPrompt))
})
const resetInputValue = (val) => {
  return val < 0.001 ? 0.001 : val
}
const resetTokensValue = (val) => {
  return val < 1 ? 1 : val
}
const handleClose = () => {
  emit('lastParams')
  operationVisible.value = false
  window.parent.postMessage({ isShowMask: false })
}
const handleOk = () => {
  emit('okParams')
  operationVisible.value = false
  window.parent.postMessage({ isShowMask: false })
}
const handleCopyCode = () => {
  toClipboard(`${code.value}`)
  proxy.$Message.success(t('explore.common.copySuccess'))
}
const onReset = () => {
  formItem.systemPrompt = ''
  formItem.max_tokens = props.maxTokensUplimit
  formItem.temperature = 0.7
  formItem.top_p = 0.9
}

onMounted(() => {
  formItem.systemPrompt = ''
  formItem.max_tokens = props.maxTokensUplimit
  formItem.temperature = 0.7
  formItem.top_p = 0.9
})
defineExpose({
  operationVisible,
  formItem,
  onReset
})
</script>
<style scoped lang="scss">
.header-bar {
  position: relative;
  height: 22px;
  font-size: 14px;
  display: flex;
  margin-bottom: 20px;
  span {
    margin-left: 10px;
  }
  .copy-style {
    cursor: pointer;
    position: absolute;
    right: 15px;
    top: 50px;
    z-index: 2;
  }
}
.system-prompt-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  margin-top: 8px;
}
.pre-prompt {
  padding: 4px 12px;
  background: #f5f8ff;
  border: 1px solid #cdd3e3;
  border-radius: 16px;
  color: #3e3f43;
  font: inherit;
  cursor: pointer;
}
.prompt-count {
  color: #7d7e87;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
:deep(.haloe-tooltip-popper) {
  border-radius: 4px !important;
}
:deep(.haloe-tooltip-content .haloe-tooltip-inner) {
  li::before {
    content: '•';
    margin-right: 5px;
  }
}
.api-style {
  cursor: pointer;
  margin-left: 10px;
  border: 0;
  background: transparent;
  font-size: 14px;
  color: rgb(26, 106, 255);
}
.text {
  font-size: 14px;
  color: rgb(3, 10, 28);
}
.restore {
  cursor: pointer;
  height: 34px;
  padding: 6px 16px;
  margin-left: auto;
  background-color: rgb(239, 241, 247);
  &:hover {
    color: rgb(26, 106, 255);
  }
}

.content-type {
  width: 430px;
  display: inline-block;
}
.code-header {
  cursor: pointer;
  position: relative;
  left: 1px;
  width: 99.5%;
  height: 36px;
  z-index: 1;
  background-color: #f5f5f5;
  border-top-right-radius: 8px;
  border-top-left-radius: 8px;
  border-bottom-right-radius: 0px;
  border-bottom-left-radius: 0px;
}
.select-btn {
  display: flex;
  gap: 15px;
  cursor: pointer;
  width: 100px;
  margin: 5px 10px;
  color: rgb(3, 10, 28);
  font-size: 14px;
  z-index: 1;
}
.code-mirror {
  :deep(.cm-editor) {
    border: 1px solid #cdd3e3;
    height: 400px;
    color: #098658;
    margin-top: -37px;
    padding-top: 36px;
    overflow: hidden;
    border-radius: 8px;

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

.footer {
  z-index: 10;
  width: 620px;
  padding: 10px 16px;
  position: fixed;
  bottom: 0;
  right: 0;
  background-color: #fff;
  text-align: right;
}
.title {
  font-weight: 400;
  font-size: 16px;
  padding: 5px;
}
ul {
  list-style-type: none;
  padding: 0;
  margin: 0;
}
:deep(.haloe-form) {
  margin-top: 16px;
}
:deep(.haloe-form-item-label) {
  color: rgb(31, 31, 33);
  font-size: 14px;
  font-weight: 500;
}
:deep(.haloe-form-item-label) {
  color: rgb(31, 31, 33);
  font-size: 14px;
  margin-left: 0px !important;
}
:deep(.haloe-form-item-content) {
  margin-left: 0px !important;
}
:deep(textarea.haloe-input) {
  height: 100px;
  color: rgb(125, 126, 135);
  font-size: 14px;
}
.parameter-slider {
  appearance: none;
  display: block;
  width: 100%;
  height: 28px;
  margin: 0;
  cursor: pointer;
  background: linear-gradient(to right, #1a6aff var(--progress), #eff1f7 var(--progress)) center / 100% 6px no-repeat;

  @mixin knob {
    box-sizing: border-box;
    border: 2px solid #1a6aff;
    border-radius: 50%;
    background: #fff;
    width: 12px;
    height: 12px;
  }
  &::-webkit-slider-thumb { appearance: none; @include knob; }
  &::-moz-range-thumb { @include knob; }
  &:focus-visible { outline: 2px solid #1a6aff; outline-offset: 2px; }
}
:deep(.haloe-input-number .haloe-input-number-large) {
  width: 500px;
}
:deep(.haloe-dropdown-menu) {
  z-index: 100;
}
:deep(.el-input-number) {
  width: 80px;
  .el-input-number__decrease,
  .el-input-number__increase {
    background: #fff;
  }
  .el-input {
    // 修改orderHeader.css引入的样式影响
    .el-input__wrapper {
      padding-left: 7px;
      padding-right: 7px;
    }
    .el-input__inner {
      padding-left: 0;
      padding-right: 32px;
    }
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
  margin-bottom: 40px;
  font-size: 14px;
  .api-url-label {
    flex-shrink: 0;
  }
  .api-url-value {
    word-break: break-all;
  }
}
</style>
