<template>
  <div
    class="value"
    v-if="apiObj.apiKey"
  >
    <span v-if="apiObj.isEncript">********************</span>
    <CheckEllipsis
      v-else
      style="flex: 1; overflow: hidden"
      :content="safeDecryptApiKey(apiObj.apiKey, cryptKey) || '--'"
    >
      {{ safeDecryptApiKey(apiObj.apiKey, cryptKey) || '--' }}
    </CheckEllipsis>

    <span
      v-if="apiObj.apiKey"
      class="operation-icon"
    >
      <e-tooltip
        content="复制"
        :transfer="true"
        placement="top"
      >
        <e-icon
          type="copy"
          @click="onCopyApiKey(apiObj.apiKey)"
          size="16"
          color="#1a6aff"
          style="cursor: pointer; margin-left: 5px"
          v-show="!apiObj.isEncript"
        ></e-icon
      ></e-tooltip>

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
    {{ apiObj.secretPreview || '—' }}
  </div>
</template>
<script setup>
import { ref } from 'vue'
import { useProxy } from '@/utils/vueApis.js'
import { cryptKey } from '@/utils/common'
import { safeDecryptApiKey } from '@/utils/rsaDecrypt.js'
import useClipboard from 'vue-clipboard3'
import CheckEllipsis from '@/views/console/components/CheckEllipsis.vue'
const { toClipboard } = useClipboard()
const props = defineProps({
  apiObj: {
    type: Object,
    default: () => {
      return { apiKey: '', isEncript: true }
    }
  }
})

const proxy = useProxy()

const viewApiKey = ref(false)

const emit = defineEmits(['toggleEncript'])

const onChangeEncript = () => {
  emit('toggleEncript')
}

const onCopyApiKey = (apikey) => {
  const decryKey = safeDecryptApiKey(apikey, cryptKey)
  if (decryKey) {
    toClipboard(`${decryKey}`)
    proxy.$Message.success('复制成功')
  }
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
.font-disabled {
  color: #9d9ea9;
}
</style>
