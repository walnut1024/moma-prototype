<template>
  <div class="right-container">
    <consoleComp :new-header="true">
      <template #header>
        <NewHeader
          :title="$t('explore.statisticsCenter.modelObservation')"
          :desc="$t('explore.statisticsCenter.observationDesc')"
          :img="HeaderIcon"
          help-url="STATISTICS_CENTER"
        >
          <template #right>
            <div class="xa-usage-heading-actions"><UsageSnapshot :timestamp="snapshotAt" /></div>
          </template>
        </NewHeader>
      </template>
      <e-alert
        type="info"
        closable
        class="model-monitor-alert-info"
      >
        <div class="migration-tips-wrap">
          <div class="migration-tips-title">{{ $t('explore.statisticsCenter.attentionPrefix') }}</div>
          <div class="migration-tips-list">
            <div class="migration-tips-item">
              <span>{{ alertText }}</span>
            </div>
            <div
              v-if="showRamUserSelect"
              class="migration-tips-item"
            >
              <span
                v-for="(seg, idx) in orderLinksSegments"
                :key="idx"
                :class="{ 'migration-tip-link': seg.type === 'link' }"
                @click="seg.type === 'link' && seg.onClick()"
                >{{ seg.text }}</span
              >
            </div>
          </div>
        </div>
      </e-alert>
      <!-- <div
        v-if="activeTab === STATISTICS_TAB.LANGUAGE && (hasInit || hasSigned) && remainderTokens > 0"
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
            {{
              $t('explore.statisticsCenter.remainFreeTokensTip', {
                remainder: (formatTokens(remainderTokens) || 0) + tokensUnit,
                expireTime: expireTimeTips
              })
            }}
          </div>
        </div>
      </div>
      <div
        v-if="activeTab === STATISTICS_TAB.VOICE && hasVoiceInit && (remainVoiceChart > 0 || remainderVoiceDuration > 0)"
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
            {{
              $t('explore.statisticsCenter.remainVoiceTip', {
                duration: remainVoiceDuration || 0,
                chars: remainVoiceChart || 0,
                expireTime: voiceExpireTime
              })
            }}
          </div>
        </div>
      </div> -->
      <div class="statistics-body xa-surface xa-tab-surface">
        <nav
          class="category-tabs xa-page-tabset"
          :aria-label="$t('explore.statisticsCenter.modelType')"
        >
          <button
            v-for="tab in categoryTabs"
            :key="tab.value"
            type="button"
            :class="['category-tab', { active: activeTab === tab.value }]"
            :aria-pressed="activeTab === tab.value"
            @click="onCategoryChange(tab)"
          >
            <i
              :class="`haloe-icon-xa-tab-${tab.icon}`"
              aria-hidden="true"
            ></i>
            {{ $t(tab.labelKey) }}
          </button>
        </nav>
        <div class="statistics">
          <DefaultList
            v-if="currentComponent === 'default'"
            :checked-million="checkedMillion"
            :domain-types="domainTypesByCategory"
            @changeUnit="changeUnit"
            @snapshot="snapshotAt = $event"
          />
          <VoiceList
            v-if="currentComponent === 'voice'"
            :checked-million="checkedMillion"
            @changeUnit="changeUnit"
            @snapshot="snapshotAt = $event"
          />
          <VideoList
            v-if="currentComponent === 'video'"
            :checked-million="checkedMillion"
            @changeUnit="changeUnit"
            @snapshot="snapshotAt = $event"
          />
        </div>
      </div>
    </consoleComp>
  </div>
</template>

<script setup>
import NewHeader from '@/views/console/components/global/newHeader.vue'
import '@/styles/xa-page-tabs.scss'
import UsageSnapshot from './components/usageSnapshot.vue'
import HeaderIcon from '@/assets/img/modelCheck.svg'
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { queryTokenRemain } from '@/api/statisticsCenter'
import { queryExperienceStatus, queryAudioExperienceStatus } from '@/api/experience'
import DefaultList from './components/defaultList.vue'
import VoiceList from './components/voiceList.vue'
import VideoList from './components/videoList.vue'
import useStatisticsList from './useStatisticsList.js'
import useOrderManageLinks from './components/useOrderManageLinks.js'
import { formatMillion, formatThousand } from '@/utils/common.js'
import { STATISTICS_TAB } from '@/views/console/explore/statisticsCenter/constants'

const snapshotAt = ref(0)
const route = useRoute()
const router = useRouter()

const hasInit = ref(true)
const hasSigned = ref(true)
const remainderTokens = ref(0)
const expireTimeTips = ref('')
const hasVoiceInit = ref(false)
const voiceExpireTime = ref('')
const remainVoiceChart = ref(0)
const remainVoiceDuration = ref(0)

