<template>
  <e-modal
    v-model="showModal"
    :title="$t('smartRoute.createModal.title')"
    width="860"
    transfer
    :mask-closable="false"
    @on-cancel="handleCancel"
    class-name="smart-route-modal"
  >
    <template #header>
      <div class="modal-title">{{ $t('smartRoute.createModal.title') }}</div>
      <div class="modal-description">{{ $t('smartRoute.createModal.description') }}</div>
    </template>
    <div class="modal-content">
      <e-alert
        type="info"
        show-icon
      >
        {{ $t('smartRoute.createModal.createAlert') }}
      </e-alert>
      <e-form
        ref="formRef"
        :model="form"
        :rules="formRules"
        label-position="top"
        @submit.prevent
      >
        <e-form-item
          :label="$t('smartRoute.createModal.routeName')"
          prop="name"
          :default-tips="$t('smartRoute.createModal.routeNamePlaceholder')"
        >
          <e-input
            v-model="form.name"
            :placeholder="$t('smartRoute.createModal.routeNameInputPlaceholder')"
            maxlength="50"
            show-word-limit
          />
        </e-form-item>

        <e-form-item
          :label="$t('smartRoute.createModal.routeStrategy')"
          prop="strategy"
        >
          <div class="strategy-options">
            <div
              v-for="strategy in strategies"
              :key="strategy.value"
              class="strategy-option"
              :class="{ 'is-selected': form.strategy === strategy.value }"
              @click="form.strategy = strategy.value"
            >
              <div class="strategy-header">
                <div class="strategy-icon">
                  <img
                    :src="form.strategy === strategy.value ? strategy.activeIcon : strategy.icon"
                    alt=""
                  />
                </div>
                <div class="strategy-title">
                  {{ strategy.title }}
                </div>
              </div>
              <div class="strategy-desc">{{ strategy.desc }}</div>
            </div>
          </div>
        </e-form-item>

        <e-form-item
          :label="$t('smartRoute.createModal.modelPool')"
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
              <e-icon
                class="refresh-icon"
                type="refresh"
                size="16"
                @click="fetchModels"
              >
              </e-icon>
            </div>
            <div class="models-list scroll-wrapper">
              <e-spin
                v-if="modelsLoading"
                size="small"
                fix
              />
              <e-checkbox-group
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
                    <e-checkbox :label="model.value">
                      <span class="model-name">{{ model.name }}</span>
                      <span style="line-height: 20px">
                        <e-tag
                          v-if="model.subscribed"
                          color="success"
                          dark
                          >{{ $t('smartRoute.createModal.modelSubscribed') }}</e-tag
                        >
                        <e-tag
                          v-else
                          dark
                          >{{ $t('smartRoute.common.modelTagUnavailable') }}</e-tag
                        >
                      </span>
                      <span
                        v-if="!model.subscribed"
                        class="model-go-open"
                        @click.stop="onGoOpenModel(model)"
                      >
                        {{ $t('smartRoute.common.goOpen') }}
                        <img
                          :src="goIcon"
                          alt=""
                          class="go-open-icon"
                        />
                      </span>
                    </e-checkbox>
                  </div>
                </div>
              </e-checkbox-group>
            </div>
          </div>
          <!-- <div class="models-note">
            <span>
              <e-icon type="info-circle"> </e-icon>
              {{ $t('smartRoute.common.resourcePackageNotice') }}
              <span
                class="models-note-link"
                @click="goOrderManageLink"
              >
                {{ $t('smartRoute.common.subscribe') }}
              </span>
              {{ $t('smartRoute.common.resourcePackageSuffix') }}
            </span>
          </div> -->
        </e-form-item>

        <e-form-item
          v-if="showAgreementSection"
          prop="agreedToTerms"
        >
          <div class="footer-terms">
            <e-checkbox v-model="form.agreedToTerms"> {{ $t('smartRoute.common.iHaveReadAgreed') }} </e-checkbox>
            <span
              class="terms-link"
              @click="handleAgreementClick('ecloud')"
              >{{ $t('smartRoute.common.ecloudAgreement') }}</span
            >
            、
            <span
              class="terms-link"
              @click="handleAgreementClick('moma')"
              >{{ momaDeclarationText }}</span
            >
          </div>
        </e-form-item>
      </e-form>
    </div>
    <template #footer>
      <div class="footer-buttons">
        <e-button
          type="default"
          @click="handleCancel"
          >{{ $t('smartRoute.common.back') }}</e-button
        >
        <e-button
          type="primary"
          :loading="loading"
          @click="handleConfirm"
        >
          {{ $t('smartRoute.common.confirm') }}
        </e-button>
      </div>
    </template>
  </e-modal>
  <e-modal
    v-if="showAgreementSection"
    v-model="agreementModal"
    :title="$t('smartRoute.strategyEdit.agreementSection')"
    :ok-text="$t('smartRoute.common.confirm')"
    transfer
    @on-ok="onConfirmAgreement"
  >
    <div>
      <e-button
        type="text"
        @click="handleAgreementClick('ecloud')"
      >
        {{ $t('smartRoute.common.ecloudAgreement') }}
      </e-button>
    </div>
    <div>
      <e-button
        type="text"
        @click="handleAgreementClick('moma')"
        >{{ momaDeclarationText }}</e-button
      >
    </div>
  </e-modal>
  <AgreementModal
    v-model="agreementVisible"
    :title="agreementTitle"
    :src="agreementSrc"
  />
