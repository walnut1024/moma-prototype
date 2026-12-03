<template>
  <div
    class="default-page"
    v-if="!pageLoading"
  >
    <e-steps>
      <e-step
        :title="
          i.complete
            ? $t('consoleComponents.defaultPage.completed')
            : currentStep === index
              ? $t('consoleComponents.defaultPage.processing')
              : $t('consoleComponents.defaultPage.incomplete')
        "
        v-for="(i, index) in defaultItemList"
        :key="index"
        :status="i.complete ? 'finish' : currentStep === index ? 'process' : 'wait'"
      />
    </e-steps>
    <div class="default-item">
      <div
        class="item"
        v-for="(item, index) in defaultItemList"
        :key="item.urlName"
      >
        <div v-if="!item.complete">
          <img
            :src="item.img"
            alt=""
          />
          <div class="default-title">{{ item.title }}</div>
          <div>{{ item.tips1 }}</div>
          <div class="default-tips">{{ item.tips2 }}</div>
          <div class="default-btn">
            <e-button
              @click="onToHelpCenter"
              style="margin-right: 10px"
              :disabled="currentStep < index"
              >{{ $t('consoleComponents.defaultPage.productDetails') }}</e-button
            >
            <e-button
              type="primary"
              @click="onToGo(item.urlName)"
              :disabled="currentStep < index"
              >{{ item.btn }}</e-button
            >
          </div>
        </div>
        <div v-else>
          <e-icon
            type="check-circle-filled"
            color="#10C038"
            size="60"
            style="margin-bottom: 60px"
          ></e-icon>
          <div class="default-title">{{ item.title }}</div>
          <div class="default-tips">{{ item.completeTips }}</div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { originUrl } from '@moma/shared'
import { opLink } from '@/utils/opLink'
import { useAppConfig } from '@/utils/appConfig'
import { useRoute } from 'vue-router'
const props = defineProps({
  currentStep: Number,
  defaultItemList: Array,
  pageLoading: Boolean
})
const config = useAppConfig()
const route = useRoute()
const onToHelpCenter = () => {
  window.open(`${opLink('icpHelp')}`, '_blank')
}

const projectNameMap = {
  'CIDC-RP-25': 'maasservericeplatform',
  'CIDC-RP-48': 'maasservericeplatform48'
}

const onToGo = (urlName) => {
  window.open(`${originUrl(config[urlName])}?poolId=${route.query.poolId}&from=maas&projectName=${projectNameMap[route.query.poolId]}`, '_blank')
}
</script>

<style scoped lang="scss">
.default-item {
  display: flex;
  justify-content: space-between;
  margin-top: 20px;
  .item {
    flex: 1 1 33.33%;
    margin-right: 10px;
    box-sizing: border-box;
    background-color: #fff;
    height: 386px;
    &:last-child {
      margin-right: 0;
    }
    > div {
      display: flex;
      flex-direction: column;
      justify-content: center;
      align-items: center;
      height: 100%;
      .default-title {
        font-size: 18px;
        color: #333;
        font-weight: 600;
        margin-bottom: 20px;
      }
      .default-tips {
        margin-bottom: 20px;
        color: #555;
        font-size: 14px;
      }
      .default-btn {
        display: flex;
      }
    }
  }
}
:deep(.haloe-steps) {
  padding: 0 15%;
}
:deep(.haloe-steps-head) {
  background: #f6f7fb;
}
:deep(.haloe-steps-title) {
  background: #f6f7fb;
}
</style>
