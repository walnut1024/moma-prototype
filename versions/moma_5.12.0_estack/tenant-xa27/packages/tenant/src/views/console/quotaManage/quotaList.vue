<template>
  <consoleComp :new-header="true">
    <template #header>
      <NewHeader
        :title="$t('quotaManage.title')"
        :desc="$t('quotaManage.desc')"
        :img="toolIcon"
        help-url="QUOTA_MANAGE_HELP"
      >
      </NewHeader>
    </template>
    <CustomTable />
  </consoleComp>
</template>

<script setup>
import CustomTable from './components/customTable.vue'
import toolIcon from '@/assets/img/quotaManage.png'
import NewHeader from '@/views/console/components/global/newHeader.vue'
</script>