</template>

<script setup>
import { pageUrl } from '@moma/shared'
import { opLink } from '@/utils/opLink'
import { useAppConfig } from '@/utils/appConfig'
import { ref, reactive, watch, computed, defineAsyncComponent } from 'vue'
import { useProxy, useRouter, useRoute } from '@/utils/vueApis'
import { createSmartRoute, updateSmartRoute, getSmartRouteModelList, checkSmartRouteNameExistName } from '@/api/smartRoute'
import { queryTokenRemain, queryExperienceStatus } from '@/api/experience'
import balanceIcon from '@/assets/img/smartRoute/balance.svg'
import balanceActiveIcon from '@/assets/img/smartRoute/balance-active.svg'
import performanceIcon from '@/assets/img/smartRoute/effect.svg'
import performanceActiveIcon from '@/assets/img/smartRoute/effect-active.svg'
import costIcon from '@/assets/img/smartRoute/cost.svg'
import costActiveIcon from '@/assets/img/smartRoute/cost-active.svg'
import goIcon from '@/assets/img/smartRoute/go.svg'
import { debounce } from '@/utils'
import { t } from '@/i18n/translate'
import { getMomaDeclarationText, isConfigEnabled, getAgreementSrc } from '@/utils/common'
import { getSavedPoolId } from '@/utils/momaContext'
// 协议弹窗按需加载，避免其 chunk 阻塞智能路由首屏
const AgreementModal = defineAsyncComponent(() => import('@/views/console/components/AgreementModal.vue'))

const config = useAppConfig()
const showAgreementSection = computed(() => isConfigEnabled(config, 'customAgreement', false))
const agreementVisible = ref(false)
const agreementTitle = ref('')
const agreementSrc = ref('')

const handleAgreementClick = (type) => {
  agreementTitle.value = type === 'ecloud' ? t('smartRoute.common.ecloudAgreement') : momaDeclarationText.value
  agreementSrc.value = getAgreementSrc(type)
  agreementVisible.value = true
}
// 服务使用声明文案（江苏通过顶层 momaDeclaration 覆盖）
const momaDeclarationText = computed(() => getMomaDeclarationText(t('smartRoute.common.momaDeclaration')))
const router = useRouter()
const route = useRoute()
const proxy = useProxy()
const props = defineProps({
  title: {
    type: String,
    default: ''
  },
  formData: {
    type: Object,
    default: () => ({
      id: '',
      name: '',
      strategy: 'EFFECTIVE',
      alternativeModels: []
    })
  }
})

const emit = defineEmits(['confirm'])

const showModal = ref(false)
const loading = ref(false)
const formRef = ref(null)
const selectAll = ref(false)
const isEdit = ref(false)

const subscribeModelCount = computed(() => models.value.filter((m) => m.subscribed).length)

