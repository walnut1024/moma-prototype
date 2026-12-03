<template>
  <div class="route-container xa-surface">
    <div class="search-group">
      <div v-if="canCreate">
        <e-tooltip
          :content="$t('smartRoute.list.routeLimitTip')"
          :disabled="pageInfo.totalSize < maxRouteCount"
          transfer
        >
          <e-button
            icon="add"
            type="primary"
            @click="onCreateSmartRoute"
            style="margin-right: 12px"
            :disabled="createDisabled"
            >{{ $t('smartRoute.createModal.newTitle') }}</e-button
          >
        </e-tooltip>
      </div>
      <div v-else></div>
      <div>
        <e-input-group>
          <e-input
            v-model="keyword"
            :placeholder="$t('smartRoute.list.searchPlaceholder')"
            :icon="keyword.length > 0 ? 'close' : 'search'"
            style="width: 250px; margin-right: 15px"
            @on-enter="onSubmit"
            @on-click="hanleClickInput"
            @on-change="onChangeKeyWords"
          >
          </e-input>
        </e-input-group>
        <e-icon
          type="refresh"
          size="16"
          @click="onRefresh"
        >
        </e-icon>
      </div>
    </div>
    <e-table
      :columns="smartRouteColumns"
      :data="smartRouteData"
      fixed-shadow="auto"
      @on-sort-change="onSortChange"
    >
      <template #name="{ row }">
        <CheckEllipsis
          :content="row.name"
          :is-enter="false"
        />
      </template>
      <template #status="{ row }">
        <div v-if="row.enabled === 1 || isInit">
          <e-tag
            color="success"
            dark
          >
            {{ $t('smartRoute.list.statusNormal') }}
          </e-tag>
        </div>
        <div v-else>
          <e-tag
            color="error"
            dark
          >
            {{ $t('smartRoute.list.statusInvalid') }}
          </e-tag>
          <e-tooltip
            style="font-weight: 400"
            :max-width="200"
            placement="top"
            transfer
            :content="$t('smartRoute.list.statusTooltip')"
          >
            <e-icon
              :size="12"
              color="#5C668C"
              type="help-circle"
            >
            </e-icon>
          </e-tooltip>
        </div>
      </template>
      <template #action="{ row }">
        <e-button
          type="text"
          @click="goApiCall(row)"
          >{{ $t('smartRoute.apiCallDrawer.title') }}</e-button
        >
        <!-- <e-button
          type="text"
          @click="goExperience(row)"
          >{{ $t('smartRoute.list.experience') }}</e-button
        > -->
        <e-dropdown
          v-if="canManage"
          trigger="click"
          placement="bottom-end"
          transfer
          @on-click="handleClickDropdown($event, row)"
        >
          <e-button type="text">
            {{ $t('smartRoute.list.more') }}
            <e-icon
              type="chevron-down"
              style="vertical-align: baseline"
            />
          </e-button>
          <template #list>
            <e-dropdown-menu>
              <e-dropdown-item
                name="edit"
                :disabled="editDisabled"
              >
                {{ $t('smartRoute.ruleRoute.edit') }}
              </e-dropdown-item>
              <e-tooltip
                :content="$t('smartRoute.list.routeLimitTip')"
                :disabled="pageInfo.totalSize < maxRouteCount"
                transfer
              >
                <e-dropdown-item
                  name="copy"
                  :disabled="createDisabled"
                >
                  {{ $t('smartRoute.list.copy') }}
                </e-dropdown-item>
              </e-tooltip>
              <e-dropdown-item
                name="remove"
                :disabled="editDisabled"
              >
                停用
              </e-dropdown-item>
            </e-dropdown-menu>
          </template>
        </e-dropdown>
      </template>
      <template #empty>
        <div class="empty">
          <e-icon
            type="a-nodata"
            color="#bbb"
          >
          </e-icon>
          <span style="vertical-align: middle">
            {{ $t('smartRoute.ruleRoute.emptyTip') }}
            <e-button
              v-if="canCreate"
              type="text"
              @click="onCreateSmartRoute"
              style="height: auto; vertical-align: baseline; padding: 0"
              >{{ $t('smartRoute.ruleRoute.createNow') }}</e-button
            >
          </span>
        </div>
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
    <loading-circle :is-show-loading="tableLoading" />
  </div>

  <CreateSmartRouteModal
    ref="createSmartRouteModalRef"
    :form-data="createForm"
    @confirm="handleModalConfirm"
  />

  <ApiCallDrawer
    ref="apiCallDrawerRef"
    :session-obj="sessionObj"
  />
