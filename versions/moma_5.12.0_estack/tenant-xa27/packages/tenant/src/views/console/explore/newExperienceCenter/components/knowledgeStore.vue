<template>
  <e-modal
    :model-value="props.visible"
    :title="$t('explore.newExperienceCenter.knowledgeFileTitle')"
    @on-cancel="onCancel"
    @on-ok="onOk"
  >
    <span style="color: rgb(125, 126, 135)">{{ $t('explore.newExperienceCenter.selectedFilesInfo') }}</span>
    <e-table
      class="mark-table-demo"
      :columns="columns"
      :data="data"
      @onSelect="handleSelectionAct"
      @onSelectionChange="handleSelectionChange"
      :show-header="headerHadden"
    >
      <template #status="{ row }">
        <span>
          <e-tag
            size="medium"
            :color="row.status"
            dark
            >{{ row.statusLabel }}</e-tag
          >
        </span>
      </template>
      <template #action="{ index }">
        <e-button
          type="text"
          @click="remove(index)"
          >{{ $t('explore.newExperienceCenter.deleteLabel') }}</e-button
        >
      </template>
    </e-table>
    <e-page
      :show-total="true"
      :show-sizer="true"
      :show-elevator="true"
      :total="pageInfo.totalSize"
      :current="pageInfo.offset"
      :page-size="pageInfo.limit"
      :page-size-opts="limitRange"
      @on-change="onPageChange"
    />
  </e-modal>
</template>

<script setup>
import { ref, reactive } from 'vue'
import { useI18n } from 'vue-i18n'
const { t } = useI18n()
const props = defineProps({
  visible: Boolean
})
// const headerHadden = ref(false)
const headerHadden = ref(true)
const onOk = () => {
  console.log('ok')
}

const onCancel = () => {
  console.log('cancel')
}
const pageInfo = reactive({
  offset: 1,
  limit: 6,
  totalPage: 0,
  totalSize: 0
})
const columns = [
  {
    type: 'selection',
    width: 40,
    align: 'left',
    selectable: () => false
  },
  {
    title: t('explore.newExperienceCenter.instanceName'),
    key: 'name'
  },
  {
    title: t('explore.newExperienceCenter.operation'),
    slot: 'action'
  }
]
const onPageChange = (page) => {
  console.log('page:', page)
}
const limitRange = [10, 20, 50, 100]
const data = [
  {
    name: 'CPC-RP-TJ-01',
    status: 'success',
    statusLabel: t('explore.newExperienceCenter.statusSuccess'),
    ip: '123.11.234.2',
    time: '2017-10-20',
    address: t('explore.newExperienceCenter.addressShanghai')
  },
  {
    name: 'CPC-RP-TJ-02',
    status: 'primary',
    statusLabel: t('explore.newExperienceCenter.statusInProgress'),
    ip: '123.11.234.2',
    time: '2017-10-20',
    address: t('explore.newExperienceCenter.addressSuzhou')
  },
  {
    name: 'CPC-RP-TJ-03',
    status: 'warning',
    statusLabel: t('explore.newExperienceCenter.statusWarning'),
    ip: '123.11.234.2',
    time: '2017-10-20',
    address: t('explore.newExperienceCenter.addressGuangzhou')
  },
  {
    name: 'CPC-RP-TJ-04',
    status: 'primary',
    statusLabel: t('explore.newExperienceCenter.statusInProgress'),
    ip: '123.11.234.21',
    time: '2017-10-20',
    address: t('explore.newExperienceCenter.addressSuzhou')
  },
  {
    name: 'CPC-RP-TJ-05',
    status: 'warning',
    statusLabel: t('explore.newExperienceCenter.statusWarning'),
    ip: '123.11.234.22',
    time: '2017-10-20',
    address: t('explore.newExperienceCenter.addressGuangzhou')
  }
]

const remove = (index) => {
  console.log('click:', index)
}

const handleSelectionAct = (selection, selectionData) => {
  console.log('onSelect:', selection, selectionData)
}

const handleSelectionChange = (selection) => {
  console.log('onSelectionChange:', selection)
}
</script>

<style scoped>
.haloe-btn {
  margin-right: 20px;
}
:deep(thead .haloe-checkbox-wrapper) {
  display: none !important;
}
:deep(.haloe-table-header thead th:not(:first-child) .haloe-table-cell) {
  border-left: none;
}
:deep(.haloe-page__opts .haloe-select) {
  width: 80px;
}
</style>
