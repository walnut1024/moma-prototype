<template>
  <div class="api-key-manage-page">
    <div class="info-card xa-surface">
      <div class="info-content">
        <div class="info-left">
          <div class="img-box">
            <img
              :src="ManageIcon"
              alt=""
            />
          </div>
          <div class="info-box">
            <div class="title xa-page-title">{{ $t('apiKeyManage.title') }}</div>
            <div class="desc xa-help">{{ $t('apiKeyManage.description') }}</div>
          </div>
        </div>
      </div>
    </div>

    <div class="api-key-content xa-surface">
      <ExperienceApiKey
        :api-key="experienceKey"
        :read-only="experienceKey?.sample === true"
        :revealed-key="experienceRevealedKey"
        :busy="experienceBusy"
        @create="onCreateExperienceKey"
        @regenerate="onRegenerateExperienceKey"
        @copy="onCopyExperienceKey"
        @copy-id="onCopyKeyId"
        @disable="onDisableExperienceKey"
        @dismiss-reveal="experienceRevealedKey = ''"
      />
      <div class="api-key-list">
        <div class="operation">
          <e-tooltip
            :content="$t('apiKeyManage.apiKeyMaxLimitTip', { max: maxApiKeyCount })"
            placement="top"
            :disabled="!isOverMaxNum"
          >
            <e-button
              type="primary"
              icon="add"
              :disabled="isOverMaxNum"
              @click="onCreateApiKey"
            >
              {{ $t('apiKeyManage.createApiKey') }}
            </e-button>
          </e-tooltip>
        </div>
        <e-table
          size="default"
          :columns="columns"
          :data="tableData"
        >
          <template #keyId="{ row }">
            <span class="key-id-cell">
              <span class="key-id-text" :title="row.id">{{ row.id }}</span>
              <e-tooltip
                :content="$t('apiKeyManage.copyId')"
                placement="top"
                transfer
              >
                <e-icon
                  class="key-id-copy"
                  type="copy"
                  color="#1a6aff"
                  size="15"
                  @click="onCopyKeyId(row.id)"
                />
              </e-tooltip>
            </span>
          </template>
          <template #apiKey="{ row }">
            <span v-if="sample">{{ row.secretPreview }}</span>
            <ApiKeyCom v-else :api-obj="row" />
          </template>
          <template #actions="{ row }">
            <e-tooltip
              :content="$t('apiKeyManage.zxtyApiKeyDeleteTip')"
              :disabled="row.description !== 'zxty'"
              transfer
            >
              <e-button
                style="background: none"
                type="text"
                :disabled="row.description === 'zxty'"
                @click="row.description !== 'zxty' && onDeleteApiKey(row.id)"
                >{{ $t('apiKeyManage.delete') }}</e-button
              >
            </e-tooltip>
          </template>
          <template #empty>
            <div class="table-empty">
              <p>{{ $t('apiKeyManage.noData') }}</p>
              <e-button
                v-if="!sample"
                type="text"
                @click="onCreateApiKey"
                >{{ $t('apiKeyManage.createNow') }}</e-button
              >
            </div>
          </template>
        </e-table>
        <e-spin
          :show="loading"
          fix
        />
        <createApiModal
          ref="createApiKeyModalRef"
          @refresh="handleQueryApiKeyList"
        />
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import useClipboard from 'vue-clipboard3'
import { useAppConfig } from '@/utils/appConfig'
import { useProxy } from '@/utils/vueApis'
import { cryptKey } from '@/utils/common'
import { safeDecryptApiKey } from '@/utils/rsaDecrypt.js'
import store from '@/store'
import { queryApiKeyList, deleteApiKey, createApiKey } from '@/api/apiKey'
import ManageIcon from '@/assets/img/apiKeyManage.svg'
import ApiKeyCom from './components/apiKeyCom.vue'
import createApiModal from './components/createApiModal.vue'
import ExperienceApiKey from './components/experienceApiKey.vue'

const { t } = useI18n()
const proxy = useProxy()
const { toClipboard } = useClipboard()

