<template>
  <MarketBanner v-if="!hasInit && userInfo.isInnerUser === false" />
  <div class="right-container">
    <consoleComp :new-header="true">
      <template #header>
        <div class="header">
          <div class="header-img">
            <img src="@/assets/img/modelCheck.svg" />
          </div>
          <div class="content">
            <div class="top">
              <div class="title">{{ $t('explore.statisticsCenter.modelObservation') }}</div>
            </div>
            <div class="bottom">
              <div class="text">{{ $t('explore.statisticsCenter.observationDesc') }}</div>
            </div>
          </div>
        </div>
      </template>
      <!-- <div
        v-if="activeTab === 'default' && hasInit && remainderTokens > 0"
        class="tokens-info"
      >
        <div
          class="alert"
          type="info"
        >
          <div class="icon">
            <img src="@/assets/img/infoIcon.svg" />
          </div>
          <div class="message">
            剩余免费tokens数：{{ formatTokens(remainderTokens) || 0 }}{{ tokensUnit }}，到期时间：{{
              expireTimeTips
            }}；免费tokens体验活动仅支持在华北-呼和浩特资源池使用，其他资源池不支持免费体验。
          </div>
        </div>
      </div> -->
      <div
        v-if="activeTab === 'voice' && hasVoiceInit && (remainVoiceChart > 0 || remainderVoiceDuration > 0)"
        class="tokens-info"
      >
        <div
          class="alert"
          type="info"
        >
          <div class="icon">
            <img src="@/assets/img/infoIcon.svg" />
          </div>
          <!-- <div class="message">
            剩余语音识别时长：{{ remainVoiceDuration || 0 }}秒，剩余语音合成字符数：{{ remainVoiceChart || 0 }}字符， 到期时间：{{
              voiceExpireTime
            }}。
          </div> -->
        </div>
      </div>
      <e-tabs
        v-model="activeTab"
        type="container"
        :animated="false"
        @on-click="onClickTab"
      >
        <e-tab-pane
          :label="$t('explore.statisticsCenter.textVisualVectorSortModel')"
          name="default"
        >
          <div></div>
        </e-tab-pane>
        <!-- <e-tab-pane
          label="语音模型"
          name="voice"
        >
          <div></div>
        </e-tab-pane> -->
      </e-tabs>
      <div class="statistics">
        <DefaultList
          v-if="activeTab === 'default'"
          :checked-million="checkedMillion"
          @changeUnit="changeUnit"
        />
        <VoiceList
          v-if="activeTab === 'voice'"
          :checked-million="checkedMillion"
          @changeUnit="changeUnit"
        />
      </div>
    </consoleComp>
  </div>
</template>

<script setup>
import { opLink } from '@/utils/opLink'
import { useAppConfig } from '@/utils/appConfig'
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useProxy } from '@/utils/vueApis'
import { useI18n } from 'vue-i18n'

import { queryTokenRemain } from '@/api/statisticsCenter'
import { queryExperienceStatus, queryAudioExperienceStatus } from '@/api/experience'
import useConfigStore from '@/store/modules/config'
import MarketBanner from '@/views/console/components/marketBanner.vue'
import DefaultList from './components/defaultList.vue'
import VoiceList from './components/voiceList.vue'
import store from '@/store'
const { userInfo } = store.userStore

const { t } = useI18n()

const config = useAppConfig()

const route = useRoute()
const router = useRouter()
const proxy = useProxy()

const hasInit = ref(true)
const remainderTokens = ref(0)
const expireTimeTips = ref('')
const hasVoiceInit = ref(false)
const voiceExpireTime = ref('')
const remainVoiceChart = ref(0)
const remainVoiceDuration = ref(0)

const activeTab = ref('default')

const checkedMillion = ref(false)
const changeUnit = (val) => {
  checkedMillion.value = val
}

const tokensUnit = computed(() => {
  if (checkedMillion.value) {
    return t('explore.statisticsCenter.millionTokens')
  } else {
    return t('explore.statisticsCenter.thousandTokens')
  }
})
const thousandsTokens = (num) => {
  if (!num) {
    return 0
  }
  return (num / 1000).toFixed(3)
}

const millionTokens = (num) => {
  if (!num) {
    return 0
  }

  return (num / 1000000).toFixed(4)
}

const formatTokens = (num) => {
  if (checkedMillion.value) {
    return millionTokens(num)
  } else {
    return thousandsTokens(num)
  }
}

const onGoHelpCenter = () => {
  window.parent.postMessage({ helpCenterUrl: `${opLink('STATISTICS_CENTER')}?accessType=helpWindow` })
}

