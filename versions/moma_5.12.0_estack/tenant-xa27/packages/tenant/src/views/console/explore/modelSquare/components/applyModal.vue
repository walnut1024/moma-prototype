<template>
  <e-modal
    v-model="applyModal"
    width="600"
    :title="$t('explore.modelSquare.applyUse')"
    @on-cancel="onCancelModal"
    :mask-closable="false"
  >
    <e-form
      :model="formItem"
      :label-width="100"
      :rules="ruleValidate"
      ref="applyFormRef"
    >
      <e-alert show-icon>{{ $t('explore.modelSquare.approvalSubmitTip') }}</e-alert>
      <e-formItem
        :label="$t('explore.modelSquare.companyName')"
        prop="companyName"
      >
        <e-input
          v-model.trim="formItem.companyName"
          :placeholder="$t('explore.modelSquare.pleaseInputPlaceholder')"
          :maxlength="200"
          style="width: 200px"
        ></e-input>
      </e-formItem>
      <e-formItem
        :label="$t('explore.modelSquare.contactName')"
        prop="contactName"
      >
        <e-input
          v-model.trim="formItem.contactName"
          :placeholder="$t('explore.modelSquare.pleaseInputPlaceholder')"
          :maxlength="200"
          style="width: 200px"
        ></e-input>
      </e-formItem>
      <e-formItem
        :label="$t('explore.modelSquare.contactPhone')"
        prop="contactPhone"
      >
        <e-input
          v-model.trim="formItem.contactPhone"
          :placeholder="$t('explore.modelSquare.pleaseInputPlaceholder')"
          style="width: 200px"
        ></e-input>
      </e-formItem>
      <e-formItem
        :label="$t('explore.modelSquare.contactEmail')"
        prop="contactEmail"
      >
        <e-input
          v-model.trim="formItem.contactEmail"
          :placeholder="$t('explore.modelSquare.pleaseInputPlaceholder')"
          style="width: 200px"
        ></e-input>
      </e-formItem>
      <e-formItem
        :label="$t('explore.modelSquare.usageScenario')"
        prop="usageScenario"
      >
        <e-input
          v-model="formItem.usageScenario"
          :placeholder="$t('explore.modelSquare.pleaseInputPlaceholder')"
          type="textarea"
          :rows="4"
          :maxlength="500"
          style="width: 330px"
        >
        </e-input>
      </e-formItem>
      <e-formItem
        style="margin-bottom: 0"
        :label="$t('explore.modelSquare.fileUpload')"
        prop="attachmentId"
      >
        <e-upload
          type="drag"
          action=""
          style="width: 330px"
          :before-upload="beforeFileUpload"
        >
          <div style="margin: 15px">
            <div class="upload-text">
              <e-icon
                color="#2A3039"
                type="a-Upload2"
                size="14"
              >
              </e-icon>
              <span style="margin: 0 5px">{{ $t('explore.modelSquare.dragFileHere') }} </span
              ><span style="color: #337dff">{{ $t('explore.modelSquare.clickUpload') }}</span>
            </div>
            <div class="upload-text">{{ $t('explore.modelSquare.supportedExtensions') }}</div>
          </div>
        </e-upload>
        <div class="tips">{{ $t('explore.modelSquare.openSourceLicenseTip') }}</div>
        <div
          v-if="!isValidFile"
          style="color: #e63a2e"
        >
          {{ errMessage }}
        </div>
        <ul
          v-if="uploadList.length > 0"
          class="upload-list"
          :style="{
            '--progress': uploadProgress + '%',
            '--bgColor': isUploadError ? '#fff' : '#337dff',
            '--fzColor': isUploadError ? '#F04134' : '#337dff'
          }"
        >
          <li
            v-for="(item, index) in uploadList"
            :key="index"
          >
            <div class="file-name">{{ item.name }}</div>
            <div>
              <span>{{ uploadProgress }}%</span>
              <span
                class="delete"
                @click="onRemove(index)"
                >{{ $t('explore.modelSquare.delete') }}</span
              >
            </div>
          </li>
        </ul>
      </e-formItem>
    </e-form>
    <template #footer>
      <e-button
        @click="onCancelModal"
        :disabled="buttonLoading"
        >{{ $t('explore.modelSquare.cancel') }}</e-button
      >
      <e-button
        type="primary"
        @click="onModalOk"
        :loading="buttonLoading"
      >
        {{ $t('explore.modelSquare.confirm') }}
      </e-button>
    </template>
  </e-modal>
</template>

<script setup>
import { ref, reactive, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useProxy } from '@/utils/vueApis'
import { createApplication, queryApplicationInfo } from '@/api/modelSquare'
import { BASE_MODEL_URL } from '@/utils/common'
import { axiosInstance } from '@/api/request.js'

const { t } = useI18n()
const emit = defineEmits(['modalCancel', 'refreshModelList'])
const props = defineProps({
  reviewId: String
})

const proxy = useProxy()

const applyModal = ref(false)
const buttonLoading = ref(false)
const applyFormRef = ref()
const formItem = reactive({
  templateReviewId: '',
  modelName: '',
  companyName: '',
  contactName: '',
  contactPhone: '',
  contactEmail: '',
  usageScenario: '',
  attachmentId: '',
  businessDesc: ''
})
const onCancelModal = () => {
  applyModal.value = false
  isValidFile.value = true
  applyFormRef.value.resetFields()
  uploadList.value = []
  emit('modalCancel')
}

