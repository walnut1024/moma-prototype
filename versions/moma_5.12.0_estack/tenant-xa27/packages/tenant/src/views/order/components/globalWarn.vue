<!--
 * @Date: 2025-08-15 15:58:51
 * @LastEditors: jiaxiaolei jiaxiaolei@cmss.chinamobile.com
 * @LastEditTime: 2025-08-18 16:48:30
 * @FilePath: \aiops-web-public\src\views\console\components\operDashboardOnlineTip.vue
-->
<template>
  <div class="fixed-tooltip">
    <e-tooltip
      theme="light"
      placement="left"
      transfer
      max-width="295"
      @on-popper-show="showWarn = true"
      @on-popper-hide="showWarn = false"
    >
      <div
        class="fixed-bottom-right"
        :class="showWarn ? 'active-div' : ''"
      >
        <img
          :src="showWarn ? hoverImg : noHoverImg"
          alt=""
          width="18"
          height="18"
        />
      </div>
      <template #content>
        <div class="warn-container">
          <div class="inner-top">{{ $t('orderManage.order.globalWarn.greeting') }}</div>
          <div class="inner-top">{{ $t('orderManage.order.globalWarn.harmfulInfoWarning') }}</div>
          <div class="inner-block">{{ $t('orderManage.order.globalWarn.reportZone') }}</div>
          <div
            class="inner-click"
            @click="onToReport"
          >
            {{ $t('orderManage.order.globalWarn.onlineReport') }}
          </div>
          <div class="inner-phone">{{ $t('orderManage.order.globalWarn.reportPhone') }}</div>
          <div class="inner-phone">{{ $t('orderManage.order.globalWarn.smsPlatform') }}</div>
          <div
            class="inner-click"
            @click="onToManage"
          >
            {{ $t('orderManage.order.globalWarn.reportPolicy') }}
          </div>
          <img
            class="bottom-img"
            src="@/assets/img/globalAlert/bottomImg.png"
            alt=""
            width="260"
            height="68"
          />
        </div>
      </template>
    </e-tooltip>
  </div>
</template>
<script setup>
import { ref } from 'vue'
import { opLink } from '@/utils/opLink'
import { useAppConfig } from '@/utils/appConfig'
import noHoverImg from '@/assets/img/globalAlert/noHover.svg'
import hoverImg from '@/assets/img/globalAlert/hover.svg'

const showWarn = ref(false)
const config = useAppConfig()

const onToReport = () => {
  window.open(opLink('feedbackUrl'), '_blank')
}
const onToManage = () => {
  window.open(opLink('infoReportUrl'), '_blank')
}
</script>
<style lang="scss" scoped>
.fixed-tooltip {
  position: fixed; /* 固定定位，相对于视口 */
  bottom: 265px; /* 距离视口底部 100px */
  right: 40px; /* 距离视口右侧 0（靠右） */
  z-index: 1000;
}
.fixed-bottom-right {
  position: fixed; /* 固定定位，相对于视口 */
  bottom: 250px; /* 距离视口底部 100px */
  right: 0; /* 距离视口右侧 0（靠右） */
  width: 40px;
  height: 40px;
  background-color: white;
  border-radius: 4px 0px 0px 4px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  cursor: pointer;
}
.active-div {
  background-color: #007bff; /* 更换容器背景色 */
}

.warn-container {
  padding: 10px;
  font-size: 12px;
  line-height: 18px;
  .inner-top {
    color: #f04134;
  }
  .inner-block {
    color: #000000;
    font-weight: 600;
    font-size: 16px;
    margin: 15px 0;
  }
  .inner-click {
    color: #337dff;
    text-decoration: underline;
    margin: 5px 0;
    cursor: pointer;
  }
  .inner-phone {
    color: #888;
  }
  .bottom-img {
    margin-top: 15px;
  }
}
</style>