const indeterminate = computed(() => {
  const count = models.value.length
  if (count === 0) return false
  if (form.selectedModels.length === count) {
    return false
  } else {
    return !!form.selectedModels.length
  }
})

const onTo = (address) => {
  window.open(`${opLink(address)}`, '_blank')
}

const strategies = computed(() => [
  {
    value: 'EFFECTIVE',
    title: t('smartRoute.strategy.effective.title'),
    desc: t('smartRoute.strategy.effective.modalDesc'),
    icon: performanceIcon,
    activeIcon: performanceActiveIcon
  },
  {
    value: 'COST_EFFICIENT',
    title: t('smartRoute.strategy.costEfficient.title'),
    desc: t('smartRoute.strategy.costEfficient.modalDesc'),
    icon: costIcon,
    activeIcon: costActiveIcon
  },
  {
    value: 'BALANCED',
    title: t('smartRoute.strategy.balanced.shortTitle'),
    desc: t('smartRoute.strategy.balanced.modalDesc'),
    icon: balanceIcon,
    activeIcon: balanceActiveIcon
  }
])

const models = ref([])
const modelsLoading = ref(false)

const fetchModels = async () => {
  modelsLoading.value = true
  try {
    const res = await getSmartRouteModelList()
    const list = Array.isArray(res) ? res : res?.result || res?.dataRows || []
    if (list.length > 0) {
      const modelMap = new Map()
      list.forEach((item) => {
        const providerModels = (item.providers || []).map((p) => p.providerModelName).filter(Boolean)
        providerModels.forEach((value) => {
          const existing = modelMap.get(value)
          if (existing) {
            existing.subscribed = existing.subscribed || (item.subscribed ?? item.providers?.some((p) => p.subscribed) ?? false)
          } else {
            modelMap.set(value, {
              ...item,
              id: item.inferenceId || item.modelId,
              name: item.modelName,
              value,
              subscribed: item.subscribed ?? item.providers?.some((p) => p.subscribed) ?? false
            })
          }
        })
        if (providerModels.length === 0) {
          // fallback: no provider data
          modelMap.set(item.modelName, {
            ...item,
            id: item.inferenceId || item.modelId,
            name: item.modelName,
            value: item.modelName,
            subscribed: item.subscribed ?? false
          })
        }
      })
      models.value = Array.from(modelMap.values())
      checkAllGroupChange(form.selectedModels)
    } else {
      models.value = []
    }
  } catch (error) {
    console.error('fetchModels error:', error)
    proxy.$Message.error(t('smartRoute.createModal.getModelListFailed'))
    models.value = []
  } finally {
    modelsLoading.value = false
  }
}

const form = reactive({
  id: '',
  name: '',
  endpoint: '',
  strategy: 'EFFECTIVE',
  selectedModels: [],
  agreedToTerms: false
})

const formRules = computed(() => ({
  name: [
    { required: true, message: t('smartRoute.createModal.ruleNameRequired'), trigger: 'blur' },
    {
      pattern: /^[a-zA-Z0-9\-\_:\.]{2,50}$/,
      message: t('smartRoute.createModal.ruleNameInvalid'),
      trigger: 'blur'
    },
    {
      required: true,
      trigger: 'blur',
      validator: debounce(
        (rule, value, callback) => {
          if (isEdit.value) {
            callback()
          } else {
            checkSmartRouteNameExistName(value).then((res) => {
              res.data ? callback(new Error(t('smartRoute.createModal.ruleNameExists'))) : callback()
            })
          }
        },
        100,
        false
      )
    }
  ],
  strategy: [{ required: true, message: t('smartRoute.createModal.strategyRequired'), trigger: 'change' }],
  selectedModels: [
    {
      required: true,
      type: 'array',
      min: 1,
      message: t('smartRoute.createModal.selectAtLeastOne'),
      trigger: 'change'
    }
  ]
}))

const handleSelectAll = () => {
  if (subscribeModelCount.value === 0) return
  if (indeterminate.value) {
    selectAll.value = false
  } else {
    selectAll.value = !selectAll.value
  }
  if (selectAll.value) {
    const enabledModelNames = models.value.map((m) => m.value)
    form.selectedModels = [...enabledModelNames]
  } else {
    form.selectedModels = []
  }
}