</template>

<script setup>
import { pageUrl } from '@moma/shared'
import { useAppConfig } from '@/utils/appConfig'
import { ref, reactive, onMounted, computed } from 'vue'
import dayjs from 'dayjs'
import store from '@/store'
import { useProxy } from '@/utils/vueApis'
import CheckEllipsis from '@/views/console/components/CheckEllipsis.vue'
import { querySmartRouteList, deleteSmartRoute } from '@/api/smartRoute'
import { queryTokenRemain, queryExperienceStatus } from '@/api/experience'
import { useRouter, useRoute } from 'vue-router'
import { debounce } from 'lodash-es'
import CreateSmartRouteModal from './components/CreateSmartRouteModal.vue'
import ApiCallDrawer from './components/apiCallDrawer.vue'
import { t } from '@/i18n/translate'

const config = useAppConfig()
const { userInfo } = store.userStore
const proxy = useProxy()
const router = useRouter()
const route = useRoute()

const limitRange = [10, 20, 50, 100]
const pageInfo = reactive({
  offset: 1,
  limit: 10,
  totalPage: 0,
  totalSize: 0
})
const keyword = ref('')
const createdTimeSortOrder = ref('DESC')
const tableLoading = ref(false)

const createSmartRouteModalRef = ref(null)
const apiCallDrawerRef = ref(null)
const sessionObj = ref({})
const createForm = reactive({
  id: '',
  name: '',
  endpoint: '',
  strategy: 'EFFECTIVE',
  alternativeModels: []
})
const strategyMap = computed(() => ({
  EFFECTIVE: t('smartRoute.strategy.effective.title'),
  COST_EFFICIENT: t('smartRoute.strategy.costEfficient.title'),
  BALANCED: t('smartRoute.strategy.balanced.shortTitle')
}))

const smartRouteColumns = computed(() => [
  {
    title: t('smartRoute.detail.smartRouteName'),
    slot: 'name',
    minWidth: 250
  },
  {
    title: t('smartRoute.createModal.routeStrategy'),
    key: 'strategy',
    minWidth: 120,
    render: (h, { row }) => {
      return h('span', strategyMap.value[row.strategy])
    }
  },
  {
    title: t('smartRoute.ruleRoute.columnStatus'),
    slot: 'status',
    minWidth: 120
  },
  // {
  //   title: t('smartRoute.detail.creator'),
  //   key: 'createBy',
  //   tooltip: true,
  //   minWidth: 250
  // },
  {
    title: t('smartRoute.ruleRoute.createdTime'),
    key: 'createdTime',
    minWidth: 180,
    tooltip: true,
    render: (h, { row }) => {
      return h('span', dayjs(row.createdAt).format('YYYY-MM-DD HH:mm:ss'))
    }
  },
  {
    title: t('smartRoute.ruleRoute.columnAction'),
    slot: 'action',
    width: 220
  }
])
const smartRouteData = ref([])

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

const maxRouteCount = 10
// 新建收口到项目空间：一级（无 scope=project）不提供新建，二级可新建。
const projectScope = computed(() => route.query.scope === 'project')
// 编辑/删除等行内管理：有权限者，一级与二级均保留。
const canManage = computed(() => !userInfo.isRamUser && (route.meta.previewCanManageSmartRoutes?.() ?? true))
const canCreate = computed(() => projectScope.value && canManage.value)
const createDisabled = computed(() => {
  return !canCreate.value || pageInfo.totalSize >= maxRouteCount
})
const editDisabled = computed(() => {
  return !canManage.value
})

onMounted(async () => {
  await queryToken()
  await checkExperienceStatus()
  getSmartRouteList()
})

const getSmartRouteList = (showLoading = true) => {
  tableLoading.value = showLoading
  querySmartRouteList({
    pageNo: pageInfo.offset,
    pageSize: pageInfo.limit,
    keyword: keyword.value
  })
    .then((res) => {
      // 接口可能返回空（data/total 为 null），兜底为空数组避免 haloe 表格对 null 调 forEach 崩溃
      smartRouteData.value = res?.data || []
      pageInfo.totalSize = res?.total || 0
      pageInfo.totalPage = Math.ceil(pageInfo.totalSize / pageInfo.limit)
    })
    .finally(() => (tableLoading.value = false))
}

const onCreateSmartRoute = () => {
  if (!canCreate.value) return
  createForm.id = ''
  createForm.endpoint = ''
  createForm.name = ''
  createForm.strategy = 'EFFECTIVE'
  createForm.alternativeModels = []
  createSmartRouteModalRef.value.showModal = true
}