// 从 URL 参数初始化 tab
const initialTab = route.query.tab || STATISTICS_TAB.DEFAULT

const activeTab = ref(initialTab)

// tab 切换时同步到 URL；同时移除跳转携带的模型名参数（chaGroupName 仅用于首次进入定位，切换 tab 后无意义）
watch(activeTab, (tab) => {
  const { chaGroupName, ...restQuery } = route.query
  router.replace({
    query: {
      ...restQuery,
      tab
    }
  })
})

const categoryTabs = [
  { labelKey: 'explore.statisticsCenter.languageModel', value: STATISTICS_TAB.LANGUAGE, component: 'default', icon: 'text', domainTypes: ['TEXT'] },
  { labelKey: 'explore.statisticsCenter.visionModel', value: STATISTICS_TAB.VISION, component: 'video', icon: 'image', domainTypes: ['VISION'] },
  {
    labelKey: 'explore.statisticsCenter.multimodalModel',
    value: STATISTICS_TAB.MULTIMODAL,
    component: 'default',
    icon: 'layers',
    domainTypes: ['MULTIMODEL']
  },
  { labelKey: 'explore.statisticsCenter.voiceModel', value: STATISTICS_TAB.VOICE, component: 'voice', icon: 'voice', domainTypes: ['SPEECH'] },
  {
    labelKey: 'explore.statisticsCenter.embeddingModel',
    value: STATISTICS_TAB.EMBEDDING,
    component: 'default',
    icon: 'vector',
    domainTypes: ['VECTOR', 'RERANK']
  }
]

// activeTab（tab value）用于高亮与 URL 持久化；currentComponent 由 tab 派生渲染组件
const currentComponent = computed(() => {
  const tab = categoryTabs.find((t) => t.value === activeTab.value)
  return tab?.component || 'default'
})

// 当前 tab 对应的 domainTypes
const domainTypesByCategory = computed(() => {
  const tab = categoryTabs.find((t) => t.value === activeTab.value)
  return tab?.domainTypes || ['TEXT']
})

const onCategoryChange = (tab) => {
  if (activeTab.value === tab.value) return
  snapshotAt.value = 0
  activeTab.value = tab.value
}

const checkedMillion = ref(false)
const changeUnit = (val) => {
  checkedMillion.value = val
}

const { t } = useI18n()

const { showRamUserSelect } = useStatisticsList()

const { getOrderLinksSegments } = useOrderManageLinks()
const orderLinksSegments = computed(() => getOrderLinksSegments())

const alertText = computed(() => {
  const base = t('explore.statisticsCenter.alertBaseText')
  return showRamUserSelect.value ? `${base}` : `${base}${t('explore.statisticsCenter.alertRamUserTip')}`
})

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
  const result = formatThousand(num)
  return result
}

const millionTokens = (num) => {
  if (!num) {
    return 0
  }
  const result = formatMillion(num)
  return result
}

const formatTokens = (num) => {
  if (checkedMillion.value) {
    return millionTokens(num)
  } else {
    return thousandsTokens(num)
  }
}

