<template>
  <div class="upload-files">
    <span
      v-if="showLeftBtn && type !== 'agentDebug'"
      @click="scrollLeft"
      class="scroll-btn left"
    >
      <img
        @click="scrollLeft"
        src="@/assets/img/experience/left-icon.svg"
        width="18"
        height="18"
      />
    </span>
    <div
      class="upload-list"
      :class="{ 'agent-debug': type === 'agentDebug' }"
      ref="scrollContainer"
    >
      <div
        class="upload-item"
        v-for="(item, index) in validUploadList"
        :key="`${index}+${item.fileInfo.name}`"
      >
        <div class="file-name">
          <!-- 上传进度样式 -->
          <div
            v-if="item.uploadProgress < 100"
            class="file-progress-bg"
            :style="{ width: item.uploadProgress + '%' }"
          ></div>
          <div class="file-icon">
            <img
              :src="item.fileIcon"
              width="35"
            />
          </div>
          <div class="document-name">
            <CheckEllipsis
              :content="item.fileInfo.name"
              text-color="#3E3F43"
            />
            <div class="progress-label">
              <!-- todo update 文件上传和解析状态 -->
              <span v-if="item.uploadProgress === 0 && item.uploadStatus !== uploadStatusMap.UPLOAD_FAILED">{{
                $t('consoleComponents.uploadList.pending')
              }}</span>
              <span
                v-if="item.uploadProgress !== 0 && item.uploadProgress < uploadedSuccess && item.uploadStatus !== uploadStatusMap.UPLOAD_FAILED"
                >{{ $t('consoleComponents.uploadList.uploading', { progress: item.uploadProgress }) }}</span
              >
              <span
                v-if="[uploadStatusMap.UPLOAD_FAILED, uploadStatusMap.FAILED].includes(item.uploadStatus)"
                class="upload-error"
                >{{ $t('consoleComponents.uploadList.uploadFailed') }}</span
              >
              <span
                v-if="waitingShow(item)"
                class="progressing"
                >{{ $t('consoleComponents.uploadList.waitingParse') }}</span
              >
              <div
                class="progressing"
                v-if="item.uploadProgress === uploadedSuccess && item.extractStatus === uploadStatusMap.PROCESSING"
              >
                <e-spin />
                {{ $t('consoleComponents.uploadList.parsing') }}
              </div>
              <span
                v-if="[uploadStatusMap.EXTRACT_FAILED, uploadStatusMap.EXTRACT_BLANK, uploadStatusMap.FAILED].includes(item.extractStatus)"
                class="upload-error"
                >{{ $t('consoleComponents.uploadList.busyRetry') }}</span
              >
              <span v-if="item.extractStatus === uploadStatusMap.EXTRACT_SUCCESS">{{ getFileSize(item.fileInfo.size) }}</span>
            </div>
            <div class="delete-btn">
              <e-icon
                class="delete-icon"
                @click="onRemove(index, item)"
                type="close-circle-filled"
                color="#9BA8C8"
                size="18"
              ></e-icon>
            </div>
          </div>
        </div>
      </div>
    </div>
    <span
      v-if="showRightBtn && type !== 'agentDebug'"
      @click="scrollRight"
      class="scroll-btn right"
    >
      <img
        @click="scrollLeft"
        src="@/assets/img/experience/right-icon.svg"
        width="18"
        height="18"
      />
    </span>
  </div>
</template>

<script setup>
import CheckEllipsis from '@/views/console/components/CheckEllipsis.vue'
import { ref, onMounted, watch, nextTick, computed } from 'vue'
import { getFileIcon, getFileSize, uploadStatusMap } from '@/views/console/constants'
const props = defineProps({
  uploadList: Array,
  type: String
})
const uploadedSuccess = 100

const emit = defineEmits(['onRemove'])
const validUploadList = computed(() => {
  return props.uploadList.filter((item) => item.isValidFile)
})
const onRemove = (index, item) => {
  emit('onRemove', index, item)
}

const scrollContainer = ref(null)
const showLeftBtn = ref(false)
const showRightBtn = ref(false)
const checkScroll = () => {
  const el = scrollContainer.value
  if (!el) return

  const { scrollLeft, scrollWidth, clientWidth } = el
  showLeftBtn.value = scrollLeft > 0
  showRightBtn.value = scrollLeft + clientWidth < scrollWidth
}

const scrollLeft = () => {
  scrollContainer.value.scrollLeft -= 260
  nextTick(checkScroll)
}
const scrollRight = () => {
  const scrollAmount = scrollContainer.value.clientWidth / 2
  scrollContainer.value.scrollLeft += scrollAmount
  nextTick(checkScroll)
}
const waitingShow = (item) => {
  const progressMatch = Number(item.uploadProgress) === Number(uploadedSuccess)
  const statusValid = [uploadStatusMap.WAITING, uploadStatusMap.UPLOADING, uploadStatusMap.COMMITTED, null].includes(item.extractStatus)
  const upLoadFail = item.uploadStatus !== uploadStatusMap.UPLOAD_FAILED
  return progressMatch && statusValid && upLoadFail
}
onMounted(() => {
  nextTick(() => {
    checkScroll()
    scrollContainer.value.addEventListener('scroll', checkScroll)
  })
})

watch(
  () => props.uploadList.length,
  () => {
    nextTick(checkScroll)
  }
)
</script>

<style lang="scss" scoped>
.upload-item:hover .delete-btn {
  opacity: 1;
  visibility: visible;
}
.upload-files {
  display: flex;
  position: relative;
  .upload-list {
    list-style: none;
    padding-top: 8px;
    line-height: 25px;
    border-radius: 12px;
    overflow-x: auto;
    -ms-overflow-style: none;
    scrollbar-width: none;
    display: flex;
    // flex-wrap: wrap;
    &.agent-debug {
      display: block;
      width: 100%;
      .upload-item {
        margin-bottom: 12px;
      }
      .file-name {
        width: 100%;
      }
    }
    .upload-item {
      background-color: rgb(246, 247, 251);
      padding: 7px 12px;
      font-size: 12px;
      margin-bottom: 5px;
      position: relative;
      border-radius: 6px;
      color: var(--fzColor);
      margin-right: 12px;
      .progress-label {
        width: 200px;
        margin-right: 15px;
        color: #7d7e87;
        .progressing {
          display: flex;
          align-items: center;
        }
        .upload-error {
          color: #e63a2e;
          margin-right: 10px;
        }
      }
    }

    .file-name {
      display: flex;
      align-items: center;
      .document-name {
        width: calc(100% - 50px);
      }

      .file-icon {
        margin-right: 8px;
        display: flex;
        align-items: center;
      }

      width: 220px;
      z-index: 10;
      .file-progress-bg {
        position: absolute;
        top: 0;
        left: 0;
        bottom: 0;
        background-color: rgb(163, 195, 255, 0.3);
        z-index: 0;
        transition: width 0.4s ease;
        pointer-events: none;
      }

      .file-icon,
      > div {
        position: relative;
        z-index: 1;
        line-height: 20px;
      }
    }
  }

  .delete-btn {
    position: absolute;
    z-index: 10;
    right: -26px;
    top: -15px;
    cursor: pointer;
    visibility: hidden;
  }
}
.scroll-btn {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  z-index: 5;
  opacity: 0.8;
  cursor: pointer;
  pointer-events: auto;
  transition: opacity 0.2s ease;

  &:hover {
    // opacity: 0.8;
    cursor: pointer;
  }

  &.left {
    left: 0;
  }

  &.right {
    right: 0;
  }

  img {
    pointer-events: auto;
  }
}
</style>
