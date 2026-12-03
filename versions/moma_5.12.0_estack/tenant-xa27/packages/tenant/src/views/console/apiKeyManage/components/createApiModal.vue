<template>
  <e-modal
    width="620"
    v-model="modalVisible"
    :title="createdSecret ? $t('apiKeyManage.createSuccessTitle') : $t('apiKeyManage.createApiKey')"
    :mask-closable="false"
    :closable="!createdSecret"
    @on-cancel="onModalCancel"
    @on-visible-change="onVisibleChange"
  >
    <template v-if="createdSecret">
      <div class="created-secret">
        <e-alert show-icon>{{ $t('apiKeyManage.createdSecretTip') }}</e-alert>
        <label
          class="field-label"
          for="created-secret"
        >{{ $t('apiKeyManage.apiKey') }}</label>
        <div class="secret-row">
          <input
            id="created-secret"
            ref="secretField"
            class="secret-field mono"
            :value="createdSecret"
            readonly
            @focus="$event.target.select()"
          />
          <e-button
            type="primary"
            @click="onCopySecret"
          >
            {{ $t('apiKeyManage.copy') }}
          </e-button>
        </div>
      </div>
    </template>
    <template v-else>
    <div class="icp-alert">
      <e-icon
        type="info-circle-filled"
        color="#1A6AFF"
        size="15"
      />
      {{ $t('apiKeyManage.apiKeyMaxLimitTip', { max: maxApiKeyCount }) }}
    </div>
    <e-form
      :model="formData"
      :label-width="100"
      label-position="left"
      ref="createApiKeyModalRef"
      :rules="formDataValidate"
      @submit.prevent
    >
      <e-form-item
        :label="$t('apiKeyManage.name')"
        prop="name"
        style="margin-top: 20px"
      >
        <e-input
          v-model.trim="formData.name"
          :placeholder="$t('apiKeyManage.inputPlaceholder')"
          style="width: 240px"
        />
        <div class="tip xa-help">{{ $t('apiKeyManage.apiKeyNameRule') }}</div>
      </e-form-item>

      <e-form-item
        :label="$t('apiKeyManage.descriptionLabel')"
        prop="description"
        style="margin-top: 20px"
      >
        <e-input
          v-model.trim="formData.description"
          :placeholder="$t('apiKeyManage.inputPlaceholder')"
          :disabled="!!props.defaultDescription"
          type="textarea"
          :rows="4"
          maxlength="200"
          show-word-limit
          style="width: 300px"
        >
        </e-input>
      </e-form-item>
    </e-form>
    </template>

    <template #footer>
      <template v-if="createdSecret">
        <e-button
          type="primary"
          @click="onModalCancel"
          >{{ $t('common.close') }}</e-button
        >
      </template>
      <template v-else>
        <e-button @click="onModalCancel">{{ $t('common.cancel') }}</e-button>
        <e-button
          type="primary"
          @click="onModalOk"
          >{{ $t('apiKeyManage.confirmCreate') }}</e-button
        >
      </template>
    </template>
    <e-spin
      :show="loading"
      fix
    />
  </e-modal>
