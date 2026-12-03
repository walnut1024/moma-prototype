<template>
  <div class="table-container xa-surface">
    <e-alert
      type="info"
      class="quota-notice"
    >
      {{ $t('quotaManage.alertEffectTip') }}
    </e-alert>
    <div class="search-group">
      <e-button
        icon="add"
        type="primary"
        @click="onCreateRule"
        >{{ $t('orderManage.common.newRule') }}</e-button
      >
      <div>
        <e-input
          v-model="keyword"
          :placeholder="$t('quotaManage.searchApiKey')"
          :maxlength="25"
          :icon="keyword.length > 0 ? 'close' : 'search'"
          style="width: 250px; margin-right: 15px"
          @on-enter="onSubmit"
          @on-click="hanleClickInput"
          @on-change="onChangeKeyWords"
        >
        </e-input>
        <e-icon
          type="refresh"
          size="16"
          @click="onRefresh"
        >
        </e-icon>
      </div>
    </div>
    <e-table
      :columns="ruleColumns"
      :data="ruleList"
    >
      <template #action="{ row }">
        <e-button
          type="text"
          @click="onDetail($event, row)"
          >{{ $t('common.view') }}</e-button
        >
        <e-button
          type="text"
          @click="onEdit($event, row)"
          >{{ $t('common.edit') }}</e-button
        >
        <e-button
          type="text"
          @click="onRemove($event, row)"
          >{{ $t('common.delete') }}</e-button
        >
      </template>
      <template #empty>
        <div
          class="empty"
          style="margin: 60px 0"
        >
          <img
            src="@/assets/img/evalNoData.png"
            width="140"
          />
          <div style="vertical-align: middle">
            {{ $t('quotaManage.noRuleTip') }}
            <e-button
              type="text"
              @click="onCreateRule"
              style="height: auto; vertical-align: baseline; padding: 0; font-size: 14px"
              >{{ $t('orderManage.common.createRule') }}</e-button
            >
          </div>
        </div>
      </template>
    </e-table>
    <loading-circle :is-show-loading="tableLoading" />
    <RuleDetailDrawer
      ref="ruleDetailRef"
      :rule-detail="selectedRule"
    />
  </div>
</template>

<script setup>
import { useAppConfig } from '@/utils/appConfig'
import { ref, reactive, onMounted, computed, render } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter, useRoute } from 'vue-router'
import { useProxy } from '@/utils/vueApis'
import RuleDetailDrawer from './ruleDetailDrawer.vue'
import { queryQuotaPolicies, clearKeyRateLimits } from '@/api/quota'
import store from '@/store'
import { debounce } from 'lodash-es'

const { t } = useI18n()
const { userInfo } = store.userStore
const config = useAppConfig()
const router = useRouter()
const route = useRoute()
const proxy = useProxy()
const limitRange = [10, 20, 50, 100]
const pageInfo = reactive({
  offset: 1,
  limit: 10,
  totalPage: 0,
  totalSize: 0
})
const ruleDetailRef = ref()
const tableLoading = ref(false)
const keyword = ref('')
const ruleColumns = computed(() => [
  {
    title: t('quotaManage.ruleType'),
    key: 'type',
    minWidth: 100,
    render: (h, params) => {
      return h('span', t('quotaManage.personalRule'))
    }
  },
  {
    title: t('quotaManage.limitObject'),
    key: 'object',
    minWidth: 100,
    render: (h, params) => {
      return h('span', t('apiKeyManage.apiKey'))
    }
  },
  {
    title: t('quotaManage.apiKeyName'),
    key: 'apiKeyName',
    minWidth: 220,
    tooltip: true
  },
  {
    title: t('quotaManage.operationTime'),
    key: 'updatedAt',
    minWidth: 145
  },
  {
    title: t('orderManage.column.operation'),
    slot: 'action',
    minWidth: 115
  }
])
const ruleList = ref([])
const selectedRule = ref({})

// v2 契约（JIUTIAN-16110）：/quota/policies 一次返回已配置有效配额的 key 列表（老 token_limit 等价物）；
// 关键字为本地过滤（数据全量在内存，输入不触发网络请求）
const allRows = ref([])

const deriveRangeAndTokens = (quota = {}) => {
  const tokenList = ['tokensPerMinute', 'tokensPerDay', 'tokensPerMonth']
  let rangeType = '',
    tokens = 0
  tokenList.forEach((item) => {
    if (quota[item] > 0) {
      rangeType = item.replace('tokensPer', '')
      tokens = quota[item]
    }
  })
  return { rangeType, tokens }
}

const applyListFilter = () => {
  ruleList.value = keyword.value ? allRows.value.filter((row) => (row.apiKeyName || '').includes(keyword.value)) : [...allRows.value]
}

const queryList = () => {
  tableLoading.value = true
  queryQuotaPolicies()
    .then((res) => {
      const items = Array.isArray(res?.items) ? res.items : []
      allRows.value = items.map((item) => ({
        id: item.id,
        apiKeyName: item.apiKeyName,
        updatedAt: item.createdTime,
        ...item.quota
      }))
      applyListFilter()
    })
    .catch(() => {
      allRows.value = []
      ruleList.value = []
    })
    .finally(() => {
      tableLoading.value = false
    })
}
const hanleClickInput = () => {
  if (keyword.value.length > 0) {
    keyword.value = ''
  }
  applyListFilter()
}
const onChangeKeyWords = debounce(() => {
  applyListFilter()
}, 600)
const onSubmit = () => {
  applyListFilter()
}
const onPageChange = (page) => {
  pageInfo.offset = page
  queryList()
}

const onPageSizeChange = (limit) => {
  pageInfo.limit = limit
  queryList()
}

const onRefresh = () => {
  queryList()
}

const onCreateRule = () => {
  router.push({ name: 'quotaCreate' })
}

const onEdit = (event, row) => {
  router.push({
    name: 'quotaCreate',
    query: {
      type: 'edit',
      id: row.id,
      apiKeyName: encodeURIComponent(row.apiKeyName)
    }
  })
}
const onDetail = (event, row) => {
  event.stopPropagation()
  // 列表数据已含配额（/quota/policies），直接展示
  selectedRule.value = { ...row, ...deriveRangeAndTokens(row) }
  ruleDetailRef.value.ruleDetailDrawer = true
  window.parent.postMessage({ isShowMask: true })
}

const onRemove = (event, row) => {
  event.stopPropagation()
  window.parent.postMessage({ isShowMask: true })
  proxy.$Modal.confirm({
    title: t('quotaManage.confirmDeleteRule'),
    width: 440,
    loading: true,
    okText: t('quotaManage.confirmDelete'),
    onCancel: () => {
      window.parent.postMessage({ isShowMask: false })
    },
    onOk: () => {
      // 契约即 PUT 全 0 清除（JIUTIAN-16092）；PUT 200 即成功
      return clearKeyRateLimits(row.id)
        .then(() => {
          proxy.$Message.success(t('quotaManage.deleteSuccess'))
          proxy.$Modal.remove()
          window.parent.postMessage({ isShowMask: false })
          queryList()
        })
        .catch(() => {
          proxy.$Modal.cancelLoading()
        })
        .finally(() => {
          window.parent.postMessage({ isShowMask: false })
        })
    }
  })
}

onMounted(queryList)
</script>

<style scoped lang="scss">
.table-container {
  border-radius: 16px;
  padding: 20px 24px;
  position: relative;
  background: #fff;
  .quota-notice {
    margin-bottom: 16px;
    border-radius: 8px;
  }
  .search-group {
    display: flex;
    justify-content: space-between;
    margin-bottom: 16px;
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
</style>
