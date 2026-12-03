<template>
  <consoleComp>
    <template #header>
      <e-breadcrumb
        @backBtnClick="goBack"
        :back="true"
      >
        <e-breadcrumbItem
          to="/console/quotaManage/quotaList?tab=tokens"
          @click.native.prevent="goBack"
          >{{ $t('quotaManage.title') }}</e-breadcrumbItem
        >
        <e-breadcrumbItem>{{ $t('quotaManage.newRule') }}</e-breadcrumbItem>
      </e-breadcrumb>
    </template>
    <div class="create-container xa-surface">
      <div class="create-content">
        <e-form
          :model="formItem"
          :label-width="110"
          label-position="left"
          :rules="ruleValidate"
          ref="ruleForm"
          @submit.prevent
        >
          <e-formItem
            :label="$t('quotaManage.ruleType')"
            prop="ruleType"
          >
            <e-radio-group
              v-model="formItem.ruleType"
              type="button"
            >
              <e-radio label="personal">{{ $t('quotaManage.personalRule') }}</e-radio>
            </e-radio-group>
          </e-formItem>
          <e-formItem
            :label="$t('quotaManage.limitObject')"
            prop="targetObject"
            :default-tips="$t('quotaManage.forApiCall')"
            style="margin-bottom: 38px"
          >
            <e-radio-group v-model="formItem.targetObject">
              <e-radio label="apiKey">{{ $t('apiKeyManage.apiKey') }}</e-radio>
            </e-radio-group>
          </e-formItem>
          <e-formItem
            :label="$t('quotaManage.selectApiKey')"
            prop="keyId"
          >
            <e-select
              :disabled="isEdit"
              style="width: 240px"
              v-model="formItem.keyId"
              :placeholder="$t('quotaManage.pleaseSelect')"
            >
              <e-option
                v-for="item in apiKeyList"
                :value="item.id"
                :key="item.id"
              >
                {{ item.name }}
              </e-option>
            </e-select>
          </e-formItem>
          <e-form-item
            :label="$t('quotaManage.limitCondition')"
            prop="tokens"
            style="margin-top: 20px"
          >
            <div>
              {{ $t('quotaManage.every') }}
              <e-select
                style="width: 60px"
                v-model="formItem.rangeType"
                :placeholder="$t('quotaManage.pleaseSelect')"
              >
                <e-option
                  v-for="item in rangeList"
                  :value="item.value"
                  :key="item.value"
                >
                  {{ item.label }}
                </e-option>
              </e-select>
              {{ $t('quotaManage.maxCallVolume') }}
              <e-inputNumber
                :min="1"
                :max="9999999999999"
                :allow-empty="false"
                v-model="formItem.tokens"
                :precision="0"
                :placeholder="$t('quotaManage.pleaseInput')"
              />
              {{ $t('quotaManage.tokens') }}
            </div>
          </e-form-item>
          <!-- <e-form-item
            :label="$t('quotaManage.usageAlert')"
            prop="alertEnabled"
            style="margin-top: 20px"
          >
            <e-switch v-model="formItem.alertEnabled">
              <template #open>
                <span>{{ $t('orderManage.common.turnOn') }}</span>
              </template>
              <template #close>
                <span>{{ $t('orderManage.common.turnOff') }}</span>
              </template>
            </e-switch>
            <div v-if="formItem.alertEnabled">
              {{ $t('quotaManage.alertEnabledPrefix') }}
              <e-inputNumber
                :min="50"
                :max="99"
                :allow-empty="false"
                v-model="formItem.alertThresholdPercent"
                :precision="0"
                :placeholder="$t('quotaManage.pleaseInput')"
              />
              {{ $t('quotaManage.alertEnabledSuffix') }}
            </div>
            <div
              v-if="formItem.alertEnabled"
              class="tip"
            >
              {{ $t('quotaManage.smsNotifyTip') }}

            </div>
          </e-form-item> -->
        </e-form>
      </div>
      <div class="create-content-footer">
        <e-button
          no-border
          @click="onCancel"
          style="margin-right: 12px"
          :disabled="buttonLoading"
          >{{ $t('common.cancel') }}</e-button
        >
        <e-button
          type="primary"
          @click="onCreate"
          :loading="buttonLoading"
        >
          {{ $t('common.confirm') }}
        </e-button>
      </div>
      <loading-circle :is-show-loading="pageLoading" />
    </div>
  </consoleComp>
</template>

<script setup>
import { originUrl } from '@moma/shared'
import { useAppConfig } from '@/utils/appConfig'
import { onMounted, reactive, ref, computed, nextTick } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter, useRoute } from 'vue-router'
import { useProxy } from '@/utils/vueApis'
import LoadingCircle from '@/views/console/components/global/loadingCircle.vue'
import { updateKeyRateLimits, queryQuotaApiKeyList, getKeyRateLimits } from '@/api/quota'
import { removeQueryParams } from '@/views/console/constants'

const { t } = useI18n()
const config = useAppConfig()
const router = useRouter()
const route = useRoute()
const proxy = useProxy()
const buttonLoading = ref(false)
const pageLoading = ref(false)
const isEdit = computed(() => route.query.type === 'edit')

