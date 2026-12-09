<template>
  <div
    class="value"
    v-if="apiObj.apiKey"
  >
    <span v-if="apiObj.isEncript">***************</span>
    <CheckEllipsis
      style="flex: 1; overflow: hidden"
      v-else
      :content="aesDecrypt(apiObj.apiKey, cryptKey) || '--'"
    >
      {{ aesDecrypt(apiObj.apiKey, cryptKey) || '--' }}
    </CheckEllipsis>

    <span
      v-if="apiObj.apiKey"
      class="operation-icon"
    >
      <e-icon
        style="cursor: pointer; margin: 0 10px"
        :type="!apiObj.isEncript ? 'display' : 'hide'"
        @click="onChangeEncript"
        color="#357dff"
      >
      </e-icon>
    </span>
  </div>
  <div
    class="value"
    v-else
  >
    {{ apiObj.secretPreview || '--' }}
  </div>
</template>
<script setup>
/* eslint-disable vue/no-mutating-props */
import { ref } from 'vue'
import { useProxy } from '@/utils/vueApis.js'
import { cryptKey } from '@/utils/common'
import { aesDecrypt } from '@/utils/rsaDecrypt.js'
import CheckEllipsis from '@/views/console/components/CheckEllipsis.vue'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
const props = defineProps({
  tableData: {
    type: Array,
    default: () => []
  },
  apiObj: {
    type: Object,
    default: () => {
      return { apiKey: '', isEncript: true }
    }
  }
})

const proxy = useProxy()

const viewApiKey = ref(false)

const onChangeEncript = () => {
  props.apiObj.isEncript = !props.apiObj.isEncript
  props.tableData.find((item) => {
    if (item.id === props.apiObj.id) {
      item.isEncript = props.apiObj.isEncript
    }
  })
}

const onCopySuccess = () => {
  proxy.$Message.success(t('explore.common.copySuccess'))
}

const onCopyError = () => {
  proxy.$Message.error(t('explore.newExperienceCenter.copyFailed'))
}
</script>
<style lang="scss" scoped>
.operation-icon {
  display: flex;
  align-items: center;
  justify-content: center;
}
.label {
  white-space: nowrap;
  color: #1f1f21;
  font-weight: 500;
}
.value {
  word-break: break-all !important;
  color: #7d7e87;
  display: flex;
  align-items: center;
  overflow: hidden;
  .link {
    color: #1a6aff;
    cursor: pointer;
    display: flex;
    align-items: center;
  }
  .callpath-value {
    &:not(:last-child) {
      margin-bottom: 10px;
    }
  }
}
</style>
