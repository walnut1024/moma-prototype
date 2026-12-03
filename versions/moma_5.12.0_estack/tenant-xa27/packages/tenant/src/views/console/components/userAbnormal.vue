<template>
  <div class="abnormal">
    <div class="main">
      <div class="detail">
        <img
          src="@/assets/img/noPermission.svg"
          alt=""
        />
        <div class="abnormal-information">
          <div class="top">{{ displayTitle }}</div>
          <div
            v-if="showErrorMessage"
            class="tip"
            v-dompurify-html="errorMessage"
          ></div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { opLink } from '@/utils/opLink'
import { useAppConfig } from '@/utils/appConfig'
import { computed } from 'vue'
import useUserStore from '@/store/modules/user'
import useConfigStore from '@/store/modules/config'

const props = defineProps({
  title: {
    type: String,
    default: ''
  },
  showErrorMessage: {
    type: Boolean,
    default: true
  }
})

const useUser = useUserStore()
const config = useAppConfig()
const { t } = useI18n()
const displayTitle = computed(() => props.title || t('consoleComponents.abnormal.noPermission'))

const isEisEnv = computed(() => useAppConfig().platform?.eisEnv)

const errorMessage = computed(() => useUser?.userInfo?.accessInfo?.message && useUser?.userInfo?.accessInfo?.message.replace(/\\/g, ''))

const onGoGuide = () => {
  window.open(`${opLink('userGuide')}`)
}
</script>

<style lang="scss" scoped>
.abnormal {
  height: 100vh;
  overflow: auto;
  background-color: #f6f7fb;
  position: relative;

  .main {
    height: calc(100% - 40px);
    margin: 20px;
    .detail {
      height: 100%;
      min-height: 450px;
      background-color: #fff;
      padding: 80px;
      display: flex;
      flex-direction: column;
      align-items: center;
      img {
        width: 390px;
        height: 192px;
      }
      .abnormal-information {
        text-align: center;
        color: #0f0f10;
        .top {
          margin-top: 40px;
          margin-bottom: 12px;
          font-size: 16px;
          font-weight: 600;
          line-height: normal;
        }
        .tip {
          font-size: 14px;
          font-weight: 400;
          margin-bottom: 10px;
        }
      }
    }
  }
}
</style>
