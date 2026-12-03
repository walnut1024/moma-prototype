<template>
  <div class="details-card xa-surface">
    <div class="xa-card-title card-title">
      <div>
        <div class="border"></div>
        {{ $t('explore.modelSquare.modelDeploy') }}
      </div>
    </div>
    <e-alert type="warning">
      <span>{{ $t('explore.modelSquare.gpuConfigWarning') }}</span>
      <span>{{ deployConfig }}</span>
    </e-alert>
    <e-steps
      :current="null"
      class="step-more-content"
    >
      <e-step :title="$t('explore.modelSquare.createDeployTask')">
        <template #content>
          {{ $t('explore.modelSquare.createDeployTaskDesc') }}
          <PoolPop
            :btn-text="$t('explore.modelSquare.goCreateDeployTask')"
            :support-pool="modelInfo.deployPoolIds"
            @onChangePool="(poolObj) => onChangePool(poolObj, 'deploy', modelInfo)"
            type="text"
          />
        </template>
      </e-step>
      <e-step
        :title="$t('explore.modelSquare.experienceModel')"
        :content="$t('explore.modelSquare.experienceModelDesc')"
      >
      </e-step>
    </e-steps>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import _ from 'lodash-es'
import PoolPop from './poolPop.vue'

const { t } = useI18n()
const props = defineProps({
  modelInfo: Object
})
const emit = defineEmits(['clickDeploy'])

const deployConfig = computed(() => {
  let minPcs = null
  let gpuType = null
  _.forIn(props.modelInfo.deployOptions, (outerValue) => {
    if (_.isObject(outerValue)) {
      _.forIn(outerValue, (gpuValue, gpuKey) => {
        if (_.isObject(gpuValue) && _.has(gpuValue, 'minPcs')) {
          minPcs = gpuValue.minPcs
          gpuType = gpuKey
        }
      })
    }
  })
  if (minPcs !== null && gpuType !== null) {
    return t('explore.modelSquare.minGpuConfig', { count: minPcs, type: gpuType })
  } else {
    return ''
  }
})

const onCreateDeploy = () => {
  emit('clickDeploy')
}
const onChangePool = (poolObj, type, item) => {
  emit('onChangePool', poolObj, type, item)
}
</script>

<style scoped lang="scss">
.details-card {
  border-radius: 16px;
  background: #fff;
  padding: 20px;
  .card-title {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 10px;
    color: #1f1f21;
    font-size: 16px;
    font-weight: 500;
    > div {
      display: flex;
      align-items: center;
    }
    .border {
      height: 18px;
      width: 4px;
      background: rgb(26, 106, 255);
      margin-right: 10px;
    }
  }
}
:deep(.haloe-alert-warning) {
  border: 1px solid rgb(249, 217, 155);
  border-radius: 8px;
  background: rgb(253, 245, 230);
}
.step-more-content {
  margin-top: 16px;
  width: 66.6%;
  :deep(.haloe-steps-item:last-child) {
    flex: 1;
  }
}
:deep(.haloe-steps-content) {
  margin-right: 80px;
}
</style>