const getExperienceInfo = () => {
  queryExperienceStatus().then((res) => {
    if (res?.result) {
      hasInit.value = res?.result?.init
      if (hasInit.value) {
        queryTokenRemain().then((res) => {
          remainderTokens.value = res.result || 0
        })
      }
      if (res?.result?.expireTime) {
        expireTimeTips.value = res.result.expireTime
      }
    }
  })
  queryAudioExperienceStatus().then((res) => {
    if (res?.result) {
      const voiceRes = res?.result
      hasVoiceInit.value = voiceRes?.[0].init
      voiceExpireTime.value = voiceRes?.[0].expireTime
      remainVoiceChart.value = voiceRes?.find((item) => item.expType == 'TTS')?.remainCharacters
      remainVoiceDuration.value = voiceRes?.find((item) => item.expType == 'ASR')?.remainDuration
    }
  })
}

const clearProjectSession = () => {
  const { projectInfo, project_id } = route.query
  if (projectInfo === '') {
    // sessionStorage.removeItem('projectInfo')
    const projectInfo = sessionStorage.getItem('projectInfo')
    const obj = (projectInfo && JSON.parse(projectInfo)) || {}
    obj.projectId = ''
    sessionStorage.setItem('projectInfo', JSON.stringify(obj))
  }
  if (project_id === '') {
    sessionStorage.removeItem('project_id')
  }
}

onMounted(() => {
  if (route.query.domainType === 'SPEECH') {
    activeTab.value = 'voice'
  }
  getExperienceInfo()
  clearProjectSession()
})
</script>

<style scoped lang="scss">
.header {
  display: flex;
  flex-direction: row;
  .header-img {
    height: 80px;
    width: 80px;

    img {
      width: 100%;
      height: 100%;
    }
  }

  .content {
    margin-left: 20px;
    display: flex;
    flex-direction: column;
    justify-content: space-around;
    padding: 6px 0;
    .top {
      display: flex;
      flex-direction: row;
      align-items: center;

      .title {
        color: rgb(31, 31, 33);
        font-size: 24px;
        font-weight: 600;
        line-height: 33.6px;
        letter-spacing: 0px;
        text-align: left;
      }

      .help {
        margin-left: 8px;
        color: rgb(26, 106, 255);
        font-size: 14px;
        font-weight: 400;
        line-height: 19.6px;
        letter-spacing: 0px;
        text-align: left;

        cursor: pointer;
      }
    }

    .bottom {
      .text {
        font-size: 14px;
        font-weight: 400;
        line-height: 18px;
        letter-spacing: 0px;
        text-align: left;

        .help-link {
          color: #1a6aff;
          cursor: pointer;
        }
      }
    }
  }
}
.statistics {
  display: flex;
  flex-direction: column;
}

.alert {
  box-sizing: border-box;
  border: 1px solid rgb(197, 217, 255);
  border-radius: 8px;
  height: 40px;
  background: rgb(232, 240, 255);

  color: rgb(31, 31, 33);
  font-size: 14px;
  font-weight: 400;
  line-height: 19.6px;
  letter-spacing: 0px;
  text-align: left;
  padding-left: 20px;

  display: flex;
  flex-direction: row;
  align-items: center;
  margin-bottom: 16px;

  .icon {
    margin-bottom: 2px;
  }
  .message {
    margin-left: 10px;
  }
}

.notAccess {
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 16px;
  background: rgb(255, 255, 255);
  height: 160px;

  .tips {
    color: rgb(31, 31, 33);
    font-size: 14px;
    font-weight: 400;
    line-height: 19.6px;
    letter-spacing: 0px;
  }

  .link-btn {
    color: rgb(26, 106, 255);
    font-size: 14px;
    font-weight: 400;
    line-height: 16.8px;
    letter-spacing: 0px;
    text-align: justify;

    cursor: pointer;
  }
}

.chat-tab {
  margin-left: 24px;
  width: 220px;
  height: 36px;
}
// :deep(.new) {
//   margin-right: 34px !important;
// }

.bor-area-select {
  :deep(.bor-area-select-bottom-tip) {
    display: none;
  }
  :deep(.bor-area-selectdropdown) {
    > .haloe-tooltip {
      display: none;
    }
  }
}
:deep(.haloe-tabs.haloe-tabs-container > .haloe-tabs-bar .haloe-tabs-tab) {
  background-color: transparent;
}
:deep(.haloe-tabs.haloe-tabs-container > .haloe-tabs-bar .haloe-tabs-tab:after) {
  display: none;
}
:deep(.haloe-tabs-container) {
  background: transparent;
  padding: 0;
}
:deep(.haloe-tabs.haloe-tabs-container > .haloe-tabs-bar .haloe-tabs-tab-active) {
  background-color: #fff;
  border-radius: 8px 8px 0 0;
  background-image: url('@/assets/img/tabItemBg.svg');
  background-size: 100%;
  background-repeat: no-repeat;
}
:deep(.haloe-tabs .haloe-tabs-tabpane) {
  display: none;
}
:deep(.haloe-tabs.haloe-tabs-container > .haloe-tabs-bar) {
  padding: 0 20px;
  height: 38px;
}
:deep(.haloe-tabs.haloe-tabs-container > .haloe-tabs-bar .haloe-tabs-tab:hover:not(.haloe-tabs-tab-active)) {
  border-radius: 12px 12px 0 0;
  background-color: rgba(255, 255, 255, 0.6);
}
</style>