const currentUserName = computed(() => store.userStore.userInfo.username || store.userStore.userInfo.accountName || '')
const maxApiKeyCount = useAppConfig()?.apikeymax ?? 100
const createApiKeyModalRef = ref()
const isOverMaxNum = ref(false)
const tableData = ref([])
const sample = computed(() => tableData.value.some(row => row.sample))
const loading = ref(false)
// 体验 API Key 与业务 API Key 分开展示；type=experience 由接口返回，个人页只展示体验 API Key。
const experienceKey = ref(null)
const experienceRevealedKey = ref('')
const experienceBusy = ref(false)

const isExperienceKey = (item) => item?.type === 'experience'

const columns = computed(() => [
  {
    title: t('apiKeyManage.name'),
    key: 'name',
    minWidth: 180,
    ellipsis: true,
    tooltip: true
  },
  {
    // API Key ID 明文展示并提供快捷复制；API Key 值只在创建弹窗内展示一次。
    title: `${t('apiKeyManage.apiKey')} ID`,
    key: 'id',
    minWidth: 168,
    slot: 'keyId'
  },
  {
    title: t('apiKeyManage.apiKey'),
    key: 'apiKey',
    minWidth: 220,
    slot: 'apiKey'
  },
  {
    title: t('apiKeyManage.descriptionLabel'),
    key: 'description',
    minWidth: 120,
    ellipsis: true,
    tooltip: true
  },
  {
    title: t('apiKeyManage.createdTime'),
    key: 'createdTime',
    minWidth: 166,
    ellipsis: true,
    tooltip: true
  },
  {
    title: t('apiKeyManage.createBy'),
    key: 'createBy',
    minWidth: 145,
    ellipsis: true,
    tooltip: true
  },
  ...(sample.value ? [] : [{
    title: t('apiKeyManage.action'),
    minWidth: 80,
    slot: 'actions',
    fixed: 'right'
  }])
])

const onCreateApiKey = () => {
  createApiKeyModalRef.value.modalVisible = true
}

const onCopyKeyId = async (id) => {
  if (!id) return
  try {
    await toClipboard(String(id))
    proxy.$Message.success(t('common.copySuccess'))
  } catch {
    proxy.$Message.error(t('common.copyFailed'))
  }
}

const handleQueryApiKeyList = ({ reveal = false } = {}) => {
  loading.value = true
  return queryApiKeyList(true)
    .then((res) => {
      const list = Array.isArray(res) ? res : []
      const businessList = list.filter((item) => !isExperienceKey(item))
      const experience = list.find(isExperienceKey) || null
      tableData.value = businessList
      experienceKey.value = experience
      if (!experience) {
        experienceRevealedKey.value = ''
      } else if (reveal) {
        // 完整 API Key 只在创建或重新生成后解密一次，刷新页面后仅保留掩码。
        experienceRevealedKey.value = safeDecryptApiKey(experience.apiKey, cryptKey) || ''
      }
      const MAX_LENGTH = maxApiKeyCount
      const currentUserApiKey = businessList.filter((item) => !item.sample && item.createBy === currentUserName.value)
      isOverMaxNum.value = currentUserApiKey.length > MAX_LENGTH - 1
    })
    .catch(() => {
      tableData.value = []
    })
    .finally(() => {
      loading.value = false
    })
}

const submitExperienceKey = (regenerate) => {
  if (experienceBusy.value) return
  experienceBusy.value = true
  const previousId = experienceKey.value?.id || ''
  createApiKey({
    name: t('explore.statisticsCenter.onlineExperience'),
    description: 'zxty',
    type: 'experience'
  })
    .then((res) => {
      if (!res?.result) return
      proxy.$Message.success(t(regenerate ? 'apiKeyManage.experienceRegenerated' : 'apiKeyManage.experienceCreated'))
      return handleQueryApiKeyList({ reveal: true }).then(() => {
        // 重新生成后旧 API Key 立即失效；后端已接管时删除失败可忽略。
        if (previousId && previousId !== experienceKey.value?.id) {
          return deleteApiKey(previousId).catch(() => {})
        }
      })
    })
    .finally(() => {
      experienceBusy.value = false
    })
}

