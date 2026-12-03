<template>
  <eDrawer
    :title="$t('explore.modelSquare.applyRecord')"
    v-model="applyRecord"
    width="540"
  >
    <div
      class="block"
      v-for="item in applicationRecords"
      :key="item.reviewId"
    >
      <e-row class="eRow">
        <e-col
          class="eCol"
          span="4"
          >{{ $t('explore.modelSquare.applyStatus') }}</e-col
        >
        <e-col span="18">
          <div>
            <span v-if="item.reviewStatus === 'NEW'">
              <img
                src="@/assets/img/loading.svg"
                width="14"
                style="margin-bottom: -3px"
              />
            </span>
            <e-icon
              v-else
              :type="applicationStatusMap[item.reviewStatus]?.icon"
              :color="applicationStatusMap[item.reviewStatus]?.iconColor"
              :size="14"
            >
            </e-icon>
            <span style="margin-left: 5px">{{ applicationStatusMap[item.reviewStatus]?.text }}</span>
          </div>
        </e-col>
      </e-row>
      <e-row class="eRow">
        <e-col
          class="eCol"
          span="4"
          >{{ $t('explore.modelSquare.applyTime') }}</e-col
        >
        <e-col span="18">{{ item.applyTime }}</e-col>
      </e-row>
      <e-row class="eRow">
        <e-col
          class="eCol"
          span="4"
          >{{ $t('explore.modelSquare.companyName') }}</e-col
        >
        <e-col span="18">{{ item.companyName }}</e-col>
      </e-row>
      <e-row class="eRow">
        <e-col
          class="eCol"
          span="4"
          >{{ $t('explore.modelSquare.customerName') }}</e-col
        >
        <e-col span="18">{{ item.contactName }}</e-col>
      </e-row>
      <e-row class="eRow">
        <e-col
          class="eCol"
          span="4"
          >{{ $t('explore.modelSquare.contactPhone') }}</e-col
        >
        <e-col span="18">{{ item.contactPhone }}</e-col>
      </e-row>
      <e-row class="eRow">
        <e-col
          class="eCol"
          span="4"
          >{{ $t('explore.modelSquare.usageScenario') }}</e-col
        >
        <e-col span="18">{{ item.usageScenario }}</e-col>
      </e-row>
      <e-row class="eRow">
        <e-col
          class="eCol"
          span="4"
          >{{ $t('explore.modelSquare.attachment') }}</e-col
        >
        <e-col span="18"
          ><e-icon
            color="#1A6AFF"
            type="download"
            :size="14"
          >
          </e-icon>
          <a
            style="margin-left: 5px"
            @click="onDownload(item)"
            >{{ item.attachmentName }}</a
          ></e-col
        >
      </e-row>
    </div>
  </eDrawer>
</template>

<script setup>
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useProxy } from '@/utils/vueApis'
import { applicationStatusMap } from '@/utils/common'
import { downloadFile } from '@/api/modelSquare'

const { t } = useI18n()
const proxy = useProxy()
const props = defineProps({
  applicationRecords: Array
})

const applyRecord = ref(false)

const onDownload = (row) => {
  downloadFile(row.attachmentId).then((res) => {
    // 将文件设定为blob类型
    const blob = new Blob([res], { type: 'blob' })
    const link = document.createElement('a')
    link.href = window.URL.createObjectURL(blob)
    link.download = row.attachmentName
    link.click()
    link.remove()
    proxy.$Message.success(t('explore.modelSquare.downloadSuccess'))
  })
}

defineExpose({ applyRecord })
</script>

<style scoped lang="scss">
.block {
  margin: 4px;
  margin-bottom: 35px;
  color: #555;
}
.eRow {
  margin-bottom: 10px;
  .eCol {
    color: #999;
  }
}
</style>
