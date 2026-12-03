<template>
  <e-tooltip
    :placement="placement"
    theme="light"
    transfer
    max-width="820"
  >
    <slot></slot>
    <template #content>
      <div class="access-address-wrap">
        <div
          v-if="loading"
          class="access-status"
        >
          {{ $t('common.loading') }}...
        </div>
        <e-table
          v-else
          :columns="columns"
          :data="addressList"
          :show-header="true"
          :border="true"
          size="small"
          :disabled-hover="true"
          :span-method="spanMethod"
          :max-height="400"
        >
          <template #address="{ row }">
            <div class="access-address-cell">
              <span class="access-address-text">{{ row.address }}</span>
              <e-tooltip
                :content="$t('orderManage.copy')"
                transfer
                placement="top"
              >
                <e-icon
                  type="copy"
                  size="14"
                  color="#1a6aff"
                  class="access-copy-icon"
                  @click="onCopyAddress(row.address)"
                ></e-icon>
              </e-tooltip>
            </div>
          </template>
          <template #models>
            <div
              v-for="model in modelList"
              :key="model"
              class="access-model-item"
            >
              {{ model }}
            </div>
          </template>
        </e-table>
      </div>
    </template>
  </e-tooltip>
</template>

<script setup>
import { useAppConfig } from '@/utils/appConfig'
import { originUrl } from '@moma/shared'
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import useClipboard from 'vue-clipboard3'
import { useProxy } from '@/utils/vueApis'
import { getModelDiscountList } from './tokenPlanDiscount'

defineProps({
  placement: {
    type: String,
    default: 'top-start'
  }
})

const { t } = useI18n()

const config = useAppConfig()
// 工具组接入地址各自独立：tokenPlan.accessAddresses 按工具组配置（openClaw 组覆盖
// OpenClaw、OpenCode、Workbuddy、ClawX）。配路径则前缀取当前域名（随部署自适配）；配 http(s) 完整地址则
// 原样透传（originUrl 约定，网关域名与页面域名不一致的环境由 CM 覆盖），统一去掉末尾斜杠展示。
// Claude Code 暂不支持接入，先屏蔽（支持后在 TOOL_GROUPS 恢复 claudeCode 组并登记 config 键）
const TOOL_GROUPS = [
  { key: 'openClaw', label: 'OpenClaw、OpenCode、Workbuddy、ClawX' },
  { key: 'trae', label: 'Trae' }
]

const accessAddresses = computed(() => config.tokenPlan?.accessAddresses || {})
const formatAddress = (path) => String(originUrl(path || '')).replace(/\/+$/, '')

const proxy = useProxy()
const { toClipboard } = useClipboard()

const loading = ref(true)
const modelList = ref([])

// 模型名称列合并展示（与 ecloud 团队版样式一致）
const addressList = computed(() =>
  TOOL_GROUPS.map(({ key, label }) => ({
    tool: label,
    address: formatAddress(accessAddresses.value[key])
  }))
)

const columns = [
  { title: t('orderManage.tooltips.tool'), key: 'tool', minWidth: 180 },
  { title: t('orderManage.tooltips.address'), slot: 'address', minWidth: 280 },
  { title: t('orderManage.tooltips.modelNameCaseSensitive'), slot: 'models', minWidth: 200 }
]

// 模型名称列（第 3 列）纵向合并三行
const spanMethod = ({ rowIndex, columnIndex }) => {
  if (columnIndex === 2) {
    return rowIndex === 0 ? { rowspan: addressList.value.length, colspan: 1 } : { rowspan: 0, colspan: 0 }
  }
  return { rowspan: 1, colspan: 1 }
}

onMounted(async () => {
  const list = await getModelDiscountList()
  modelList.value = list.map((item) => item.model)
  loading.value = false
})

const onCopyAddress = async (address) => {
  try {
    await toClipboard(address)
    proxy.$Message.success(t('common.copySuccess'))
  } catch {
    proxy.$Message.error(t('common.copyFailed'))
  }
}
</script>

<style lang="scss" scoped>
.access-address-wrap {
  min-width: 480px;
  padding-right: 12px;
  margin: 10px;

  :deep(.haloe-table .haloe-table-cell) {
    display: block;
    white-space: normal;
    word-break: break-all;
    word-wrap: break-word;
  }

  /* 合并单元格（模型名称列）内容顶部对齐 */
  :deep(.haloe-table td[rowspan]) {
    vertical-align: top;
  }

  &::-webkit-scrollbar {
    width: 5px;
  }
  &::-webkit-scrollbar-track {
    background: #f1f1f1;
    border-radius: 5px;
  }
  &::-webkit-scrollbar-thumb {
    background: #d5d5d5;
    border-radius: 2px;
  }
  &::-webkit-scrollbar-thumb:hover {
    background: #999;
  }

  .access-status {
    padding: 24px 0;
    text-align: center;
    color: #7d7e87;
    font-size: 13px;
  }

  .access-model-item {
    line-height: 22px;
  }

  .access-address-cell {
    display: flex;
    align-items: flex-start;
    gap: 6px;

    .access-address-text {
      flex: 1;
      min-width: 0;
      word-break: break-all;
    }

    .access-copy-icon {
      flex-shrink: 0;
      cursor: pointer;
    }
  }
}
</style>