const onCreateExperienceKey = () => submitExperienceKey(false)

const onRegenerateExperienceKey = () => {
  proxy.$Modal.confirm({
    title: t('apiKeyManage.experienceRegenerateConfirm'),
    content: t('apiKeyManage.experienceRegenerateContent'),
    onOk: () => submitExperienceKey(true)
  })
}

const onDisableExperienceKey = () => {
  const key = experienceKey.value
  if (!key) return
  proxy.$Modal.confirm({
    title: t('apiKeyManage.experienceDisableConfirm'),
    content: t('apiKeyManage.experienceDisableContent'),
    loading: true,
    onOk: () => {
      experienceBusy.value = true
      deleteApiKey(key.id)
        .then((res) => {
          if (res?.result) {
            experienceRevealedKey.value = ''
            proxy.$Message.success(t('apiKeyManage.experienceDisabled'))
            // 后端删除体验 API Key 后列表可能不再返回该条，保留禁用态占位直至刷新页面。
            const disabledSnapshot = { ...key, status: 'disabled' }
            return handleQueryApiKeyList().then(() => {
              if (!experienceKey.value) experienceKey.value = disabledSnapshot
            })
          }
          proxy.$Message.error(t('apiKeyManage.deleteFailed'))
        })
        .finally(() => {
          experienceBusy.value = false
          proxy.$Modal.remove()
          proxy.$Modal.cancelLoading()
        })
    }
  })
}

const onCopyExperienceKey = () => {
  if (!experienceRevealedKey.value) {
    proxy.$Message.warning(t('apiKeyManage.experienceCopyTip'))
    return
  }
  toClipboard(experienceRevealedKey.value)
  proxy.$Message.success(t('common.copySuccess'))
}

const onDeleteApiKey = (id) => {
  proxy.$Modal.confirm({
    title: t('apiKeyManage.apiKeyDeleteConfirm'),
    loading: true,
    content: t('apiKeyManage.apiKeyDeleteContent'),
    onOk: () => {
      deleteApiKey(id)
        .then((res) => {
          if (res?.result) {
            handleQueryApiKeyList()
          } else {
            proxy.$Message.error(t('apiKeyManage.deleteFailed'))
          }
          proxy.$Modal.remove()
        })
        .finally(() => proxy.$Modal.cancelLoading())
    }
  })
}

const route = useRoute()
const router = useRouter()
onMounted(async () => {
  await handleQueryApiKeyList()
  if (route.name === 'apiKeyManage' && route.query.createKey === '1') {
    const { createKey, ...query } = route.query
    const failure = await router.replace({ path:route.path, query })
    if (!failure && !isOverMaxNum.value) onCreateApiKey()
  }
})
</script>

<style scoped lang="scss">
.api-key-manage-page {
  padding: 24px;
}

.info-card {
  margin-bottom: var(--xa-card-gap);
  .info-content {
    display: flex;
    justify-content: space-between;
    width: 100%;
    .info-left {
      display: flex;
      .img-box {
        height: 80px;
        width: 80px;
        flex-shrink: 0;
        img {
          height: 80px;
          width: 80px;
        }
      }
      .info-box {
        margin-left: 20px;
        .title {
          color: #1f1f21;
        }
        .desc {
          color: #555555;
          margin-top: 10px;
        }
      }
    }
  }
}

.api-key-list {
  background-color: #ffffff;
  position: relative;
  border-radius: 16px;

  .operation {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 20px;
  }

  .table-empty {
    padding: 40px 0;
    text-align: center;
    color: #9d9ea9;
    p {
      margin-bottom: 12px;
    }
  }
}

.key-id-cell {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;

  .key-id-text {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .key-id-copy {
    flex: 0 0 auto;
    cursor: pointer;
  }
}
</style>