const rangeList = computed(() => [
  {
    value: 'Minute',
    label: t('quotaManage.minute')
  },
  {
    value: 'Day',
    label: t('quotaManage.day')
  },
  {
    value: 'Month',
    label: t('quotaManage.month')
  }
])
const ruleForm = ref(null)
const formItem = reactive({
  rangeType: 'Day',
  tokens: 100,
  keyId: '',
  apiKeyName: '',
  targetObject: 'apiKey',
  ruleType: 'personal'
})
const ruleValidate = {
  ruleType: [
    {
      required: true,
      trigger: 'change'
    }
  ],
  keyId: [
    {
      required: true,
      message: () => t('quotaManage.selectApiKeyRule'),
      trigger: 'change'
    }
  ],
  targetObject: [
    {
      required: true,
      message: () => t('quotaManage.selectLimitObjectRule'),
      trigger: 'change'
    }
  ],
  tokens: [
    {
      required: true,
      message: () => t('quotaManage.inputLimitConditionRule'),
      trigger: 'blur',
      type: 'number'
    }
  ]
}

const apiKeyList = ref([])

const handleQueryApiKeyList = () => {
  queryQuotaApiKeyList(true).then((res) => {
    apiKeyList.value = Array.isArray(res) ? res : []
  })
}

const goBack = () => {
  router.push({
    name: 'quotaList',
    query: {
      tab: 'tokens'
    }
  })
  removeQueryParams(['pageType'])
}

const onCancel = () => {
  goBack()
}

const onToUserCenter = () => {
  window.open(`${originUrl('/api/page/op-usercenter-static/#/overview')}`, '_blank')
}

const onCreate = () => {
  buttonLoading.value = true
  ruleForm.value.validate(async (valid) => {
    if (valid) {
      // v2 契约：创建/编辑统一 PUT keys/{id}/rate-limits；后端为 PATCH 合并语义（省略不修改），
      // 未选中的窗口必须显式传 0 清除，保证一个 key 只保留当前所选周期的一条规则
      const params = {
        tokensPerMinute: 0,
        tokensPerDay: 0,
        tokensPerMonth: 0,
        [`tokensPer${formItem.rangeType}`]: formItem.tokens
      }
      await updateKeyRateLimits(formItem.keyId, params)
        .then(() => {
          proxy.$Message.success(isEdit.value ? t('quotaManage.modifySuccess') : t('quotaManage.createSuccess'))
          onCancel()
        })
        .catch(() => {
          // 请求层已统一错误提示，此处仅恢复按钮
        })
        .finally(() => {
          buttonLoading.value = false
        })
    } else {
      buttonLoading.value = false
    }
  })
}
// 编辑态：key 标识来自路由，配额按需拉取（列表页不查）；无配额/未迁移 litellm 的 key 保持表单默认值
const initData = () => {
  nextTick(async () => {
    formItem.keyId = route.query.id
    formItem.apiKeyName = decodeURIComponent(route.query.apiKeyName || '')
    try {
      const quota = (await getKeyRateLimits(formItem.keyId))?.quota || {}
      const derived = {
        tokensPerMinute: 'Minute',
        tokensPerDay: 'Day',
        tokensPerMonth: 'Month'
      }
      for (const [field, range] of Object.entries(derived)) {
        if (quota[field] > 0) {
          formItem.rangeType = range
          formItem.tokens = quota[field]
          break
        }
      }
    } catch (e) {
      /* 无配额：保持默认 Day/100 */
    }
  })
}
onMounted(() => {
  if (isEdit.value) {
    initData()
  }
  handleQueryApiKeyList()
})
</script>

<style scoped lang="scss">
:deep(.console-content-bottom) {
  height: calc(100vh - 60px);
}
.create-container {
  background: #fff;
  border-radius: 18px;
  min-height: 100%;
  width: 100%;
  padding: 30px;
  position: relative;
  font-size: 14px;
  .create-content {
    .auth-type-content {
      width: fit-content;
      padding: 20px;
      margin-left: 100px;
      border-radius: 4px;
      background: #f6f7fb;
      margin-bottom: 20px;
    }
  }
  .create-content-footer {
    display: flex;
    padding-left: 100px;
  }
}
.header-list {
  display: flex;
  width: 875px;
  .header-label {
    width: 100px;
    text-align: left;
    color: #1f1f21;
  }
  .header-table {
    width: 775px;
    margin-bottom: 20px;
    i {
      color: #434f67;
      cursor: pointer;
      &:hover {
        color: #1a6aff;
      }
    }
    :deep(.haloe-table-wrapper) {
      margin-bottom: 0 !important;
    }
    .add-header {
      display: flex;
      justify-content: center;
      height: 36px;
      line-height: 36px;
      border-bottom: 1px solid #ebebed;
      .add {
        width: fit-content;
        display: flex;
        align-items: center;
        cursor: pointer;
        font-size: 14px;
        .add-icon {
          width: 24px;
          height: 24px;
          border-radius: 24px;
          background: #e8f0ff;
          display: flex;
          align-items: center;
          justify-content: center;
          margin-right: 10px;
        }
        .add-tip {
          font-size: 12px;
          color: #7d7e87;
          margin-left: 8px;
        }
      }
    }
  }
  :deep(.haloe-form-item-content) {
    margin-left: 0 !important;
  }
}
:deep(.haloe-form-item) {
  margin-bottom: 20px;
}
:deep(.haloe-radio-group-button.haloe-radio-group-large .haloe-radio-wrapper) {
  margin-right: 12px;
}
.tip {
  line-height: 20px;
  color: #7d7e87;
  font-size: 12px;
}
:deep(.haloe-switch) {
  min-width: 44px;
}
:deep(.haloe-switch-inner) {
  display: flex;
  align-items: center;
}
</style>
