<template>
  <e-modal
    v-model="showEditApiKeyModal"
    :title="isEdit ? $t('orderManage.editApiKeyModal.editTitle') : $t('orderManage.editApiKeyModal.createTitle')"
    width="620"
    :closable="false"
    :mask-closable="false"
  >
    <section v-if="createdKeys.length" aria-label="密钥交接">
      <e-alert show-icon>{{ $t('apiKeyManage.createdSecretTip') }}</e-alert>
      <div v-for="item in createdKeys" :key="item.id" class="inline-item">
        <span>{{ item.name }}</span>
        <code>{{ item.secret }}</code>
        <e-button type="text" @click="copySecret(item.secret)">{{ $t('apiKeyManage.copy') }}</e-button>
      </div>
    </section>
    <e-form v-else
      ref="apiKeyFormRef"
      :model="apiKeyForm"
      :rules="apiKeyFormRules"
      :label-width="135"
      label-position="left"
    >
      <e-form-item
        :label="$t('orderManage.editApiKeyModal.reuseKey')"
        prop="copyExistedKey"
      >
        <div class="inline-item">
          <e-radio-group v-model="apiKeyForm.copyExistedKey">
            <e-radio :label="false">{{ $t('orderManage.editApiKeyModal.noReuse') }}</e-radio>
            <e-radio :label="true">{{ $t('orderManage.editApiKeyModal.reuse') }}</e-radio>
          </e-radio-group>
          <e-select
            v-if="apiKeyForm.copyExistedKey === true"
            v-model="apiKeyForm.copyedKey"
            @on-change="handleKeyChange"
            style="width: 250px"
          >
            <e-option
              v-for="item in allApikeyList"
              :key="item.id"
              :value="item.id"
            >
              {{ item.name }}
            </e-option>
          </e-select>
        </div>
      </e-form-item>
      <e-form-item
        required
        prop="apiKeyName"
        :default-tips="$t('orderManage.editApiKeyModal.keyNameRule')"
        class="api-key-name-item"
      >
        <template #label>
          <span style="margin-right: 5px">{{ $t('orderManage.editApiKeyModal.keyName') }}</span>
          <e-tooltip
            max-width="300"
            placement="top"
            transfer
            :content="$t('orderManage.editApiKeyModal.createCountTip')"
          >
            <e-icon
              type="help-circle"
              size="14"
            />
          </e-tooltip>
        </template>
        <e-input v-model="apiKeyForm.apiKeyName"></e-input>
      </e-form-item>
      <e-form-item
        v-if="!isEdit"
        :label="$t('orderManage.editApiKeyModal.createCount')"
        required
        prop="keyNumber"
      >
        <e-input-number
          :min="1"
          :max="20"
          :precision="0"
          v-model="apiKeyForm.keyNumber"
          style="width: 420px"
        >
        </e-input-number>
      </e-form-item>
      <e-form-item
        required
        prop="tokens"
      >
        <template #label>
          <span style="margin-right: 5px">{{ $t('orderManage.editApiKeyModal.tokensAmount') }}</span>
          <e-tooltip
            max-width="300"
            placement="top"
            transfer
            :content="$t('orderManage.editApiKeyModal.tokensAmountTip')"
          >
            <e-icon
              type="help-circle"
              size="14"
            />
          </e-tooltip>
        </template>
        <e-input-number
          :min="1"
          :max="5000000000"
          :precision="0"
          v-model="apiKeyForm.tokens"
          style="width: 420px"
        >
        </e-input-number>
      </e-form-item>
    </e-form>
    <template #footer>
      <e-button v-if="createdKeys.length" type="primary" @click="onApiKeyCancel">{{ $t('common.confirm') }}</e-button>
      <div v-else class="button-wrap">
        <e-button
          type="secondary"
          no-border
          :disabled="apiKeyModalLoding"
          @click="onApiKeyCancel"
          >{{ $t('common.cancel') }}</e-button
        >
        <e-button
          type="primary"
          :loading="apiKeyModalLoding"
          @click="onApiKeyOk"
          >{{ isEdit ? $t('common.save') : $t('apiKeyManage.confirmCreate') }}</e-button
        >
      </div>
    </template>
    <e-spin
      :show="modalLoading"
      fix
    ></e-spin>
  </e-modal>
</template>
<script setup>
import { ref, watch, reactive } from 'vue'
import { useI18n } from 'vue-i18n'
import { createApiKey, editApiKey, queryAllApiKey } from '@/api/newOrder'
import { useRoute } from 'vue-router'
import { useProxy } from '@/utils/vueApis.js'

