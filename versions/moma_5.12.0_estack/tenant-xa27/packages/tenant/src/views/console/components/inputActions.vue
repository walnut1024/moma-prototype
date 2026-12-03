<template>
  <div class="input-actions">
    <e-tooltip
      :offset="10"
      placement="top"
      :disabled="isFileDisabled && !isNotAgentDebugUpload"
      :style="{ height: type === 'agentDebug' ? '20px' : 'auto' }"
    >
      <template #content>
        <div v-if="isNotAgentDebugUpload">{{ $t('consoleComponents.upload.saveAgentFirst') }}</div>
        <div v-else-if="uploadList.length >= documentNum">{{ $t('consoleComponents.upload.uploadedCount', { count: documentNum }) }}</div>
        <div
          class="upload-requirements"
          v-else
        >
          <ul v-if="isExpFile">
            <li>
              <span>{{ $t('consoleComponents.upload.fileCountTen') }}</span>
            </li>
            <li>
              <span>
                {{ $t('consoleComponents.upload.expFileTypesPrefix') }}
                <span v-if="isExpFile">{{ $t('consoleComponents.upload.expFileTypesSuffix') }}</span>
              </span>
            </li>
            <li>
              <span>{{ $t('consoleComponents.upload.fileSize') }}</span>
            </li>
            <div>{{ $t('consoleComponents.upload.expDocSize') }}</div>
            <div>{{ $t('consoleComponents.upload.expTextSize') }}</div>
            <div>{{ $t('consoleComponents.upload.expPdfSize') }}</div>
            <div>{{ $t('consoleComponents.upload.expPptSize') }}</div>
            <div>{{ $t('consoleComponents.upload.expSheetSize') }}</div>
            <div>{{ $t('consoleComponents.upload.expImageSize') }}</div>
            <div>{{ $t('consoleComponents.upload.expMobiSize') }}</div>
            <div>{{ $t('consoleComponents.upload.expEpubSize') }}</div>
          </ul>
          <ul v-else>
            <li>
              <span>{{ $t('consoleComponents.upload.fileCountTen') }}</span>
            </li>
            <li style="margin-bottom: 0">{{ $t('consoleComponents.upload.agentFileTypesLine1') }}</li>
            <div>{{ $t('consoleComponents.upload.agentFileTypesLine2') }}</div>
            <li>
              <span>{{ $t('consoleComponents.upload.fileSize') }}</span>
            </li>
            <div>{{ $t('consoleComponents.upload.agentDocSize') }}</div>
            <div>{{ $t('consoleComponents.upload.agentTextSize') }}</div>
            <div>{{ $t('consoleComponents.upload.agentSheetSize') }}</div>
            <div>{{ $t('consoleComponents.upload.agentImageSize') }}</div>
            <div>{{ $t('consoleComponents.upload.agentMobiEpubSize') }}</div>
          </ul>
        </div>
      </template>
      <!-- 文件上传：江苏在顶层 features.fileUpload=false 屏蔽 -->
      <div
        v-if="fileUploadEnabled"
        class="file-item"
        :class="{ disabled: uploadList.length >= documentNum || isFileDisabled }"
      >
        <e-upload
          multiple
          action=""
          :before-upload="beforeFileUpload"
          ref="uploadRef"
          :show-upload-list="false"
          @click.native="isMaxFileLimitErrorShown = false"
        >
          <div
            class="image-container"
            :class="{ agentDebug: type === 'agentDebug' }"
          >
            <img
              src="@/assets/img/agent/addFile.svg"
              v-if="type === 'agentDebug'"
              class="add-icon"
            />
            <e-icon
              type="attach"
              size="24"
              v-else
            >
            </e-icon>
          </div>
        </e-upload>
      </div>
    </e-tooltip>
  </div>
</template>

<script setup>
import { useAppConfig } from '@/utils/appConfig'
import { computed, onUnmounted, ref } from 'vue'
import { axiosInstance } from '@/api/request.js'
import { getCmecToken } from '@/utils/cookie'
import { getPlatform } from '@moma/shared'
import { useProxy } from '@/utils/vueApis'
import { fetchEventSource } from '@microsoft/fetch-event-source'
import { getFileIcon, uploadStatusMap } from '@/views/console/constants'
import { useRoute } from 'vue-router'
import { v4 as uuidv4 } from 'uuid'