const onDetailSmartRoute = (row) => {
  router.push({ name: 'smartRouteDetail', query: { routeId: row.id, projectId: route.query.projectId, poolId: route.query.poolId } })
}

const goApiCall = (row) => {
  sessionObj.value = {
    endpoint: row.endpoint
  }
  apiCallDrawerRef.value.apiCallVisible = true
}

const goExperience = row => router.push({ name:'experienceCenter',
  query:{scope:route.query.scope,workspaceId:row.projectId || route.query.workspaceId,inferenceId:row.endpoint} })

const handleClickDropdown = (name, item) => {
  if (!canManage.value) return
  if (name === 'edit') {
    onEditSmartRoute(item)
  } else if (name === 'copy') {
    onCopySmartRoute(item)
  } else if (name === 'remove') {
    onRemoveSmartRoute(item)
  }
}

const onEditSmartRoute = (row) => {
  createForm.id = row.id
  createForm.name = row.name
  createForm.endpoint = row.endpoint || ''
  createForm.strategy = row.strategy
  createForm.alternativeModels = row.alternativeModels || []
  createSmartRouteModalRef.value.showModal = true
}

const onSortChange = ({ key, order }) => {
  if (key === 'createdTime') {
    createdTimeSortOrder.value = order === 'asc' ? 'ASC' : 'DESC'
    onSubmit()
  }
}

const hanleClickInput = () => {
  if (keyword.value.length > 0) {
    keyword.value = ''
  }
  onSubmit()
}

const onChangeKeyWords = debounce(() => {
  onSubmit()
}, 600)

const onSubmit = () => {
  pageInfo.offset = 1
  pageInfo.limit = 10
  getSmartRouteList()
}

const onRefresh = () => {
  getSmartRouteList()
}

const onPageChange = (page) => {
  pageInfo.offset = page
  getSmartRouteList()
}

const onPageSizeChange = (limit) => {
  pageInfo.offset = 1
  pageInfo.limit = limit
  getSmartRouteList()
}

const onRemoveSmartRoute = (row) => {
  handleRemove(row.endpoint)
}

const onCopySmartRoute = (row) => {
  createForm.id = ''
  createForm.endpoint = ''
  createForm.name = `${row.name}_copy`
  createForm.strategy = row.strategy
  createForm.alternativeModels = row.alternativeModels || []
  createSmartRouteModalRef.value.showModal = true
}

const handleRemove = (rowId) => {
  window.parent.postMessage({ isShowMask: true })
  proxy.$Modal.confirm({
    title: '停用模型预设',
    width: 315,
    loading: true,
    content: '停用后将无法调用此模型预设。',
    okText: t('smartRoute.common.confirm'),
    onCancel: () => {
      window.parent.postMessage({ isShowMask: false })
    },
    onOk: () => {
      return deleteSmartRoute(rowId)
        .then((res) => {
          if (res?.success || res?.data) {
            proxy.$Message.success('模型预设已停用')
            if (smartRouteData.value.length === 1 && pageInfo.offset > 1) {
              --pageInfo.offset
            }
            proxy.$Modal.remove()
            window.parent.postMessage({ isShowMask: false })
            onSubmit()
          } else {
            proxy.$Message.error('模型预设停用失败')
          }
        })
        .finally(() => proxy.$Modal.cancelLoading())
    }
  })
}

const handleModalConfirm = () => {
  getSmartRouteList()
}
</script>

<style scoped lang="scss">
.route-container {
  position: relative;
  min-height: calc(100vh - 306px);
  padding: 20px;
  background: #fff;
  border-radius: 16px;
  .search-group {
    display: flex;
    justify-content: space-between;
    margin-bottom: 20px;
    color: #1f1f21;
    font-size: 14px;
    i {
      &:hover {
        color: #337dff;
        cursor: pointer;
      }
    }
    > div {
      display: flex;
      align-items: center;
    }
  }
}

:deep(.haloe-table-fixed-shadow) {
  &:before {
    border: 1px solid #e1e5ee;
  }
}

:deep(.haloe-table-fixed) {
  &:before {
    border-bottom: 1px solid #e1e5ee;
  }
}

:deep(.haloe-table-fixed-right) {
  &:before {
    border-bottom: 1px solid #e1e5ee;
  }
}

.create-knowledge-tip {
  display: flex;
  align-items: center;
  width: 600px;
}
.link {
  color: #1a6aff;
  cursor: pointer;
}
</style>
