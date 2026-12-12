<template>
  <div class="route-container">
    <div class="header">
      <div class="title">{{ $t('smartRoute.strategy.balanced.title') }}</div>
      <div class="desc">{{ $t('smartRoute.strategy.balanced.desc') }}</div>
    </div>
    <e-form
      ref="formRef"
      :model="form"
      :rules="formRules"
      label-position="left"
      :label-width="100"
      @submit.prevent
    >
      <div class="sub-header">
        <div class="sub-title">
          <div class="border"></div>
          {{ $t('smartRoute.list.routeId') }}
        </div>
        <div class="sub-desc">| {{ $t('smartRoute.list.routeIdDesc') }}</div>
      </div>
      <e-form-item
        :label="$t('smartRoute.strategyEdit.idNumber')"
        prop="name"
      >
        <e-input
          v-model="form.name"
          maxlength="50"
          disabled
          style="width: 260px"
        />
      </e-form-item>

      <div class="sub-header">
        <div class="sub-title">
          <div class="border"></div>
          {{ $t('smartRoute.list.model') }}
        </div>
        <div class="sub-desc">| {{ $t('smartRoute.list.modelDesc') }}</div>
      </div>
      <e-form-item
        :label="$t('smartRoute.list.modelSelect')"
        prop="selectedModels"
      >
        <div class="models-container">
          <div class="models-header">
            <e-checkbox
              :indeterminate="indeterminate"
              v-model="selectAll"
              @click.prevent="handleSelectAll"
              :label="$t('smartRoute.common.allSelect')"
            />
            <span class="models-count">
              {{ $t('smartRoute.common.selected', { count: form.selectedModels.length, total: models.length }) }}
            </span>
            <div
              class="refresh"
              @click="fetchModels"
            >
              <e-icon
                type="refresh"
                size="16"
              >
              </e-icon>
            </div>
          </div>
          <div
            class="models-list scroll-wrapper"
            :class="{ 'is-loading': modelsLoading }"
          >
            <e-spin
              v-if="modelsLoading"
              size="large"
            />
            <e-checkbox-group
              v-else
              style="width: 100%"
              v-model="form.selectedModels"
              @on-change="checkAllGroupChange"
            >
              <div class="models-grid">
                <div
                  class="model-item"
                  v-for="model in models"
                  :key="model.name"
                >
                  <e-checkbox
                    :label="model.value"
                    :disabled="!model.subscribed"
                  >
                    <span class="model-name">{{ model.name }}</span>
                    <span style="line-height: 20px">
                      <e-tag
                        v-if="model.subscribed"
                        color="success"
                        dark
                        >{{ $t('smartRoute.common.opened') }}</e-tag
                      >
                      <e-tag
                        v-else
                        dark
                        >{{ $t('smartRoute.common.modelTagUnavailable') }}</e-tag
                      >
                    </span>
                  </e-checkbox>
                </div>
              </div>
            </e-checkbox-group>
          </div>
        </div>
        <div class="models-note">
          <span>
            <span class="notice-tip warn-tag">{{ $t('smartRoute.list.modelNote') }}</span>
            {{ $t('smartRoute.list.modelNoteContent') }}
            <span
              class="models-note-link"
              @click="goOrderManageLink"
            >
              {{ $t('smartRoute.common.subscribe') }}
            </span>
            {{ $t('smartRoute.list.modelNoteEnd') }}
          </span>
        </div>
      </e-form-item>

      <e-form-item
        :label="$t('smartRoute.strategyEdit.defaultModel')"
        prop="defaultModel"
      >
        <e-select
          v-model="form.defaultModel"
          :disabled="form.selectedModels.length === 0"
          :placeholder="$t('smartRoute.strategyEdit.defaultModelPlaceholder')"
          style="width: 260px"
          clearable
        >
          <e-option
            v-for="model in selectedModelOptions"
            :key="model.name"
            :value="model.name"
            :label="model.name"
          />
        </e-select>
        <div class="models-note">
          <span>
            <span class="notice-tip warn-tag">{{ $t('smartRoute.list.modelNote') }}</span>
            {{ $t('smartRoute.strategyEdit.defaultModelNote') }}
          </span>
        </div>
      </e-form-item>
      <div class="sub-header">
        <div class="sub-title">
          <div class="border"></div>
          {{ $t('smartRoute.strategyEdit.agreementSection') }}
        </div>
      </div>
      <e-form-item
        :label="$t('smartRoute.strategyEdit.serviceAgreement')"
        prop="agreedToTerms"
      >
        <div class="footer-terms">
          <e-checkbox v-model="form.agreedToTerms"> {{ $t('smartRoute.common.iHaveReadAgreed') }} </e-checkbox>
          <span
            class="terms-link"
            @click="onTo('ecloudPro')"
            >{{ $t('smartRoute.common.ecloudAgreement') }}</span
          >
          、
          <span
            class="terms-link"
            @click="onTo('massServ')"
            >{{ momaDeclarationText }}</span
          >
          <!-- 、
          <span
            class="terms-link"
            @click="onTo('serviceLevel')"
            >{{ $t('smartRoute.common.ecloudDeclaration') }}</span
          > -->
        </div>
      </e-form-item>
    </e-form>
    <div class="footer-btn">
      <e-button @click="handleCancel">{{ $t('smartRoute.common.back') }}</e-button>
      <e-button
        type="primary"
        :loading="buttonLoading"
        :disabled="!canSave"
        @click="handleSave"
        >{{ routeNeedsApproval ? '提交审批' : $t('smartRoute.strategyEdit.saveAndEffect') }}</e-button
      >
    </div>
  </div>