const getExperienceInfo = () => {
  queryExperienceStatus().then((res) => {
    if (res?.result) {
      hasInit.value = res?.result?.init
      hasSigned.value = res?.result?.signed
      if (hasInit.value || hasSigned.value) {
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
    sessionStorage.removeItem('projectInfo')
  }
  if (project_id === '') {
    sessionStorage.removeItem('project_id')
  }
}

onMounted(() => {
  getExperienceInfo()
  clearProjectSession()
})
</script>

<style scoped lang="scss">
.statistics {
  display: flex;
  flex-direction: column;
  :deep(.model-list) {
    min-height: calc(100vh - 220px);

    :is(.metrics-overview, .chart-table-list-container, .model-bottom-container) {
      margin-top: 20px;
      padding-block: 0;
    }

    .tab-container {
      box-sizing: border-box;
      width: 100%;
      min-height: 44px;
      padding: 5px;
      background: #f6f7fb;
      display: flex;
      align-items: center;
      border-radius: 8px;
      gap: 4px;

      .tab-item {
        height: 34px;
        flex: 1;
        border: 0;
        padding: 0 6px;
        background: transparent;
        color: #20242d;
        font: inherit;
        font-size: 14px;
        line-height: 1.2;
        display: flex;
        align-items: center;
        justify-content: center;
        height: 34px;
        border-radius: 6px;
        cursor: pointer;
        text-align: center;
        white-space: nowrap;
        transition:
          color 0.2s ease,
          background-color 0.2s ease,
          box-shadow 0.2s ease;

        &:hover {
          color: #4787ff;
        }

        &.active {
          background: #fff;
          color: #1a6aff;
          font-weight: 400;
          box-shadow: 0 5px 14px rgba(41, 91, 173, 0.08);
        }

        &:focus-visible {
          outline: 2px solid #1a6aff;
          outline-offset: -2px;
        }
      }
    }

    .chart-table-list-container {
      background-color: var(--xa-card-background);
      border-radius: var(--xa-card-radius);
      .view-header {
        width: 100%;
        margin-bottom: 12px;
        display: flex;
        flex-direction: row;
        align-items: center;
        justify-content: space-between;

        .title-wrapper {
          display: flex;
          flex-direction: row;
          align-items: center;
        }

        .left {
          width: 4px;
          height: 18px;
          border-radius: 0px 2px 2px 0px;
          background: rgb(26, 106, 255);
        }

        .title {
          margin-left: 8px;
          color: #0f0f10;
          font-size: 16px;
          font-weight: 600;
          line-height: 22px;
          letter-spacing: 0px;
          text-align: left;
        }

        .view-switch {
          display: flex;
          flex-direction: row;
          align-items: center;

          .view-item {
            display: flex;
            align-items: center;
            cursor: pointer;
            color: rgb(51, 51, 51);
            font-size: 14px;
            line-height: 22px;

            .svg-icon {
              margin-right: 4px;
            }

            &--active {
              color: rgb(51, 125, 255);
            }
          }

          .view-divider {
            width: 1px;
            height: 14px;
            margin: 0 12px;
            background: rgb(225, 229, 238);
          }
        }
      }

      .chart-list {
        display: grid;
        gap: 16px;
      }

      .table-list {
        .link-btn {
          color: rgb(26, 106, 255);
          font-size: 14px;
          font-weight: 400;
          line-height: 16.8px;
          letter-spacing: 0px;
          text-align: justify;

          cursor: pointer;
        }
        :deep(.haloe-table-cell) {
          padding-right: 0 !important;
        }
      }
    }

    .model-bottom-container {
      background-color: var(--xa-card-background);
      border-radius: var(--xa-card-radius);
    }
  }
}

.statistics-body {
  position: relative;

  :deep(.model-list > .xa-usage-filters) {
    padding: 0;
  }

  :deep(.model-list :is(.metrics-overview, .model-bottom-container, .chart-table-list-container)) {
    padding-inline: 0;
  }
}

.migration-tips-wrap {
  align-items: flex-start;
  gap: 4px;
  line-height: 22px;

  .migration-tips-title {
    font-weight: 600;
  }

  .migration-tips-list {
    flex: 1;
  }

  .migration-tips-item {
    display: flex;
    align-items: flex-start;
  }
}

.migration-tip-link {
  color: rgb(26, 106, 255);
  cursor: pointer;

  &:hover {
    text-decoration: underline;
  }
}

.alert {
  box-sizing: border-box;
  border: 1px solid rgb(197, 217, 255);
  border-radius: 8px;
  min-height: 40px;
  background: rgb(232, 240, 255);

  color: rgb(31, 31, 33);
  font-size: 14px;
  font-weight: 400;
  line-height: 19.6px;
  letter-spacing: 0px;
  text-align: left;
  padding: 9px 18px;

  display: flex;
  flex-direction: row;
  align-items: center;
  margin-bottom: 14px;

  .icon {
    margin-bottom: 2px;
  }
  .message {
    margin-left: 10px;
    flex: 1;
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

.model-monitor-alert-info {
  border-radius: 8px;
  margin-bottom: 12px;
  font-size: 14px;
  .migration-tips-title {
    font-weight: 600;
  }
  :deep(.haloe-alert-icon) {
    .haloe-icon-info-circle-filled {
      margin-top: 4px;
    }
  }
  :deep(.haloe-icon-close) {
    font-size: 14px;
  }
}

.category-tabs {
  display: flex;
  gap: 16px;
  margin-bottom: 20px;
  overflow-x: auto;
  border-bottom: 1px solid var(--xa-divider, #e7e9ef);
  scrollbar-width: thin;
}

.category-tab {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 6px;
  position: relative;
  padding: 8px 16px;
  border: 0;
  background: transparent;
  color: var(--haloe-text-3, #3e3f43);
  font-family: inherit;
  font-size: 14px;
  line-height: 21px;
  cursor: pointer;
  white-space: nowrap;

  &:hover,
  &.active {
    color: var(--haloe-primary, #1a6aff);
  }

  &.active {
    font-weight: 600;

    &::after {
      position: absolute;
      inset: auto 0 0;
      height: 2px;
      background: currentColor;
      content: '';
    }
  }

  &:focus-visible {
    outline: 2px solid var(--haloe-primary, #1a6aff);
    outline-offset: -2px;
  }
}
</style>