const { t } = useI18n()
const emits = defineEmits(['editSuccess'])

const route = useRoute()
const proxy = useProxy()

const showEditApiKeyModal = ref(false)
const createdKeys = ref([])
watch(showEditApiKeyModal, visible => { if (!visible) createdKeys.value = [] })
const modalLoading = ref(false)
const isEdit = ref(false)
const currentApiKeyId = ref(null)
const apiKeyFormRef = ref()
const apiKeyForm = reactive({
  copyExistedKey: false,
  copyedKey: null,
  apiKeyName: '',
  keyNumber: null,
  tokens: null
})
const apiKeyFormRules = {
  apiKeyName: [
    {
      required: true,
      message: () => t('orderManage.editApiKeyModal.inputKeyName'),
      trigger: 'change'
    },
    {
      pattern: /^(?!_)[a-zA-Z0-9\u4e00-\u9fa5][a-zA-Z0-9\u4e00-\u9fa5_-]{1,19}$/,
      message: () => t('orderManage.editApiKeyModal.inputAppName'),
      trigger: 'blur'
    }
  ],
  keyNumber: [{ required: true, message: () => t('orderManage.editApiKeyModal.inputKeyCount'), trigger: 'change', type: 'number' }],
  tokens: [
    {
      required: true,
      message: () => t('orderManage.editApiKeyModal.inputTokensCount'),
      trigger: 'change',
      type: 'number'
    }
  ]
}
const apiKeyModalLoding = ref(false)
const modelList = ref(['min-max-2.5', 'glm-5.1'])
const allApikeyList = ref([])

const handleKeyChange = (id) => {
  const item = allApikeyList.value.find((item) => item.id === id)
  if (item) {
    apiKeyForm.tokens = item.maxTokens
  }
}

const onApiKeyCancel = () => {
  createdKeys.value = []
  apiKeyFormRef.value?.resetFields()
  showEditApiKeyModal.value = false
}

const copySecret = async secret => {
  try {
    await navigator.clipboard.writeText(secret)
    proxy.$Message.success(t('common.copySuccess'))
  } catch {
    proxy.$Message.error(t('common.copyFailed'))
  }
}

const onApiKeyOk = () => {
  apiKeyFormRef.value.validate((valid) => {
    if (valid) {
      if (isEdit.value) {
        apiKeyModalLoding.value = true
        editApiKey({
          id: currentApiKeyId.value,
          name: apiKeyForm.apiKeyName,
          maxTokens: apiKeyForm.tokens
        })
          .then((res) => {
            if (res) {
              proxy.$Message.success(t('orderManage.editApiKeyModal.editSuccess'))
              emits('editSuccess')
              apiKeyFormRef.value.resetFields()
              showEditApiKeyModal.value = false
            } else {
              proxy.$Message.error(t('orderManage.editApiKeyModal.editFailed'))
            }
          })
          .finally(() => {
            apiKeyModalLoding.value = false
          })
      } else {
        apiKeyModalLoding.value = true
        createApiKey({
          instanceId: route.query.instanceId,
          name: apiKeyForm.apiKeyName,
          type: 'REGULAR',
          maxTokens: apiKeyForm.tokens,
          count: apiKeyForm.keyNumber
        })
          .then((result) => {
            proxy.$Message.success(t('common.createSuccess'))
            emits('editSuccess')
            apiKeyFormRef.value.resetFields()
            createdKeys.value = result.secrets || []
            if (!createdKeys.value.length) showEditApiKeyModal.value = false
          })
          .finally(() => {
            apiKeyModalLoding.value = false
          })
      }
    }
  })
}

const getAllApikeyList = () => {
  queryAllApiKey(route.query.instanceId).then((res) => {
    allApikeyList.value = res || []
  })
}

watch(
  () => showEditApiKeyModal.value,
  () => {
    window.parent.postMessage({ isShowMask: showEditApiKeyModal.value })
  }
)

defineExpose({ showEditApiKeyModal, isEdit, currentApiKeyId, apiKeyForm, getAllApikeyList })
</script>
<style lang="scss" scoped>
.inline-item {
  display: flex;
  align-items: center;
}
// 英文态命名规则提示较长，放开换行避免溢出（老仓库 d159d90d 同款适配）
.api-key-name-item {
  margin-bottom: 10px;
  :deep(.haloe-form-item-default-tip) {
    position: relative;
    line-height: 18px;
    white-space: normal;
    word-break: break-word;
  }
}
</style>