</template>

<script setup>
import { pageUrl } from '@moma/shared'
import { opLink } from '@/utils/opLink'
import { useAppConfig } from '@/utils/appConfig'
import { ref, reactive, onMounted, computed, watch, nextTick } from 'vue'
import { useProxy } from '@/utils/vueApis'
import { getSmartRouteModelList, getSmartRouteCurrentConfig, saveSmartRouteConfig } from '@/api/smartRoute'
import { queryTokenRemain, queryExperienceStatus } from '@/api/experience'
import { t } from '@/i18n/translate'
import { getMomaDeclarationText } from '@/utils/common'
import { getSavedPoolId } from '@/utils/momaContext'
import { currentWorkspace } from '@workspace/workspaceNavigation'
import { tenantApprovalApplies } from '@preview/approvals.js'

const config = useAppConfig()
const routeNeedsApproval = computed(() => tenantApprovalApplies('project-routing', currentWorkspace.value?.id))
// 服务使用声明文案（江苏通过顶层 momaDeclaration 覆盖）
const momaDeclarationText = computed(() => getMomaDeclarationText(t('smartRoute.common.momaDeclaration')))
const proxy = useProxy()

const formRef = ref(null)
const selectAll = ref(false)
const buttonLoading = ref(false)

const form = reactive({
  name: 'moma/auto',
  selectedModels: [],
  defaultModel: '',
  agreedToTerms: false
})

const configSnapshot = ref({
  selectedModels: [],
  defaultModel: '',
  agreedToTerms: true
})

const formRules = {
  name: [{ required: true, message: t('smartRoute.createModal.ruleNameRequired'), trigger: 'blur' }],
  selectedModels: [
    {
      required: true,
      type: 'array',
      min: 1,
      message: t('smartRoute.list.modelRequired'),
      trigger: 'change'
    }
  ],
  agreedToTerms: [
    {
      required: true,
      validator: (rule, value, callback) => {
        if (!value) {
          callback(new Error(t('smartRoute.createModal.agreeRequired')))
        } else {
          callback()
        }
      },
      trigger: 'change'
    }
  ]
}

const models = ref([])
const modelsLoading = ref(false)
const isInit = ref(false)
const tokenNum = ref(0)

const indeterminate = computed(() => {
  const enabledModelCount = models.value.length
  if (form.selectedModels.length === enabledModelCount) {
    return false
  } else {
    return !!form.selectedModels.length
  }
})

const selectedModelOptions = computed(() => {
  return models.value.filter((model) => form.selectedModels.includes(model.name))
})

const hasUnsavedChanges = computed(() => {
  const s = configSnapshot.value
  return (
    form.defaultModel !== s.defaultModel ||
    form.selectedModels.length !== s.selectedModels.length ||
    !form.selectedModels.every((name) => s.selectedModels.includes(name))
  )
})

const canSave = computed(() => form.selectedModels.length > 0 && form.agreedToTerms)

watch(
  () => form.selectedModels,
  (val) => {
    if (!val.includes(form.defaultModel)) {
      form.defaultModel = val.length > 0 ? val[0] : ''
    }
  },
  { deep: true }
)

