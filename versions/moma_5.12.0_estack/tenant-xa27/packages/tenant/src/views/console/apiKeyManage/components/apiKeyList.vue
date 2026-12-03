<template>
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
    <apiKeyTable
      :table-data="tableData"
      :loading="loading"
      @onCreateApiKey="onCreateApiKey"
      @deleteApiKey="onDeleteApiKey"
    />
    <createApiModal
      ref="createApiKeyModalRef"
      @refresh="onRefresh"
    />
  </div>
</template>

<script setup>
import { useAppConfig } from '@/utils/appConfig'
import { ref, onMounted, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useProxy } from '@/utils/vueApis'
import store from '@/store'
import { queryApiKeyList, deleteApiKey } from '@/api/apiKey'
import apiKeyTable from './apiKeyTable.vue'
import createApiModal from './createApiModal.vue'

const { t } = useI18n()
const proxy = useProxy()

const currentUserName = computed(() => store.userStore.userInfo.username || store.userStore.userInfo.accountName || '')
const maxApiKeyCount = useAppConfig()?.apikeymax ?? 100
const createApiKeyModalRef = ref()
const isOverMaxNum = ref(false)
const tableData = ref([])
const loading = ref(false)

const onCreateApiKey = () => {
  createApiKeyModalRef.value.modalVisible = true
}

const handleQueryApiKeyList = () => {
  loading.value = true
  queryApiKeyList(true)
    .then((res) => {
      const list = Array.isArray(res) ? res : []
      tableData.value = list
      const MAX_LENGTH = maxApiKeyCount
      const currentUserApiKey = list.filter((item) => item.createBy === currentUserName.value)
      isOverMaxNum.value = currentUserApiKey.length > MAX_LENGTH - 1
    })
    .catch(() => {
      tableData.value = []
    })
    .finally(() => {
      loading.value = false
    })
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

const onRefresh = () => {
  handleQueryApiKeyList()
}

onMounted(() => {
  handleQueryApiKeyList()
})
</script>

<style scoped lang="scss">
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
}
</style>
