<template>
  <div class="banner">
    <div>{{ $t('global.marketBannerTitle') }}</div>
    <!-- <div class="button-container">
      <div class="title">2500万tokens免费体验，新老客户免费体验30天</div>
      <e-button
        type="primary"
        size="small"
        @click="handleClick"
      >
        立即体验
        <e-icon type="run"> </e-icon>
      </e-button>
    </div> -->
  </div>
  <MarketingInstructionModal
    @updateExperienceInfo="updateExperienceInfo"
    ref="marketingModalRef"
  />
  <FeedBackInfo ref="feedBackInfoRef" />
</template>
<script setup>
import { originUrl } from '@moma/shared'
import { useAppConfig } from '@/utils/appConfig'
import { ref } from 'vue'
import store from '@/store'
import FeedBackInfo from '@/views/console/components/feedBackInfo'
import MarketingInstructionModal from '@/views/console/explore/newExperienceCenter/components/marketingInstruction.vue'
import { useRoute } from 'vue-router'

const route = useRoute()
const marketingModalRef = ref()
const feedBackInfoRef = ref()

const { userInfo } = store.userStore
const config = useAppConfig()

const updateExperienceInfo = () => {
  marketingModalRef.value.isModalVisible = false
  window.open(`${originUrl('/estack/web/icp/console/modelSquare')}?poolId=${route.query.poolId}&projectId=${route.query.projectId}`, '_blank')
}

const handleClick = () => {
  if (!userInfo?.isCustomer) {
    feedBackInfoRef.value.isModalVisible = true
  } else {
    marketingModalRef.value.isModalVisible = true
  }
}
</script>
<style lang="scss" scoped>
.banner {
  width: 100%;
  height: 80px;
  background-image: url('@/assets/img/market-bg.png');
  background-size: cover;
  padding: 16px 0 0 48px;

  .button-container {
    display: flex;
    align-items: center;
    gap: 20px;

    .title {
      font-size: 16px;
      font-weight: 500;
      color: #000000;
    }
  }
}
</style>