const fetchModels = async () => {
  modelsLoading.value = true
  try {
    const res = await getSmartRouteModelList()
    const list = Array.isArray(res) ? res : res?.result || res?.dataRows || []
    if (list.length > 0) {
      const modelMap = new Map()
      list.forEach((item) => {
        const existing = modelMap.get(item.modelName)
        if (existing) {
          existing.subscribed = existing.subscribed || item.subscribed || item.providers?.some((p) => p.subscribed)
        } else {
          modelMap.set(item.modelName, {
            ...item,
            id: item.inferenceId || item.modelId,
            name: item.modelName,
            subscribed: item.subscribed ?? item.providers?.some((p) => p.subscribed) ?? false
          })
        }
      })
      models.value = Array.from(modelMap.values())
      const validNames = new Set(models.value.map((m) => m.name))
      form.selectedModels = form.selectedModels.filter((name) => validNames.has(name))
      configSnapshot.value.selectedModels = configSnapshot.value.selectedModels.filter((name) => validNames.has(name))
      if (!configSnapshot.value.selectedModels.includes(configSnapshot.value.defaultModel)) {
        configSnapshot.value.defaultModel = configSnapshot.value.selectedModels[0] || ''
      }
      checkAllGroupChange(form.selectedModels)
    } else {
      models.value = []
    }
  } catch (error) {
    proxy.$Message.error(t('smartRoute.list.modelListError'))
    models.value = []
  } finally {
    modelsLoading.value = false
  }
}

const handleSelectAll = () => {
  if (indeterminate.value) {
    selectAll.value = false
  } else {
    selectAll.value = !selectAll.value
  }
  if (selectAll.value) {
    const enabledModelNames = models.value.map((model) => model.name)
    form.selectedModels = [...enabledModelNames]
  } else {
    form.selectedModels = []
  }
}

const checkAllGroupChange = (data) => {
  const enabledModelCount = models.value.length
  if (data.length === enabledModelCount) {
    selectAll.value = true
  } else if (data.length > 0) {
    selectAll.value = false
  } else {
    selectAll.value = false
  }
}

const checkExperienceStatus = async () => {
  try {
    const res = await queryExperienceStatus()
    if (res?.result) {
      const isExpEnd = res.result.expEnd || false
      const hasInit = res?.result?.init || res?.result?.signed
      if (hasInit && !isExpEnd && tokenNum.value > 0) {
        isInit.value = true
      }
    }
  } catch (error) {
    console.error(t('smartRoute.createModal.getModelListFailed'), error)
  }
}

const queryToken = async () => {
  try {
    const res = await queryTokenRemain()
    if (res && typeof res.result === 'number') {
      tokenNum.value = res.result
    }
  } catch (error) {
    console.error(t('smartRoute.createModal.getModelListFailed'))
  }
}

const onTo = (address) => {
  window.open(`${opLink(address)}`, '_blank')
}

// 去订购带当前会话资源池（initMomaContext 写入），与模型广场 goToOrder 行为对齐
const goOrderManageLink = () => {
  window.open(`${pageUrl(config.order?.icpUrls?.order)}?serviceType=presetModelService&poolId=${getSavedPoolId()}`, '_blank')
}

const tagConfirmModal = () => {
  nextTick(() => {
    requestAnimationFrame(() => {
      document.querySelector('.haloe-modal-wrap:not(.haloe-modal-hidden)')?.classList.add('smart-route-confirm')
    })
  })
}

const takeSnapshot = () => {
  configSnapshot.value = {
    selectedModels: [...form.selectedModels],
    defaultModel: form.defaultModel,
    agreedToTerms: form.agreedToTerms
  }
}

const handleCancel = () => {
  if (!hasUnsavedChanges.value) {
    proxy.$Message.warning(t('smartRoute.strategyEdit.noAvailableModel'))
    return
  }
  proxy.$Modal.confirm({
    title: t('smartRoute.createModal.continueConfirmTitle'),
    content: t('smartRoute.createModal.continueConfirmContent'),
    okText: t('smartRoute.createModal.continueConfirmOkText'),
    cancelText: t('smartRoute.common.back'),
    onOk: () => {
      form.selectedModels = [...configSnapshot.value.selectedModels]
      form.defaultModel = configSnapshot.value.defaultModel
      form.agreedToTerms = configSnapshot.value.agreedToTerms
      checkAllGroupChange(form.selectedModels)
    }
  })
  tagConfirmModal()
}

const submitSave = async () => {
  buttonLoading.value = true
  const params = {
    strategy: 'BALANCED',
    alternativeModels: form.selectedModels,
    defaultModel: form.defaultModel
  }
  try {
    const result = await saveSmartRouteConfig(params)
    if (result?.cancelled) return
    if (result?.approval) {
      proxy.$Message.success('项目智能路由已提交审批')
      form.selectedModels = [...configSnapshot.value.selectedModels]
      form.defaultModel = configSnapshot.value.defaultModel
      form.agreedToTerms = configSnapshot.value.agreedToTerms
      checkAllGroupChange(form.selectedModels)
      return
    }
    proxy.$Message.success(t('smartRoute.common.saveSuccess'))
    form.agreedToTerms = true
    takeSnapshot()
  } catch (error) {
  } finally {
    buttonLoading.value = false
  }
}