const checkAllGroupChange = (data) => {
  const count = models.value.length
  if (count === 0) {
    selectAll.value = false
    return
  }
  if (data.length === count) {
    selectAll.value = true
  } else if (data.length > 0) {
    selectAll.value = false
  } else {
    selectAll.value = false
  }
}

const handleCancel = () => {
  showModal.value = false
  formRef.value?.resetFields()
}

const agreementModal = ref(false)

const onConfirmAgreement = () => {
  form.agreedToTerms = true
  handleConfirm()
}

const handleConfirm = () => {
  formRef.value?.validate((valid) => {
    if (valid) {
      if (showAgreementSection.value && !form.agreedToTerms) {
        agreementModal.value = true
        return
      }
      const unsubscribedModels = models.value.filter((model) => form.selectedModels.includes(model.value)).filter((model) => !model.subscribed)
      if (unsubscribedModels.length > 0) {
        const plans = unsubscribedModels.flatMap((model) => model.providers?.map((p) => p.plan || p.providerId) || [model.plan]).filter(Boolean)
        if (plans.length > 0) {
          modelUnsubscribe(plans)
        } else {
          modelUnsubscribe([])
        }
        return
      }
      loading.value = true
      const params = {
        id: form.id,
        endpoint: form.endpoint,
        name: form.name,
        strategy: form.strategy,
        alternativeModels: form.selectedModels
      }
      const apiCall = isEdit.value ? updateSmartRoute(params) : createSmartRoute(params)
      apiCall
        .then((res) => {
          if (res) {
            proxy.$Message.success(isEdit.value ? t('smartRoute.common.updateSuccess') : t('smartRoute.common.createSuccess'))
            emit('confirm')
            showModal.value = false
            resetForm()
          }
        })
        .finally(() => {
          loading.value = false
        })
    }
  })
}

const resetForm = () => {
  form.id = ''
  form.name = ''
  form.strategy = 'EFFECTIVE'
  form.selectedModels = []
  form.agreedToTerms = false
  isEdit.value = false
  formRef.value?.resetFields()
}

watch(
  () => showModal.value,
  async (val) => {
    window.parent.postMessage({ isShowMask: showModal.value })
    if (val) {
      isEdit.value = !!props.formData.id
      form.id = props.formData.id || `sr-${Date.now()}${String(Math.floor(Math.random() * 1000000)).padStart(6, '0')}`
      form.endpoint = props.formData.endpoint || `endpoint-${Date.now()}${String(Math.floor(Math.random() * 1000000)).padStart(6, '0')}`
      form.name = props.formData.name || ''
      form.strategy = props.formData.strategy || 'EFFECTIVE'
      form.selectedModels = props.formData.alternativeModels || []
      isInit.value = false
      if (!isEdit.value) {
        selectAll.value = false
      }
      await queryToken()
      await checkExperienceStatus()
      fetchModels()
    }
  }
)

// 去订购带当前会话资源池（initMomaContext 写入），与模型广场 goToOrder 行为对齐
const goOrderManageLink = () => {
  window.open(`${pageUrl(config.order?.icpUrls?.order)}?serviceType=presetModelService&poolId=${getSavedPoolId()}`, '_blank')
}

const onGoOrder = (chaGroupIds) => {
  window.open(
    `${pageUrl(config.order?.icpUrls?.order)}?serviceType=presetModelService&chaGroupId=${chaGroupIds.join(',')}&feeType=hour&poolId=${getSavedPoolId()}`,
    '_blank'
  )
}

const onGoOpenModel = (model) => {
  onGoOrder([model.plan])
}

const modelUnsubscribe = (plans) => {
  proxy.$Modal.confirm({
    title: t('smartRoute.createModal.subscribeConfirmTitle'),
    content: t('smartRoute.createModal.subscribeConfirmContent'),
    okText: t('smartRoute.createModal.subscribeConfirmOkText'),
    onOk: () => {
      if (plans.length > 0) {
        onGoOrder(plans)
      } else {
        goOrderManageLink()
      }
    }
  })
}