const props = defineProps({
  // 如果是体验中心用这个字段，其余均为智能体模块
  isExpFile: {
    type: Boolean,
    default: false
  },
  isFileDisabled: {
    type: Boolean,
    default: false
  },
  uploadUrl: String,
  sseUrl: String,
  type: String,
  chatId: [String, undefined]
})
const proxy = useProxy()
const route = useRoute()
const { t } = useI18n()
const config = useAppConfig()
// 文件上传开关：默认开启；江苏在顶层 features.fileUpload=false 屏蔽
const fileUploadEnabled = computed(() => config?.features?.fileUpload !== false)
const ctrl = ref()
const uploadList = ref([])
const uploadFileIds = ref([])
const isMaxFileLimitErrorShown = ref(false)
const documentNum = 10
const isNotAgentDebugUpload = computed(() => {
  return props.type === 'agentDebug' && !route.query.agentId
})

const beforeFileUpload = (file) => {
  if (uploadList.value.length >= documentNum) {
    if (!isMaxFileLimitErrorShown.value) {
      proxy.$Message.error(t('consoleComponents.upload.maxFiles', { count: documentNum }))
      isMaxFileLimitErrorShown.value = true
    }
    return false
  }
  isMaxFileLimitErrorShown.value = false

  let uploadInfo = {
    fileInfo: file,
    uploadProgress: 0,
    uploadFileId: '',
    uploadStatus: null, // 上传状态
    extractStatus: null, // 解析状态
    isValidFile: true,
    abortController: new AbortController(), // 为每个文件创建独立的 AbortController
    storagePath: '',
    parsedStoragePath: '',
    fileType: '',
    fileId: '',
    uuid: uuidv4(),
    fileIcon: getFileIcon(file.name)
  }

  // const fileIndex = uploadList.value.map((f) => f.fileInfo.name).lastIndexOf(file.name)
  const pattern = props.isExpFile
    ? /\.(doc|docx|md|txt|pdf|ppt|pptx|csv|xls|xlsx|mobi|epub|png|jpg|jpeg|json?)$/i
    : /\.(doc|docx|pdf|ofd|wps|md|txt|html|htm|json|jsonl|csv|xls|xlsx|et|png|jpg|jpeg|bmp|gif|mobi|epub?)$/i

  if (file.name.length <= 0) {
    uploadInfo.isValidFile = false
    proxy.$Message.error(t('consoleComponents.upload.emptyFileName'))
    return false
  } else if (
    ['md', 'txt', 'png', 'jpg', 'jpeg', 'json', 'bmp', 'gif', 'jsonl', 'html', 'htm'].includes(file.name.split('.').pop().toLowerCase()) &&
    file.size > 10 * 1024 * 1024
  ) {
    uploadInfo.isValidFile = false
    proxy.$Message.error(t('consoleComponents.upload.fileOverSize', { name: file.name, size: '10M' }))
    return false
  } else if (file.size > 20 * 1024 * 1024) {
    uploadInfo.isValidFile = false
    proxy.$Message.error(t('consoleComponents.upload.fileOverSize', { name: file.name, size: '20M' }))
    return false
  } else if (file.size === 0) {
    uploadInfo.isValidFile = false
    proxy.$Message.error(t('consoleComponents.upload.fileSizeZero', { name: file.name }))
    return false
  } else if (!pattern.test(file.name)) {
    uploadInfo.isValidFile = false
    proxy.$Message.error(t('consoleComponents.upload.unsupportedFileType', { name: file.name }))
    return false
  }

  uploadInfo.isValidFile = true

  uploadList.value.push(uploadInfo)

  const formData = new FormData()
  formData.append('file', file)

  const uploadUrl = props.isExpFile ? props.uploadUrl : props.uploadUrl + `/chat/${props.chatId}`
  const findIndex = uploadList.value.findIndex((info) => info.uuid === uploadInfo.uuid)

  axiosInstance
    .post(uploadUrl, formData, {
      headers: {
        'Content-Type': 'multipart/form-data'
      },
      signal: uploadList.value[findIndex]?.abortController?.signal,
      onUploadProgress: (progressEvent) => {
        if (progressEvent.lengthComputable) {
          let curValue = ((progressEvent.loaded / progressEvent.total) * 100).toFixed(0)
          if (uploadList.value[findIndex]) uploadList.value[findIndex].uploadProgress = curValue
        }
      }
    })
    .then((res) => {
      if (res.result) {
        if (props.isExpFile) {
          uploadFileIds.value.push(res.result.documentId)
          uploadList.value[findIndex].uploadFileId = res.result.documentId
          sseConnectUpLoad(props.sseUrl, JSON.stringify(res.result), res.result.documentId)
        } else {
          uploadList.value[findIndex].uploadFileId = res.result
          sseConnectUpLoad(props.sseUrl + res.result + `/chat/${props.chatId}`, null, res.result)
        }
      }

      setTimeout(() => {
        uploadList.value[findIndex].uploadProgress = 100
      }, 500)
    })
    .catch((error) => {
      console.error(t('consoleComponents.upload.uploadFailedLog'), error)
      uploadList.value[findIndex].uploadStatus = uploadStatusMap.UPLOAD_FAILED
    })

  return false
}
const sseConnectUpLoad = (sseUrl, params, fileId) => {
  const uploadedInfo = uploadList.value.find((s) => s.uploadFileId === fileId)
  try {
    fetchEventSource(sseUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        project_id: sessionStorage.getItem('project_id'),
        Authorization: getCmecToken() ? `Bearer ${getCmecToken()}` : '',
        ...getPlatform().requestHeaders,
        estack_project_id: JSON.parse(sessionStorage.getItem('projectInfo'))?.ecscProjectId
      },
      body: params,
      openWhenHidden: true, // 取消visibilityChange事件
      signal: uploadedInfo?.abortController?.signal, // 使用当前文件的 AbortSignal
      onopen: (response) => {
        if (!response.ok) {
          proxy.$Message.error(t('consoleComponents.upload.parseError'))
        } else {
          console.log(t('consoleComponents.upload.sseConnectedLog'))
        }
      },
      onmessage(msg) {
        const data = JSON.parse(msg.data)
        uploadedInfo.extractStatus = data.status
        if (props.isExpFile) {
          uploadedInfo.fileType = data.fileType
          uploadedInfo.storagePath = data.storagePath
          uploadedInfo.parsedStoragePath = data.parsedStoragePath
          uploadedInfo.fileId = data.documentId
        }
        if (props.isExpFile && data.status === uploadStatusMap.UPLOAD_FAILED) {
          uploadedInfo.uploadStatus = uploadStatusMap.UPLOAD_FAILED
        }
        if (
          [uploadStatusMap.EXTRACT_SUCCESS, uploadStatusMap.EXTRACT_FAILED, uploadStatusMap.EXTRACT_BLANK, uploadStatusMap.FAILED].includes(
            data.status
          )
        ) {
          stopSse(fileId) // 停止当前文件的 SSE 连接
        }
      },
      onerror(err) {
        stopSse(fileId)
        throw err
      },
      onclose() {
        console.log(t('consoleComponents.upload.connectionClosedLog'))
      }
    })
  } catch (error) {
    console.error('Failed to start SSE:', error)
  }
}

