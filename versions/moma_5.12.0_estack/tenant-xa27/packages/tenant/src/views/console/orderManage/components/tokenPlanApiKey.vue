<template>
  <div class="right-container">
    <consoleComp :new-header="false">
      <template #header>
        <e-breadcrumb
          @backBtnClick="goBack"
          :back="true"
        >
          <e-breadcrumbItem :to="orderListPath">{{ $t('orderManage.common.tokenPlanSubscribe') }}</e-breadcrumbItem>
          <e-breadcrumbItem>{{ $t('orderManage.common.apiKeyManage') }}</e-breadcrumbItem>
        </e-breadcrumb>
      </template>
      <!-- <div
        v-if="!isRegisterMobileClaw"
        class="custom-alert"
      >
        <div class="alert-icon">
          <e-icon
            type="warning-filled"
            color="#1A6AFF"
            size="16"
          />
          <span style="margin-left: 5px">
            {{ $t('orderManage.tokenPlanApiKey.compatMobileClawTip') }}
            <span
              class="link"
              @click="goToHelp"
            >
              Mobile Claw
            </span>
            {{ $t('orderManage.tokenPlanApiKey.downloadExperience') }}
          </span>
        </div>
      </div> -->
      <div class="table-container">
        <div class="search-content">
          <e-form
            :model="formInline"
            :label-width="80"
            :inline="true"
            @submit.prevent
          >
            <div class="cus-form">
              <div>
                <e-formItem
                  prop="apiName"
                  :label="$t('orderManage.tokenPlanApiKey.keyName')"
                  :label-width="80"
                >
                  <e-input
                    type="text"
                    v-model="formInline.apiName"
                    :placeholder="$t('common.inputPlaceholder')"
                  >
                  </e-input>
                </e-formItem>
                <e-formItem
                  prop="status"
                  :label="$t('orderManage.tokenPlanApiKey.status')"
                >
                  <e-select
                    v-model="formInline.status"
                    style="width: 186px"
                  >
                    <e-option value="ACTIVE">{{ $t('orderManage.tokenPlanApiKey.active') }}</e-option>
                    <e-option value="INACTIVE">{{ $t('orderManage.tokenPlanApiKey.inactive') }}</e-option>
                  </e-select>
                </e-formItem>
                <!-- <e-formItem
                  prop="model"
                  :label="$t('orderManage.tokenPlanApiKey.accessibleModels')"
                >
                  <e-input
                    type="text"
                    v-model="formInline.model"
                    :placeholder="$t('quotaManage.pleaseInput')"
                  >
                  </e-input>
                </e-formItem> -->
              </div>
              <e-formItem>
                <e-button
                  type="secondary"
                  no-border
                  @click="handleReset"
                  style="margin-right: 12px"
                >
                  {{ $t('orderManage.tokenPlanApiKey.reset') }}
                </e-button>
                <e-button
                  type="primary"
                  @click="handleSubmit"
                >
                  {{ $t('orderManage.tokenPlanApiKey.query') }}
                </e-button>
              </e-formItem>
            </div>
          </e-form>
        </div>
        <div class="operation-header">
          <div class="operation-left">
            <e-button
              type="primary"
              icon="add"
              @click="handleCreateApiKey"
              >{{ $t('orderManage.tokenPlanApiKey.createApiKey') }}</e-button
            >
            <e-button
              type="secondary"
              no-border
              :disabled="selectedRows.length === 0"
              @click="handleBatchDelete"
            >
              {{ $t('orderManage.tokenPlanApiKey.batchDelete') }}
            </e-button>
            <e-button
              type="secondary"
              no-border
              @click="handleBatchExport"
            >
              {{ $t('orderManage.tokenPlanApiKey.export') }}
            </e-button>
          </div>
          <div
            v-if="isRegisterMobileClaw"
            class="operation-right"
          >
            <div>
              <span class="title">{{ $t('orderManage.tokenPlanApiKey.applicationRole') }}</span>
              <span class="value">Mobile Claw</span>
            </div>
            <div>
              <span class="title">{{ $t('orderManage.tokenPlanApiKey.tokensQuota') }}</span>
              <span class="value">{{ mobileClawTokensAmount }}</span>
            </div>
            <e-icon
              type="edit-1"
              class="edit"
              @click="handleEditMobileClaw"
            ></e-icon>
          </div>
        </div>
        <e-table
          :columns="columns"
          :data="apiKeyList"
          :row-key="(row) => row.id"
          fixed-shadow="auto"
          @on-selection-change="onClickTableRow"
        >
          <template #apiKey="{ row }">
            <ApiKeyCom
              :api-obj="row"
              @toggle-encript="row.isEncript = !row.isEncript"
            />
          </template>
          <template #status="{ row }">
            <e-switch
              :model-value="row.status"
              true-value="ACTIVE"
              false-value="INACTIVE"
              @on-change="onStatusChange($event, row)"
            />
          </template>
          <template #usedTokens="{ row }">
            <e-tooltip
              v-if="row.usageAvailable === false"
              :content="usageUnavailableTip(row, t)"
            >
              <span class="font-gray">—</span>
            </e-tooltip>
            <span v-else>{{ row.usedTokens }}</span>
          </template>
          <template #operation="{ row }">
            <span
              @click="handleClickDetails(row)"
              class="plugin-name"
              >{{ $t('orderManage.tokenPlanApiKey.usageDetail') }}</span
            >
            <e-dropdown
              trigger="hover"
              placement="bottom-end"
              transfer
              @on-click="onClickDropdownItem($event, row)"
            >
              <span class="click-item">
                {{ $t('orderManage.more') }}
                <e-icon type="chevron-down"></e-icon>
              </span>
              <template #list>
                <e-dropdown-menu>
                  <e-dropdown-item
                    name="edit"
                    :disabled="row.status !== 'ACTIVE'"
                  >
                    <e-tooltip
                      :content="$t('orderManage.tokenPlanApiKey.editEnabledTip')"
                      :disabled="row.status === 'ACTIVE'"
                      max-width="300"
                      transfer
                    >
                      <span>{{ $t('common.edit') }}</span>
                    </e-tooltip>
                  </e-dropdown-item>
                  <e-dropdown-item name="delete">
                    <span>{{ $t('common.delete') }}</span>
                  </e-dropdown-item>
                </e-dropdown-menu>
              </template>
            </e-dropdown>
          </template>
        </e-table>
        <e-page
          show-total
          show-sizer
          transfer
          show-elevator
          :total="pageInfo.totalSize"
          :current="pageInfo.offset"
          :page-size="pageInfo.limit"
          :page-size-opts="limitRange"
          @on-change="onPageChange"
          @on-page-size-change="onPageSizeChange"
          style="margin-top: 10px"
        />
        <e-spin
          :show="tableDataLoading"
          fix
        />
      </div>
    </consoleComp>
    <EditApiKeyModal
      ref="apiKeyModalRef"
      @edit-success="getApiKeyList"
    />
    <ApikeyDrawer ref="apikeyDrawerRef" />
  </div>