</template>
<script setup>
import { useAppConfig } from '@/utils/appConfig'
import { reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import dayjs from 'dayjs'
import useClipboard from 'vue-clipboard3'
import { useProxy } from '@/utils/vueApis'
import { cryptKey } from '@/utils/common'
import { safeDecryptApiKey } from '@/utils/rsaDecrypt.js'
import { createApiKey } from '@/api/apiKey'

const { t } = useI18n()
const emit = defineEmits(['refresh'])
const proxy = useProxy()
const { toClipboard } = useClipboard()

const maxApiKeyCount = useAppConfig()?.apikeymax ?? 100

const props = defineProps({
  defaultDescription: { type: String, default: '' }
})

const modalVisible = ref(false)
const createApiKeyModalRef = ref(null)
const loading = ref(false)
// 完整 API Key 只保存在当前弹窗内，关闭即清空，刷新或重新进入不可再获取。
const createdSecret = ref('')
const secretField = ref(null)
const formData = reactive({
  name: '',
  description: ''
})

const formDataValidate = {
  name: [
    { required: true, message: () => t('apiKeyManage.inputApiKeyName'), trigger: 'blur' },
    {
      pattern: /^[一-龥a-zA-Z0-9_-]{3,24}$/u,
      message: () => t('apiKeyManage.apiKeyNameRule'),
      trigger: 'blur'
    }
  ],
  description: [
    {
      validator: (rule, value, callback) => {
        if (!props.defaultDescription && value?.trim() === 'zxty') {
          callback(new Error(t('apiKeyManage.zxtyDescriptionNotAllowed')))
        } else {
          callback()
        }
      },
      trigger: 'blur'
    }
  ]
}

watch(
  () => modalVisible.value,
  (newValue) => {
    if (newValue) {
      createdSecret.value = ''
      createApiKeyModalRef.value?.resetFields()
      const currentDate = dayjs().format('YYYYMMDD')
      const random = Math.floor(10000 + Math.random() * 90000).toString()
      formData.name = `apikey-${currentDate}${random}`
      if (props.defaultDescription) {
        formData.description = props.defaultDescription
      }
    }
  }
)

const onModalCancel = () => {
  createdSecret.value = ''
  modalVisible.value = false
}

const onVisibleChange = (visible) => {
  if (!visible) createdSecret.value = ''
}

// 创建响应可能返回 AES 密文或明文；无法确认是完整 API Key 时不展示，避免把密文当 API Key 暴露。
const resolveCreatedSecret = (res) => {
  const candidates = [
    res?.apiKey,
    res?.secret,
    res?.secretKey,
    res?.key,
    res?.data?.apiKey,
    res?.data?.secret,
    res?.result?.apiKey,
    res?.result?.secret
  ]
  const value = candidates.find((item) => typeof item === 'string' && item)
  if (!value) return ''
  const secret = safeDecryptApiKey(value, cryptKey)
  if (!secret) return ''
  if (secret !== value) {
    return /^[\x21-\x7E]+$/.test(secret) ? secret : ''
  }
  return value.startsWith('sk') ? value : ''
}

const onCopySecret = async () => {
  if (!createdSecret.value) return
  try {
    await toClipboard(createdSecret.value)
    proxy.$Message.success(t('common.copySuccess'))
  } catch {
    secretField.value?.focus()
    secretField.value?.select()
    proxy.$Message.error(t('common.copyFailed'))
  }
}

const onModalOk = () => {
  createApiKeyModalRef.value?.validate((valid) => {
    if (valid) {
      loading.value = true
      createApiKey(formData)
        .then((res) => {
          if (res?.result) {
            proxy.$Message.success(t('apiKeyManage.addSuccess'))
            emit('refresh')
            const secret = resolveCreatedSecret(res)
            if (secret) {
              createdSecret.value = secret
            } else {
              onModalCancel()
            }
          }
        })
        .finally(() => {
          loading.value = false
        })
    }
  })
}

defineExpose({ modalVisible })
</script>
<style lang="scss" scoped>
.tip {
  line-height: 20px;
  color: #7d7e87;
  font-size: 12px;
}

.icp-alert {
  display: flex;
  align-items: center;
  gap: 6px;
  color: #3e3f43;
  font-size: 14px;
}

:deep(.haloe-input-word-count) {
  color: #7d7e87;
}

.created-secret {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.secret-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.secret-field {
  flex: 1 1 auto;
  min-width: 0;
  height: 32px;
  padding: 0 10px;
  border: 1px solid #dfe5f2;
  border-radius: 6px;
  background: #fafbff;
  color: #1f1f21;
  font-size: 13px;
}

.mono {
  font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace;
}
</style>
