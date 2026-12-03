<template>
  <div class="details-card xa-surface">
    <div class="xa-card-title card-title">
      <div>
        <div class="border"></div>
        {{ $t('explore.modelSquare.modelTrain') }}
      </div>
    </div>
    <div class="card-desc">
      {{ $t('explore.modelSquare.trainDesc') }}
    </div>
    <div class="card-train">
      <div
        class="card-train-item"
        v-for="item in tuneDictList"
        :key="item.tuneType"
        @click="onTrainItemClick(item)"
      >
        <div class="train-name">
          <img
            src="@/assets/img/totalTune.svg"
            height="28"
            width="28"
            alt="totalTune"
            v-if="item.tuneType === 'SFT'"
          />
          <img
            src="@/assets/img/efficientTune.svg"
            height="28"
            width="28"
            alt="efficientTune"
            v-if="item.tuneType === 'LoRA'"
          />
          <img
            src="@/assets/img/DPOIcon.svg"
            height="28"
            width="28"
            alt="DPOIcon"
            v-if="item.tuneType === 'DPO'"
          />
          {{ item.tuneName }}
        </div>
        <div class="train-desc">{{ item.tuneDesc }}</div>
      </div>
    </div>
    <div class="card-json">
      <div class="json-desc">{{ $t('explore.modelSquare.trainDataJsonDesc') }}</div>
      <div class="json-code">
        <Preview :text="markdownText" />
      </div>
    </div>
    <div class="card-title">
      <div>
        <div class="border"></div>
        {{ $t('explore.modelSquare.tuningGuide') }}
      </div>
    </div>
    <e-alert type="warning">
      <span>{{ $t('explore.modelSquare.trainGpuConfigWarning') }}</span>
      <span
        v-for="item in tuneConfig"
        :key="item"
        >{{ item }}</span
      >
    </e-alert>
    <e-steps
      :current="null"
      class="step-more-content"
    >
      <e-step :title="$t('explore.modelSquare.dataPreparation')">
        <template #content>
          {{ $t('explore.modelSquare.dataPreparationDesc') }}
          <PoolPop
            :btn-text="$t('explore.modelSquare.icpFile')"
            :support-pool="modelInfo.tunePoolIds"
            @onChangePool="(poolObj) => onChangePool(poolObj, 'file', modelInfo)"
            type="text"
          />
          {{ $t('explore.modelSquare.dataPreparationDescSuffix') }}
        </template>
      </e-step>
      <e-step :title="$t('explore.modelSquare.createTuningTask')">
        <template #content>
          {{ $t('explore.modelSquare.createTuningTaskDesc') }}
          <PoolPop
            :btn-text="$t('explore.modelSquare.goCreateTuningTask')"
            :support-pool="modelInfo.tunePoolIds"
            @onChangePool="(poolObj) => onChangePool(poolObj, 'tune', modelInfo)"
            type="text"
          />
        </template>
      </e-step>
      <e-step :title="$t('explore.modelSquare.getTunedModel')">
        <template #content>
          {{ $t('explore.modelSquare.getTunedModelDesc1') }}
          <PoolPop
            :btn-text="$t('explore.modelSquare.modelInference')"
            :support-pool="modelInfo.deployPoolIds"
            @onChangePool="(poolObj) => onChangePool(poolObj, 'deploy', modelInfo)"
            type="text"
          />
          {{ $t('explore.modelSquare.getTunedModelDesc2') }}
        </template>
      </e-step>
    </e-steps>
  </div>
</template>

<script setup>
import { useAppConfig } from '@/utils/appConfig'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import Preview from '@/views/console/explore/experienceCenter/components/preview.vue'
import PoolPop from './poolPop.vue'

const { t } = useI18n()
const config = useAppConfig()
const emit = defineEmits(['clickFile', 'clickTune', 'clickDeploy'])
const route = useRoute()
const props = defineProps({
  modelInfo: Object,
  tuneDict: Array
})

const tuneDictList = computed(() => {
  const tuneOptionKeys = Object.keys(props.modelInfo.tuneOptions)
  if (tuneOptionKeys.length) {
    return props.tuneDict.filter((item) => tuneOptionKeys.includes(item.tuneType))
  } else {
    return []
  }
})

const selectedTune = ref(tuneDictList.value.length ? tuneDictList.value[0] : null)

const markdownText = computed(() => selectedTune.value?.dataExample || '')

const tuneConfig = computed(() => {
  return props.tuneDict
    .map((item) => {
      const tuneType = item.tuneType
      if (props.modelInfo.tuneOptions.hasOwnProperty(tuneType)) {
        const gpuType = Object.keys(props.modelInfo.tuneOptions[tuneType])[0]
        const minPcs = props.modelInfo.tuneOptions[tuneType][gpuType].minPcs
        return t('explore.modelSquare.tuneGpuConfig', { name: item.tuneName, count: minPcs, type: gpuType })
      }
    })
    .filter((s) => s !== undefined)
})

const onTrainItemClick = (item) => {
  selectedTune.value = item
}

const onGoFile = () => {
  emit('clickFile')
}

const onCreateTune = () => {
  emit('clickTune')
}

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
  margin-bottom: 20px;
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
  .card-desc {
    width: 70%;
    color: #5e5e65;
    font-size: 12px;
    margin-bottom: 10px;
  }
  .card-train {
    display: flex;
    margin-bottom: 15px;
    .card-train-item {
      width: 325px;
      padding: 15px 20px;
      border-radius: 8px;
      box-shadow: 0px 1px 6px 0px rgba(155, 168, 200, 0.4);
      margin-right: 25px;
      background-image: url('@/assets/img/sft.svg');
      background-size: contain;
      background-position: center top;
      background-repeat: no-repeat;
      cursor: pointer;
      .train-name {
        font-size: 14px;
        font-weight: 500;
        color: #1f1f21;
        margin-bottom: 16px;
        display: flex;
        align-items: center;
        img {
          margin-right: 10px;
        }
      }
      .train-desc {
        color: #7d7e87;
        font-size: 12px;
        font-weight: 400;
        line-height: 22px;
      }
    }
  }
  .card-json {
    margin-bottom: 20px;
    .json-code {
      border-radius: 8px;
      background: rgba(232, 240, 255, 0.4);
    }
    .json-desc {
      font-size: 12px;
      color: #5e5e65;
      margin-bottom: 12px;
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
  :deep(.haloe-steps-item:last-child) {
    flex: 1;
  }
}
:deep(.haloe-steps-content) {
  margin-right: 80px;
}
</style>
