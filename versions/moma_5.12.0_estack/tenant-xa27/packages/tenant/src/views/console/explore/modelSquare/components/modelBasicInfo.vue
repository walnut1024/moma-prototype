<template>
  <div class="details-card xa-surface">
    <div class="xa-card-title card-title modelName">
      <div>
        <div class="border"></div>
        {{ route.query.modelName }}
      </div>
    </div>
    <div class="card-tags">
      <div
        v-for="(item, index) in modelInfo.tags.filter((s) => s.text)"
        :key="index"
        :class="`tag-item ${item.type}`"
      >
        <e-tooltip
          :content="item.label"
          :disabled="!item.label"
          placement="top"
          :offset="10"
        >
          <CheckEllipsis
            :content="item.text"
            text-color="#5C6A87"
          />
        </e-tooltip>
      </div>
    </div>
    <div class="card-desc">
      {{ modelInfo.desc }}
    </div>
    <div class="card-footer">
      <div v-if="modelInfo.updatedTime">{{ $t('explore.modelSquare.updatedAt') }} {{ modelInfo.updatedTime }}</div>
      <e-divider
        type="vertical"
        v-if="modelInfo.operate"
      />
      <div>{{ modelInfo.operate }}</div>
    </div>
    <div
      v-if="modelInfo.modelName === 'DeepSeek-R1'"
      class="card-footer"
    >
      {{ $t('explore.modelSquare.deepseekR1Notice') }}
    </div>
  </div>
</template>

<script setup>
import { useAppConfig } from '@/utils/appConfig'
import { useRoute } from 'vue-router'
import { modelTagColorMap } from '@/utils/common'
import CheckEllipsis from '@/views/console/components/CheckEllipsis.vue'
import PoolPop from './poolPop.vue'

const config = useAppConfig()
const route = useRoute()
const props = defineProps({
  modelInfo: Object
})
const emit = defineEmits(['clickTune', 'clickDeploy'])
const onClickTune = () => {
  emit('clickTune')
}
const onClickDeploy = () => {
  emit('clickDeploy')
}
</script>

<style scoped lang="scss">
.details-card {
  border-radius: 16px;
  padding: 20px;
  margin-bottom: 20px;
  background: white;
  background-image: url('@/assets/img/modelSquare/modelDetailsBg.png');
  background-repeat: no-repeat;
  background-position: right center;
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
    &.modelName {
      font-size: 28px;
      .border {
        height: 28px;
        margin-right: 20px;
      }
    }
  }
  .card-tags {
    display: flex;
    .tag-item {
      padding: 4px 8px;
      width: fit-content;
      border-radius: 4px;
      margin-right: 6px;
      margin-bottom: 12px;
      max-width: 16%;
      background: #eff1f7;
      :deep(.haloe-tooltip) {
        display: block;
        .haloe-tooltip-rel {
          display: block;
        }
      }
      //&.recommend {
      //  color: #4c80ff;
      //  background: rgb(228, 237, 255);
      //}
      //&.type {
      //  color: #a06df9;
      //  background: rgb(239, 230, 255);
      //}
      //&.params {
      //  color: #616f8c;
      //  background: rgb(238, 240, 243);
      //}
      //&.model-series {
      //  color: #f4840a;
      //  background: rgb(254, 242, 230);
      //}
      //&.price {
      //  color: #ed5612;
      //  background: rgb(254, 242, 230);
      //}
    }
  }
  .card-desc {
    width: 70%;
    color: #5e5e65;
    font-size: 12px;
    margin-bottom: 10px;
  }
  .card-footer {
    color: #1f1f21;
    display: flex;
    align-items: center;
    margin-top: 5px;
  }
}
:deep(.haloe-divider-vertical) {
  height: 16px;
  top: 0;
  background: #ababab;
}
</style>