const stopSse = (fileId) => {
  uploadList.value.find((s) => s.uploadFileId === fileId)?.abortController.abort() // 停止当前文件的 SSE 连接
}

onUnmounted(() => {
  uploadList.value.forEach((uploadInfo) => {
    if (uploadInfo.abortController) {
      uploadInfo.abortController.abort()
    }
  })
})

const onRemove = (index, item) => {
  uploadList.value.find((s) => s.uuid === item.uuid)?.abortController.abort() // 停止当前文件的 SSE 连接
  uploadList.value = uploadList.value.filter((file) => file.uuid !== item.uuid)
  // uploadList.value.splice(index, 1)
}

defineExpose({
  uploadList,
  onRemove
})
</script>

<style lang="scss" scoped>
.input-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 8px;
  .file-item {
    cursor: pointer;
    &.disabled {
      cursor: not-allowed;
      pointer-events: none;
      i {
        color: #9d9ea9;
      }
    }
    i {
      color: #5c6a87;
    }
    &:hover {
      border-radius: 4px;
      background: rgb(246, 247, 251);
      i {
        color: #4787ff;
      }
    }
  }
  .image-container {
    padding: 3px 8px;
    &.agentDebug {
      padding: 0;
    }
    .add-icon {
      &:hover {
        content: url('@/assets/img/agent/addFileHover.svg');
      }
    }
  }
}

.upload-requirements {
  color: #fff;
  border-radius: 8px;
  // width: 350px;
}

.upload-requirements ul {
  list-style-type: none;
  padding: 0;
  margin: 0;
}

.upload-requirements li {
  display: flex;
  margin-bottom: 5px;
  align-items: flex-start;
}

.upload-requirements div {
  margin-left: 25px;
}

.upload-requirements li::before {
  content: '•';
  color: white;
  font-size: 18px;
  margin-right: 8px;
  line-height: 1;
}

.upload-requirements li span {
  flex: 1;
  font-size: 12px;
}
:deep(.haloe-tooltip-inner) {
  max-width: 100%;
}
:deep(.haloe-upload-list) {
  margin-top: 0;
}
</style>
