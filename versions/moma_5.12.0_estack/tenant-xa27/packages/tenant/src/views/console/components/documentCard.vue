<template>
  <div class="document-card">
    <div class="file-icon">
      <img
        :src="getFileIcon(file.fileName)"
        width="35"
      />
    </div>
    <div class="document-name">
      <CheckEllipsis
        :content="file.fileName"
        text-color="#3E3F43"
      />
      <div class="document-size">
        {{ file.fileSize }}
      </div>
    </div>
  </div>
</template>

<script setup>
import CheckEllipsis from '@/views/console/components/CheckEllipsis.vue'
import { getFileIcon } from '@/views/console/constants'

const props = defineProps({
  file: Object
})
</script>

<style scoped lang="scss">
.document-card {
  border-radius: 4px;
  background: #fff;
  display: flex;
  align-items: center;
  padding: 8px 16px;
  width: 220px;
  margin-left: auto;
  font-size: 12px;
  .file-icon {
    margin-right: 8px;
    display: flex;
    align-items: center;
  }
  .document-name {
    width: calc(100% - 50px);
    > div {
      line-height: 20px;
    }
  }
  .document-size {
    color: #7d7e87;
  }
}
</style>