</template>
<script setup>
import { originUrl } from '@moma/shared'
import { useRouter, useRoute } from 'vue-router'
import { reactive, onMounted, ref, watch, nextTick, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import CheckEllipsis from '@/views/console/components/CheckEllipsis.vue'
import useClipboard from 'vue-clipboard3'
import { useProxy } from '@/utils/vueApis.js'
import EditApiKeyModal from './editApiKeyModal.vue'
import ApikeyDrawer from './apikeyDrawer.vue'
import { queryApiKeyByPage, modifyApiKeyState, batchDeleteApiKey, batchExportApiKey } from '@/api/newOrder'
import ApiKeyCom from './apiKeyCom.vue'
import dayjs from 'dayjs'
import TokenPlanCoefficient from '@/views/order/components/tokenPlanCoefficient.vue'
import { usageUnavailableTip } from '@/utils/usageUnavailable'

const router = useRouter()
const route = useRoute()
const { toClipboard } = useClipboard()
const proxy = useProxy()
const { t } = useI18n()

const formInline = reactive({
  apiName: '',
  status: null,
  model: ''
})

const apiKeyList = ref([])
const limitRange = [10, 20, 50, 100]
const pageInfo = reactive({
  offset: 1,
  limit: 10,
  totalPage: 0,
  totalSize: 0
})
const selectedRows = ref([])
const tableDataLoading = ref(false)
const isRegisterMobileClaw = ref(false) // 是否注册MobileClaw
const mobileClawTokensAmount = ref(0) // MobileClaw token额度

const showMobileClawModal = ref(false)
const mobileClawForm = reactive({
  mobileClawModalTokens: 0
})
const mobileClawModalLoding = ref(false)
const mobileClawFormRef = ref()
const mobileClawFormRules = {
  mobileClawModalTokens: [
    {
      required: true,
      message: () => t('orderManage.tokenPlanApiKey.inputMobileClawToken'),
      trigger: 'change',
      type: 'number'
    }
  ]
}

const apiKeyModalRef = ref()
const apikeyDrawerRef = ref()

const columns = computed(() => [
  {
    type: 'selection',
    width: 60,
    align: 'center',
    fixed: 'left'
  },
  {
    title: t('orderManage.tokenPlanApiKey.keyName'),
    key: 'name',
    minWidth: 150,
    tooltip: true
  },
  {
    title: t('apiKeyManage.apiKey'),
    slot: 'apiKey',
    minWidth: 220
  },
  {
    title: t('orderManage.tokenPlanApiKey.status'),
    slot: 'status',
    minWidth: 80,
    tooltip: true
  },
  {
    title: t('orderManage.tokenPlanApiKey.tokenQuota'),
    key: 'maxTokens',
    minWidth: 150,
    tooltip: true
  },
  {
    title: t('orderManage.tokenPlanApiKey.usedAmount'),
    slot: 'usedTokens',
    minWidth: 190,
    tooltip: true
  },
  {
    title: t('orderManage.tokenPlanApiKey.createTime'),
    key: 'createdTime',
    minWidth: 170,
    tooltip: true
  },
  {
    title: t('common.operation'),
    slot: 'operation',
    fixed: 'right',
    minWidth: 160
  }
])

const orderListPath = computed(() => {
  const { scope, workspaceId } = route.query
  return router.resolve({ name: 'orderManageList', query: { scope, workspaceId, outerTab: 'modelSubscribe' } }).fullPath
})
const goBack = () => router.push(orderListPath.value)

const goToHelp = () => {
  window.open(`${originUrl(config.MobileClawPortal)}`, '_blank')
}

const getApiKeyList = () => {
  tableDataLoading.value = true
  queryApiKeyByPage({
    instanceId: route.query.instanceId,
    pageNum: pageInfo.offset,
    pageSize: pageInfo.limit,
    status: formInline.status,
    name: formInline.apiName,
    includeDeleted: false
  })
    .then((res) => {
      pageInfo.totalSize = res?.total || 0
      pageInfo.totalPage = Math.ceil(pageInfo.totalSize / pageInfo.limit)
      if (Array.isArray(res.list)) {
        apiKeyList.value =
          res.list?.map((item) => {
            return {
              ...item,
              isEncript: true
            }
          }) || []
      }
      selectedRows.value = []
    })
    .finally(() => {
      tableDataLoading.value = false
    })
}

const handleReset = () => {
  formInline.apiName = ''
  formInline.status = null
  formInline.model = ''
  pageInfo.offset = 1
  getApiKeyList()
}

const handleSubmit = () => {
  pageInfo.offset = 1
  getApiKeyList()
}

const handleCreateApiKey = () => {
  apiKeyModalRef.value.showEditApiKeyModal = true
  apiKeyModalRef.value.getAllApikeyList()
  apiKeyModalRef.value.isEdit = false
}

const handleBatchExport = () => {
  batchExportApiKey({
    instanceId: route.query.instanceId,
    pageNum: pageInfo.offset,
    pageSize: pageInfo.limit,
    status: formInline.status,
    name: formInline.apiName,
    includeDeleted: false
  }).then((res) => {
    // 将文件设定为blob类型
    const blob = new Blob([res], { type: 'application/octet-stream' })
    const downloadUrl = window.URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = downloadUrl
    const fileName = `${route.query.packageName}_API key_${dayjs().format('YYYYMMDDHHmmss')}.xlsx`
    a.download = fileName
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(downloadUrl)
  })
}

const handleBatchDelete = () => {
  handelDeleteApiKey(selectedRows.value.map((item) => item.id))
}

const handleEditMobileClaw = () => {
  showMobileClawModal.value = true
  mobileClawFormRef.value.resetFields()
  mobileClawForm.mobileClawModalTokens = mobileClawTokensAmount.value
}

const onMobileClawCancel = () => {
  showMobileClawModal.value = false
}

const onClickTableRow = (row) => {
  selectedRows.value = row
}

const onCopyApiKey = (apiKey) => {
  toClipboard(apiKey)
  proxy.$Message.success(t('common.copySuccess'))
}

const onStatusChange = (val, row) => {
  modifyApiKeyState({
    id: row.id,
    action: val === 'ACTIVE' ? 'ACTIVATE' : 'INVALIDATE'
  })
    .then((res) => {
      if (res) {
        proxy.$Message.success(t('common.updateSuccess'))
      }
    })
    .finally(() => {
      getApiKeyList()
    })
}

const handleClickDetails = (row) => {
  apikeyDrawerRef.value.drawerVisible = true
  apikeyDrawerRef.value.currentApiKeyId = row.id
  apikeyDrawerRef.value.initData()
}

const handleEditRow = (row) => {
  apiKeyModalRef.value.showEditApiKeyModal = true
  apiKeyModalRef.value.getAllApikeyList()
  apiKeyModalRef.value.isEdit = true
  apiKeyModalRef.value.currentApiKeyId = row.id
  apiKeyModalRef.value.apiKeyForm.apiKeyName = row.name
  apiKeyModalRef.value.apiKeyForm.tokens = row.maxTokens
}

const handelDeleteApiKey = (ids) => {
  nextTick(() => {
    window.parent.postMessage({ isShowMask: true })
  })
  proxy.$Modal.confirm({
    title: t('orderManage.tokenPlanApiKey.batchDeleteTitle'),
    width: 320,
    loading: true,
    content: t('orderManage.tokenPlanApiKey.deleteWarning'),
    onCancel: () => {
      window.parent.postMessage({ isShowMask: false })
    },
    onOk: () => {
      return batchDeleteApiKey({
        ids: ids
      })
        .then((res) => {
          if (res) {
            proxy.$Message.success(t('common.deleteSuccess'))
            proxy.$Modal.remove()
            window.parent.postMessage({ isShowMask: false })
            getApiKeyList()
          }
        })
        .catch(() => {
          proxy.$Modal.cancelLoading()
        })
    }
  })
}

const handleDeleteRow = (id) => {
  nextTick(() => {
    window.parent.postMessage({ isShowMask: true })
  })
  proxy.$Modal.confirm({
    title: t('orderManage.tokenPlanApiKey.singleDeleteTitle'),
    width: 320,
    loading: true,
    content: t('orderManage.tokenPlanApiKey.deleteWarning'),
    onCancel: () => {
      window.parent.postMessage({ isShowMask: false })
    },
    onOk: () => {
      return modifyApiKeyState({
        id: id,
        action: 'DELETE'
      })
        .then((res) => {
          if (res) {
            proxy.$Message.success(t('common.deleteSuccess'))
            proxy.$Modal.remove()
            window.parent.postMessage({ isShowMask: false })
            getApiKeyList()
          }
        })
        .catch(() => {
          proxy.$Modal.cancelLoading()
        })
    }
  })
}

const onClickDropdownItem = (name, row) => {
  switch (name) {
    case 'edit':
      handleEditRow(row)
      break
    case 'delete':
      handleDeleteRow(row.id)
      break
  }
}

const onPageChange = (val) => {
  pageInfo.offset = val
  getApiKeyList()
}

const onPageSizeChange = (val) => {
  pageInfo.offset = 1
  pageInfo.limit = val
  getApiKeyList()
}

onMounted(() => {
  getApiKeyList()
})

watch(
  () => showMobileClawModal.value,
  () => {
    window.parent.postMessage({ isShowMask: showMobileClawModal.value })
  }
)
</script>
<style lang="scss" scoped>
.custom-alert {
  background-color: #e8f3ff; /* 浅蓝色背景 */
  padding: 10px 16px;
  margin-bottom: 20px;
  border-radius: 6px;
  font-size: 12px;
}

.alert-icon {
  display: flex;
  align-items: center;
  margin-right: 5px;

  .link {
    cursor: pointer;
    color: #1a6aff;
  }
}

.table-container {
  padding: 20px 24px;
  background: #fff;
  border-radius: 16px;

  .search-content {
    margin-bottom: 20px;
    padding: 24px 32px 0;
    border: 1px solid #cdd3e3;
    border-radius: 4px;

    .cus-form {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
    }
  }

  .operation-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 20px;

    .operation-left {
      display: flex;
      align-items: center;
      gap: 12px;

      :deep(.haloe-btn-secondary.haloe-btn-no-border) {
        color: #3e3f43;
        background-color: #eff1f7;
        border-color: #eff1f7;

        &:hover {
          color: #4787ff;
        }
      }
    }

    .operation-right {
      display: flex;
      align-items: center;
      gap: 20px;
      font-size: 14px;

      .title {
        color: #7d7e87;
        margin-right: 12px;
      }

      .value {
        color: #1f1f21;
      }

      .edit {
        cursor: pointer;
      }
    }
  }
}

.api-key-row {
  display: flex;
  align-items: center;
  .api-key {
    width: 190px;
    margin-right: 4px;
  }
}

.plugin-name {
  margin-right: 10px;
  color: #1a6aff;
  cursor: pointer;
}

.button-wrap {
  margin-top: -24px;
}
</style>