const continueCreate = () => {
  proxy.$Modal.confirm({
    title: t('smartRoute.createModal.continueConfirmTitle'),
    content: t('smartRoute.createModal.continueConfirmContent'),
    okText: t('smartRoute.createModal.continueConfirmOkText'),
    onOk: () => {
      loading.value = true
      const params = {
        id: form.id,
        endpoint: form.endpoint,
        name: form.name,
        strategy: form.strategy,
        alternativeModels: form.selectedModels
      }
      const apiCall = isEdit.value ? updateSmartRoute(params) : createSmartRoute(params)
      apiCall
        .then((res) => {
          if (res) {
            proxy.$Message.success(isEdit.value ? t('smartRoute.common.updateSuccess') : t('smartRoute.common.createSuccess'))
            emit('confirm')
            showModal.value = false
            resetForm()
          }
        })
        .finally(() => {
          loading.value = false
        })
    }
  })
}

const isInit = ref(false)
const tokenNum = ref(0)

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

defineExpose({
  showModal,
  resetForm
})
</script>
<style scoped lang="scss">
.modal-title {
  font-size: 16px;
  font-weight: 500;
  color: #0f0f10;
}
.modal-description {
  margin-top: 8px;
  color: #616f8c;
  line-height: 20px;
}

.strategy-options {
  display: flex;
  gap: 12px;

  .strategy-option {
    line-height: 20px;
    width: 257px;
    height: 54px;
    border: 1px solid #cdd3e3;
    border-radius: 4px;
    padding: 4px 20px;
    cursor: pointer;
    transition: all 0.3s;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 4px;

    &:hover {
      border-color: #1a6aff;
    }

    &.is-selected {
      border-color: #1a6aff;
      background-color: #ecf5ff;
      .strategy-header .strategy-title {
        color: #1a6aff;
      }
    }

    .strategy-header {
      display: flex;
      gap: 4px;
      .strategy-icon {
        height: 22px;
      }
      .strategy-title {
        height: 22px;
        font-weight: 500;
        font-size: 14px;
        color: #3e3f43;
      }
    }

    .strategy-desc {
      height: 18px;
      font-size: 12px;
      color: #7f7f9e;
    }
  }
}

.models-container {
  border: 1px solid #dcdfe6;
  border-radius: 4px;

  .models-header {
    padding: 0px 24px;
    border-bottom: 1px solid #dcdfe6;
    display: flex;
    align-items: center;

    .refresh-icon {
      margin-left: auto;
      cursor: pointer;

      &:hover {
        color: #337dff;
      }

      &:active {
        color: #1a6aff;
      }
    }
  }

  .models-list {
    position: relative;
    padding: 12px 24px;
    max-height: 180px;
    overflow-y: auto;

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

        .model-go-open {
          display: inline-flex;
          align-items: center;
          margin-left: 4px;
          color: #1a6aff;
          cursor: pointer;

          .go-open-icon {
            width: 14px;
            height: 14px;
            margin-left: 2px;
          }
        }

        .model-status {
          font-size: 12px;
          padding: 2px 8px;
          border-radius: 4px;

          &.subscribed {
            color: #0bb231;
            background-color: #e7f7ea;
          }

          &.disabled {
            color: #5c6a87;
            background-color: #eff1f7;
          }
        }
      }
    }
  }
}

.models-note {
  margin-top: 8px;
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
}

.terms-link {
  color: #1a6aff;
  text-decoration: none;
  cursor: pointer;

  &:hover {
    text-decoration: underline;
  }
}

:deep(.haloe-form-item-required .haloe-form-item-label:before) {
  display: none;
}

:deep(.haloe-form-label-top .haloe-form-item-label) {
  font-size: 14px;
  font-weight: 500;
  color: #1f1f21;
}

:deep(.haloe-form-item) {
  margin-bottom: 20px;
}
:deep(.haloe-checkbox-wrapper) {
  margin-right: 0px;
}

:deep(.model-item .haloe-checkbox-wrapper .haloe-checkbox-label-text) {
  display: inline-flex;
  align-items: center;
}

.footer-terms {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  font-size: 14px;
  color: #616f8c;
}

.footer-buttons {
  display: flex;
  justify-content: flex-end;
}
</style>
