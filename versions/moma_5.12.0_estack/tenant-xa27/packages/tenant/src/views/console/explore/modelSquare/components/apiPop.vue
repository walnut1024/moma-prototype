<template>
  <e-popconfirm
    :disabled="disabled"
    width="315"
    placement="bottom"
    :visible-arrow="false"
    trigger="hover"
    transfer
    @on-popper-show="onPopperShow"
    @on-popper-hide="onPopperHide"
  >
    <template #content>
      <div class="inmfo-container">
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
            <span v-show="!viewApiKey">
              ********************
              <e-icon
                style="cursor: pointer; margin-left: 5px"
                :type="viewApiKey ? 'display' : 'hide'"
                @click="viewApiKey = !viewApiKey"
              />
            </span>
            <span v-show="viewApiKey">
              {{ apiKey || '--' }}
              <e-icon
                style="cursor: pointer; margin-left: 5px"
                :type="viewApiKey ? 'display' : 'hide'"
                @click="viewApiKey = !viewApiKey"
              />
              <e-icon
                type="copy"
                size="16"
                color="#1a6aff"
                style="cursor: pointer; margin-left: 5px"
                @click="handleCopy"
              />
            </span>
          </div>
          <div
            class="value"
            v-else
          >
            --
          </div>
        </div>
        <div
          class="info-item"
          v-if="apiHelpUrl"
        >
          <e-divider style="margin: 12px 0" />
          <div class="value">
            <div
              class="helpclass"
              @click="openAPIhelper"
            >
              {{ $t('explore.modelSquare.apiCallGuide') }}
              <e-icon
                type="skip"
                size="14"
              ></e-icon>
            </div>
          </div>
        </div>
        <e-spin
          fix
          :show="loading"
        ></e-spin>
      </div>
    </template>
    <e-button
      :disabled="disabled"
      :no-border="noBorder"
      :type="type"
      style="margin-left: 8px"
      @click="onClickBtn($event)"
      >{{ btnText
      }}<e-icon
        type="chevron-down"
        style="margin-left: 8px; vertical-align: baseline"
      >
      </e-icon
    ></e-button>
  </e-popconfirm>
</template>

<script setup>
import { computed, ref, nextTick } from 'vue'
import { useI18n } from 'vue-i18n'
import useClipboard from 'vue-clipboard3'
import { useProxy } from '@/utils/vueApis'
import { queryApiKey } from '@/api/experience'

const { t } = useI18n()
const proxy = useProxy()
const { toClipboard } = useClipboard()

const props = defineProps({
  modelItem: Object,
  btnText: String,
  type: String,
  noBorder: {
    type: Boolean,
    default: false
  },
  disabled: {
    type: Boolean,
    default: false
  }
})
const apiKey = ref('')
const viewApiKey = ref(false)
const loading = ref(false)
const apiHelpUrl = computed(() => {
  return props.modelItem?.apiExample
})
const openAPIhelper = () => {
  window.open(apiHelpUrl.value, '_blank')
}

const handleCopy = () => {
  if (apiKey.value) {
    toClipboard(`${apiKey.value}`)
    proxy.$Message.success(t('explore.common.copySuccess'))
  }
}

const getApikey = async () => {
  loading.value = true
  const res = await queryApiKey()
  apiKey.value = res?.result
  loading.value = false
}

const onPopperShow = async () => {
  await getApikey()
}

const onPopperHide = () => {
  viewApiKey.value = false
}

const onClickBtn = (event) => {
  event.stopPropagation()
}
</script>

<style scoped lang="scss">
.pop-content {
  width: 100%;
  max-height: 390px;
  overflow-y: auto;
}
:deep(.haloe-btn-text) {
  padding: 0 !important;
  margin-left: 0 !important;
  vertical-align: baseline;
  height: 20px;
}
.inmfo-container {
  padding: 12px 8px;
  display: flex;
  flex-direction: column;
  .info-item {
    display: flex;
    font-size: 14px;
    flex-direction: column;
    gap: 10px;
    .label {
      color: rgb(62, 63, 67);
      font-weight: 500;
    }
    .value {
      display: inline-block;
      word-wrap: break-word;
      word-break: break-all;
      white-space: normal;
      span {
        display: inline-block;
      }
    }
    .helpclass {
      cursor: pointer;
      font-size: 14px;
      color: rgb(26, 106, 255);
    }
  }
}
</style>
