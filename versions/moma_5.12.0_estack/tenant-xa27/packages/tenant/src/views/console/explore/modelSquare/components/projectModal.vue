<template>
  <e-modal
    v-model="projectModal"
    width="560"
    :title="type === 'tune' ? $t('explore.modelSquare.createTuningTask') : $t('explore.modelSquare.createDeployTask')"
    @on-cancel="onCancelModal"
    :mask-closable="false"
  >
    <e-form
      :model="formItem"
      :label-width="120"
      :rules="ruleValidate"
      ref="projectFormRef"
    >
      <e-formItem
        :label="$t('explore.modelSquare.selectProjectSpace')"
        prop="projectId"
        style="margin-bottom: 20px"
      >
        <div class="project-select">
          <e-select
            style="width: 240px"
            v-model="formItem.projectId"
            :placeholder="$t('explore.modelSquare.pleaseSelectPlaceholder')"
          >
            <e-option
              v-for="item in projectList"
              :value="item.projectId"
              :key="item.projectId"
            >
              {{ item.projectName }}
            </e-option>
          </e-select>
          <e-icon
            type="restore"
            size="16"
            @click="onRefreshProject"
          />
        </div>
        <div class="bottom-tip">
          {{ $t('explore.modelSquare.noProjectSpaceTip') }}
          <span
            class="click-item"
            @click="onCreateProject"
            >{{ $t('explore.modelSquare.createProjectSpace') }}
            <e-icon
              type="skip"
              size="14"
              style="vertical-align: baseline"
            ></e-icon
          ></span>
        </div>
      </e-formItem>
    </e-form>
    <template #footer>
      <e-button @click="onCancelModal">{{ $t('explore.modelSquare.cancel') }}</e-button>
      <e-button
        type="primary"
        @click="onModalOk"
      >
        {{ $t('explore.modelSquare.confirm') }}
      </e-button>
    </template>
    <loading-circle :is-show-loading="modalLoading" />
  </e-modal>
</template>

<script setup>
import { originUrl } from '@moma/shared'
import { useAppConfig } from '@/utils/appConfig'
import { reactive, ref, computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { queryAllProject } from '@/api/modelSquare'

const { t } = useI18n()
const route = useRoute()
const config = useAppConfig()
const projectModal = ref(false)
const formItem = reactive({
  projectId: ''
})
const projectFormRef = ref(null)
const modalLoading = ref(false)
const props = defineProps({
  type: String,
  allProjects: Array,
  poolId: String,
  modelId: String
})

const projectList = ref([])
const poolId = computed(() => {
  return props.poolId || route.query.poolId
})
const modelId = computed(() => {
  return props.modelId || route.query.modelId
})

const ruleValidate = {
  projectId: [
    {
      required: true,
      message: t('explore.modelSquare.pleaseSelectProjectSpace'),
      trigger: 'change'
    }
  ]
}
const onCancelModal = () => {
  formItem.projectId = ''
  projectModal.value = false
  projectFormRef.value.resetFields()
}

const onCreateProject = () => {
  // icpUrls.project 配置已随 ICP 跨产品跳转收敛移除，未配置时不跳转
  if (!config.order?.icpUrls?.project) return
  window.open(`${originUrl(config.order?.icpUrls?.project)}?poolId=${poolId.value}&from=maas`, '_blank')
}
const onModalOk = () => {
  projectFormRef.value.validate((valid) => {
    if (valid) {
      if (props.type === 'tune') {
        window.open(
          `${originUrl(config.order?.icpUrls?.newTrim)}?poolId=${poolId.value}&projectId=${formItem.projectId}&modelId=${modelId.value}&from=maas`,
          '_blank'
        )
      }
      if (props.type === 'deploy') {
        window.open(
          `${originUrl(config.order?.icpUrls?.newModelInf)}?poolId=${poolId.value}&projectId=${formItem.projectId}&modelId=${modelId.value}&from=maas`,
          '_blank'
        )
      }
      onCancelModal()
    }
  })
}

const onRefreshProject = () => {
  queryAllProject(poolId.value).then((res) => {
    projectList.value = res
  })
}

watch(
  () => props.allProjects,
  (val) => {
    projectList.value = [...val]
  },
  { deep: true }
)

watch(
  () => projectModal.value,
  () => {
    window.parent.postMessage({ isShowMask: projectModal.value })
  }
)

defineExpose({ projectModal, projectFormRef, formItem })
</script>

<style scoped lang="scss">
.project-select {
  display: flex;
  align-items: center;
  i {
    cursor: pointer;
    margin-left: 10px;
    color: #434f67;
    &:hover {
      color: #337dff !important;
    }
  }
}
</style>
