<template>
  <div class="cluster-table">
    <e-table
      size="default"
      :columns="columns"
      :data="tableData"
    >
      <template #apiKey="{ row }">
        <ApiKeyCom
          :api-obj="row"
          :table-data="tableData"
        />
      </template>
      <template #description="{ row }">
        {{ row.description || '--' }}
      </template>
      <template #actions="{ row }">
        <e-button
          style="background: none"
          type="text"
          :disabled="!row.apiKey"
          @click="onCopyApiKey(row.apiKey)"
          >复制使用</e-button
        >
      </template>
    </e-table>
  </div>
</template>

<script setup>
import { computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import ApiKeyCom from './apiKeyCom.vue'
import useClipboard from 'vue-clipboard3'
import { aesDecrypt } from '@/utils/rsaDecrypt.js'
import { cryptKey } from '@/utils/common'
import { useProxy } from '@/utils/vueApis'
const proxy = useProxy()
const { toClipboard } = useClipboard()
const router = useRouter()
const route = useRoute()
const props = defineProps({
  tableData: {
    type: Array,
    default: () => []
  },
  showActions: {
    type: Boolean,
    default: true
  }
})
const emit = defineEmits(['onCreateApiKey', 'deleteApiKey'])

const columns = computed(() => {
  const list = [
    {
      title: 'API Key名称',
      key: 'name',
      minWidth: 100,
      ellipsis: true,
      tooltip: true
    },
    {
      title: 'API Key',
      key: 'apiKey',
      minWidth: 154,
      slot: 'apiKey'
    },
    {
      title: '描述',
      key: 'description',
      minWidth: 80,
      ellipsis: true,
      tooltip: true
    },
    {
      title: '创建时间',
      key: 'createdTime',
      minWidth: 100,
      ellipsis: true,
      tooltip: true
    },
    {
      title: '归属账号',
      key: 'createBy',
      minWidth: 100,
      ellipsis: true,
      tooltip: true
    }
  ]

  if (props.showActions) {
    list.push({
      title: '操作',
      minWidth: 80,
      slot: 'actions'
    })
  }
  return list
})

onMounted(() => {})

const onCopyApiKey = (apikey) => {
  const decryKey = aesDecrypt(apikey, cryptKey)
  if (decryKey) {
    toClipboard(`${decryKey}`)
    proxy.$Message.success('复制成功')
  }
}
</script>

<style scoped lang="scss">
.cluster-table {
  position: relative;
  width: 680px;
  .cluster-monitor {
    cursor: pointer;
  }
  .cluster-monitor:hover {
    content: url('@/assets/img/dataView/monitorActiveIcon.svg');
  }
  :deep(td.haloe-table-expanded-cell) {
    padding: 14px 57px !important;
  }
}
</style>
