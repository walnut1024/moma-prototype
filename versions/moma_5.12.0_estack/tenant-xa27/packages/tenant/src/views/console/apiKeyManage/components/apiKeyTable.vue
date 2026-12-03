<template>
  <div class="cluster-table">
    <e-table
      size="default"
      :columns="columns"
      :data="tableData"
    >
      <template #empty>
        <div class="table-empty">
          <p>{{ $t('apiKeyManage.noData') }}</p>
          <e-button
            v-if="showActions"
            type="text"
            @click="emit('onCreateApiKey')"
          >
            {{ $t('apiKeyManage.createNow') }}
          </e-button>
        </div>
      </template>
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
        <ApiKeyCom :api-obj="row" />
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
    </e-table>
    <e-spin
      :show="loading"
      fix
    />
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import useClipboard from 'vue-clipboard3'
import { useProxy } from '@/utils/vueApis'
import ApiKeyCom from './apiKeyCom.vue'

const { t } = useI18n()
const { toClipboard } = useClipboard()
const proxy = useProxy()

const props = defineProps({
  tableData: {
    type: Array,
    default: () => []
  },
  showActions: {
    type: Boolean,
    default: true
  },
  loading: {
    type: Boolean,
    default: false
  }
})
const emit = defineEmits(['onCreateApiKey', 'deleteApiKey'])

const columns = computed(() => {
  const list = [
    {
      title: t('apiKeyManage.name'),
      key: 'name',
      minWidth: 198,
      ellipsis: true,
      tooltip: true
    },
    {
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
    }
  ]

  if (props.showActions) {
    list.push({
      title: t('apiKeyManage.action'),
      minWidth: 80,
      slot: 'actions'
    })
  }
  return list
})

const onDeleteApiKey = (id) => {
  emit('deleteApiKey', id)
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
</script>

<style scoped lang="scss">
.cluster-table {
  position: relative;
  .table-empty {
    padding: 40px 0;
    text-align: center;
    color: #9d9ea9;
    p {
      margin-bottom: 12px;
    }
  }
  :deep(td.haloe-table-expanded-cell) {
    padding: 14px 57px !important;
  }
  .key-id-cell {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
  }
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
