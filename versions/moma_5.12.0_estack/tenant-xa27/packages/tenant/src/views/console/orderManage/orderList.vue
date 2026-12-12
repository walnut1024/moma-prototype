<template>
  <div class="right-container xa-order-list">
    <consoleComp :new-header="true">
      <template #header>
        <div class="header">
          <div class="header-img">
            <img :src="toolIcon" />
          </div>
          <div class="content">
            <div class="top">
              <div class="title xa-page-title">{{ $t('orderManage.title') }}</div>
            </div>
            <div class="bottom">
              <div class="text xa-help">{{ $t('orderManage.subtitle') }}</div>
            </div>
          </div>
        </div>
      </template>
      <div class="statistics xa-surface xa-tab-surface">
        <div class="plug-list xa-page-tabset xa-page-tabset--nav-only">
          <e-tabs
            v-model="currentTab"
            type="line"
            :animated="false"
          >
            <e-tab-pane
              :label="$t('orderManage.preModelService')"
              name="preModelService"
              icon="xa-tab-receipt"
              ><span></span>
            </e-tab-pane>
            <e-tab-pane
              :label="$t('orderManage.common.voiceCall')"
              name="voiceCall"
              icon="xa-tab-voice"
              v-if="orderAiVoice"
              ><span></span>
            </e-tab-pane>
            <e-tab-pane
              :label="$t('orderManage.common.tokenPlanSubscribe')"
              name="modelSubscribe"
              icon="xa-tab-layers"
              ><span></span>
            </e-tab-pane>
          </e-tabs>
        </div>
        <div class="cus-tab-content">
          <PreModelService
            v-if="currentTab === 'preModelService'"
            :tokens-model-init="hasInit"
            :voice-model-init="voiceModelInit"
          />
          <VoiceCall v-else-if="currentTab === 'voiceCall'" />
          <ModelSubscribe v-else-if="currentTab === 'modelSubscribe'" />
        </div>
      </div>
    </consoleComp>
  </div>
</template>
<script setup>
import { useAppConfig } from '@/utils/appConfig'
import '@/styles/xa-page-tabs.scss'
import { ref, onMounted, onBeforeMount } from 'vue'
import { useRoute } from '@/utils/vueApis'
import PreModelService from './components/preModelService.vue'
import VoiceCall from './components/voiceCall.vue'
import ModelSubscribe from './components/modelSubscribe.vue'
import toolIcon from '@/assets/img/order/order-manage.svg'
import { queryExperienceStatus, queryAudioExperienceStatus } from '@/api/experience'
import store from '@/store'
import useConfigStore from '@/store/modules/config'

const route = useRoute()
const { userInfo } = store.userStore
const config = useAppConfig()

const hasInit = ref(true)
const voiceModelInit = ref(true)
const currentTab = ref('preModelService')
const orderAiVoice = ref(config.features?.orderAiVoice || false)

const queryInitStatus = () => {
  queryExperienceStatus().then((res) => {
    hasInit.value = res?.result?.init
  })
  queryAudioExperienceStatus().then((res) => {
    voiceModelInit.value = res?.result[0]?.init
  })
}

onBeforeMount(() => {
  // 支持从外部跳转到指定tab
  if (route.query.outerTab) {
    currentTab.value = route.query.outerTab
  }
})

onMounted(() => {
  queryInitStatus()
})
</script>

<style scoped lang="scss">
:global(:is(html, body, #app):has(.xa-order-list)) {
  min-inline-size: 0;
}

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
        font-weight: 400;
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

.cus-tab-content {
  /* HaloE scrolls the wide table inside its own table body. */
  container: order-list / inline-size;
}

@media (max-width: 640px) {
  .xa-order-list {
    --xa-card-padding: 8px;
  }

  .xa-order-list .header {
    gap: 8px;
  }

  .xa-order-list .header-img {
    flex: 0 0 36px;
    height: 36px;
  }

  .xa-order-list .header .content {
    min-inline-size: 0;
    margin-inline-start: 0;
  }
}

@container order-list (width < 540px) {
  /* The pinned columns would cover the scrollable cells in a narrow table. */
  .cus-tab-content :deep(.haloe-table > :is(.haloe-table-fixed, .haloe-table-fixed-right)) {
    display: none;
  }

  .cus-tab-content :deep(.haloe-table-hidden) {
    visibility: visible;
  }

  .cus-tab-content :deep(:is(.top-container, .button-container, .search-content, .haloe-page, .haloe-page__list)) {
    flex-wrap: wrap;
    gap: 8px;
  }

  .cus-tab-content :deep(:is(.top-container, .search-content) > div) {
    min-inline-size: 0;
    max-inline-size: 100%;
  }

  .cus-tab-content :deep(:is(.top-container, .search-content) .haloe-input-wrapper) {
    max-inline-size: calc(100% - 36px);
  }
}
</style>