const ruleValidate = {
  companyName: [
    {
      required: true,
      message: t('explore.modelSquare.pleaseInputCompanyName'),
      trigger: 'blur'
    }
  ],
  contactName: [
    {
      required: true,
      message: t('explore.modelSquare.pleaseInputContactName'),
      trigger: 'blur'
    }
  ],
  contactPhone: [
    {
      required: true,
      message: t('explore.modelSquare.pleaseInputContactPhone'),
      trigger: 'blur'
    },
    {
      required: true,
      trigger: 'blur',
      validator: (rule, value, callback) => {
        const pattern = props.reviewId ? /^1[*\d]{9}\d$/ : /^1\d{10}$/
        pattern.test(value) ? callback() : callback(new Error(t('explore.modelSquare.pleaseInputCorrectPhone')))
      }
    }
  ],
  contactEmail: [
    {
      required: true,
      message: t('explore.modelSquare.pleaseInputContactEmail'),
      trigger: 'blur'
    },
    {
      required: true,
      trigger: 'blur',
      validator: (rule, value, callback) => {
        const pattern = props.reviewId ? /^[a-zA-Z0-9(\*?)._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/ : /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/
        pattern.test(value) ? callback() : callback(new Error(t('explore.modelSquare.pleaseInputCorrectEmail')))
      }
    }
  ],
  usageScenario: [
    {
      required: true,
      message: t('explore.modelSquare.pleaseInputUsageScenario'),
      trigger: 'blur'
    }
  ],
  attachmentId: [
    {
      required: true,
      message: t('explore.modelSquare.pleaseUploadFile'),
      trigger: 'change'
    }
  ]
}

const isValidFile = ref(true)
const uploadList = ref([])
const uploadProgress = ref(0)
// 校验文件失败的错误信息
const errMessage = ref('')
const isUploadError = ref(false) // 是否上传失败

const beforeFileUpload = (file) => {
  const pattern = /\.(zip|jpeg|jpg|png|pdf)$/i
  if (file.name.length <= 0) {
    isValidFile.value = false
    errMessage.value = t('explore.modelSquare.fileNameEmpty')
    return false
  } else if (file.size > 10 * 1024 * 1024) {
    isValidFile.value = false
    errMessage.value = t('explore.modelSquare.fileSizeExceed10M')
    return false
  } else if (!pattern.test(file.name)) {
    isValidFile.value = false
    errMessage.value = t('explore.modelSquare.supportedExtensions')
    return false
  }
  errMessage.value = ''
  isValidFile.value = true
  const formData = new FormData()
  formData.append('file', file)
  uploadList.value = []
  uploadList.value.push(file)
  axiosInstance
    .post(`${BASE_MODEL_URL}/reviews/upload-attachment`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
        project_id: sessionStorage.getItem('project_id')
      },
      onUploadProgress: (progressEvent) => {
        // 用于上传过程中显示进度条
        if (progressEvent.lengthComputable) {
          // 计算当前进度
          let curValue = ((progressEvent.loaded / progressEvent.total) * 100).toFixed(0)
          uploadProgress.value = parseInt(curValue)
        }
      }
    })
    .then((res) => {
      if (res.attachmentId) {
        formItem.attachmentId = res.attachmentId
        isUploadError.value = false
        applyFormRef.value.validateField('attachmentId')
        proxy.$Message.success(t('explore.modelSquare.importSuccess'))
      }
      setTimeout(() => {
        uploadProgress.value = 100
      }, 500)
    })
    .catch(() => {
      isUploadError.value = true
    })
  return false
}

const onRemove = (index) => {
  uploadList.value.splice(index, 1)
  if (uploadList.value.length === 0) {
    formItem.attachmentId = ''
  }
}

const onModalOk = () => {
  if (!formItem.attachmentId) {
    errMessage.value = t('explore.modelSquare.pleaseUploadFile')
    isValidFile.value = false
    return
  }
  applyFormRef.value.validate((valid) => {
    if (valid) {
      buttonLoading.value = true
      let params = JSON.parse(JSON.stringify(formItem))
      params.templateReviewId = props.reviewId
      createApplication(JSON.parse(JSON.stringify(formItem)))
        .then((res) => {
          if (res) {
            proxy.$Message.success(t('explore.modelSquare.createSuccess'))
            onCancelModal()
            emit('refreshModelList')
          }
        })
        .finally(() => (buttonLoading.value = false))
    }
  })
}

watch(
  () => props.reviewId,
  (val) => {
    if (val) {
      queryApplicationInfo(props.reviewId).then((res) => {
        Object.keys(res).forEach((key) => {
          formItem[key] = res[key]
        })
        formItem.templateReviewId = props.reviewId
        uploadList.value = [{ name: res.attachmentName }]
        uploadProgress.value = 100
      })
    }
  }
)

defineExpose({ applyModal, formItem })
</script>

<style scoped lang="scss">
.tips {
  color: #bbb;
  line-height: 20px;
  margin-bottom: 5px;
}
.upload-text {
  color: #bbb;
  line-height: 20px;
}
.upload-list {
  position: relative;
  color: var(--fzColor);
  list-style: none;
  width: 330px;
  background: rgba(51, 125, 255, 0.1);
  height: 24px;
  line-height: 24px;
  padding: 0 5px;
  border-radius: 12px;
  &::after {
    content: '';
    position: absolute;
    left: 0;
    top: 0;
    bottom: 0;
    background-color: var(--bgColor);
    opacity: 0.15;
    width: var(--progress, 0%); /* 使用CSS变量来设置宽度 */
    transition: width 0.5s ease;
    border-radius: 12px;
  }
  > li {
    display: flex;
    justify-content: space-between;
  }
  .file-name {
    width: 220px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .delete {
    position: relative;
    z-index: 999999;
    margin: 10px;
    cursor: pointer;
  }
}
</style>
