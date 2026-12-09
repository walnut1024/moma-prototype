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
          >{{ $t('explore.newExperienceCenter.copyUse') }}</e-button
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
import { useI18n } from 'vue-i18n'
const { t } = useI18n()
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
      title: t('apiKeyManage.name'),
      key: 'name',
      minWidth: 100,
      ellipsis: true,
      tooltip: true
    },
    {
      title: t('explore.newExperienceCenter.apiKey'),
      key: 'apiKey',
      minWidth: 150,
      slot: 'apiKey'
    },
    {
      title: t('explore.newExperienceCenter.description'),
      key: 'description',
      minWidth: 80,
      ellipsis: true,
      tooltip: true
    },
    {
      title: t('explore.newExperienceCenter.createdTime'),
      key: 'createdTime',
      minWidth: 100,
      ellipsis: true,
      tooltip: true
    },
    {
      title: t('explore.newExperienceCenter.belongAccount'),
      key: 'createBy',
      minWidth: 100,
      ellipsis: true,
      tooltip: true
    }
  ]

  if (props.showActions) {
    list.push({
      title: t('explore.newExperienceCenter.operation'),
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
    proxy.$Message.success(t('explore.common.copySuccess'))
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