const handleSave = () => {
  formRef.value?.validate((valid) => {
    if (!valid) return
    if (form.selectedModels.length === 1) {
      proxy.$Modal.confirm({
        title: t('smartRoute.strategyEdit.fallbackTip'),
        content: t('smartRoute.strategyEdit.fallbackTipContent'),
        okText: t('smartRoute.createModal.continueConfirmOkText'),
        cancelText: t('smartRoute.common.back'),
        onOk: () => {
          submitSave()
        }
      })
      tagConfirmModal()
      return
    }
    submitSave()
  })
}

const applyDefaultSelection = () => {
  const subscribedNames = models.value.filter((m) => m.subscribed).map((m) => m.name)
  form.selectedModels = subscribedNames
  form.defaultModel = subscribedNames[0] || ''
}

const fetchConfig = async () => {
  try {
    const res = await getSmartRouteCurrentConfig()
    if (res) {
      form.selectedModels = res.alternativeModels || []
      form.defaultModel = res.defaultModel || form.selectedModels[0] || ''
      form.agreedToTerms = true
    } else {
      applyDefaultSelection()
    }
  } catch (error) {
    applyDefaultSelection()
  } finally {
    checkAllGroupChange(form.selectedModels)
    takeSnapshot()
  }
}

onMounted(async () => {
  await queryToken()
  await checkExperienceStatus()
  await fetchModels()
  await fetchConfig()
})
</script>

<style scoped lang="scss">
.route-container {
  position: relative;
  min-height: calc(100vh - 306px);
  padding: 32px 60px;
  background: #fff;
  border-radius: 16px;
  .header {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 32px;
    .title {
      color: #1f1f21;
      font-size: 24px;
      font-weight: 600;
    }
    .desc {
      color: #3e3f43;
      font-size: 14px;
      font-weight: 400;
    }
  }
  .sub-header {
    display: flex;
    align-items: center;
    gap: 16px;
    margin-bottom: 20px;
    .sub-title {
      display: flex;
      align-items: center;
      color: #0f0f10;
      font-size: 16px;
      font-weight: 500;
      .border {
        height: 18px;
        width: 4px;
        background: #1a6aff;
        margin-right: 10px;
      }
    }
    .sub-desc {
      color: #616f8c;
      font-size: 12px;
    }
  }
}

.models-container {
  padding: 0px 16px;
  border: 1px solid #dcdfe6;
  border-radius: 4px;

  .models-header {
    border-bottom: 1px solid #dcdfe6;
    display: flex;
    align-items: center;

    .models-count {
      margin-left: auto;
      font-size: 14px;
      color: #1f1f21;
    }
    .refresh {
      margin-left: 8px;
      color: rgb(151, 151, 151);
      cursor: pointer;
      &:hover {
        color: #1a6aff;
      }
    }
  }

  .models-list {
    padding: 12px 0;
    max-height: 180px;
    overflow-y: auto;

    &.is-loading {
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 180px;
    }

    .models-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 12px;

      .model-item {
        display: flex;
        align-items: center;
        height: 20px;

        .model-name {
          margin-right: 10px;
        }
      }
    }
  }
}

.models-note {
  margin-top: 12px;
  line-height: 18px;
  font-size: 12px;
  color: #616f8c;

  i {
    height: 14px;
    width: 14px;
  }

  .models-note-link {
    font-size: 12px;
    cursor: pointer;
    color: #1a6aff;
  }

  .notice-tip {
    padding: 3px 8px;
    margin-right: 8px;
    border-radius: 4px;
  }

  .warn-tag {
    color: #f5750c;
    background: #fef1e7;
  }
}

:deep(.haloe-form-item-required .haloe-form-item-label:before) {
  display: none;
}

:deep(.haloe-form-label-left .haloe-form-item-label) {
  padding-left: 14px;
  font-size: 14px;
  color: #1f1f21;
}

:deep(.haloe-form-item) {
  margin-bottom: 20px;
}

:deep(.haloe-checkbox-wrapper) {
  margin-right: 0px;
}

:global(.smart-route-confirm .haloe-modal-confirm-head-icon-confirm) {
  color: #1a6aff;
}

:global(.smart-route-confirm .haloe-btn-secondary.haloe-btn-no-border) {
  color: #1f1f21;
}

.footer-terms {
  display: flex;
  align-items: center;
  font-size: 14px;
}

.terms-link {
  color: #1a6aff;
  text-decoration: none;
  cursor: pointer;

  &:hover {
    text-decoration: underline;
  }
}

.footer-btn {
  display: flex;
  gap: 12px;
  margin-top: 20px;
  padding-left: 100px;
}
</style>
