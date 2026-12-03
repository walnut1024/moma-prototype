<template>
  <div class="welcome-page scroll-wrapper">
    <h2 class="welcome-banner">
      <div>
        {{ $t('welcome.greeting') }}&nbsp;<span class="highlight">{{ $t('welcome.workbench') }}</span>
      </div>
      <div>
        <div
          class="account-balance"
          v-if="accountBalance >= 100"
        >
          <img
            class="balance-icon"
            :src="freeBalanceIcon1"
            alt=""
          />
          <span class="balance-label">{{ $t('welcome.accountBalance') }}&nbsp;{{ accountBalance.toFixed(2) }}{{ balanceUnitLabel }}</span>
        </div>
        <div
          class="account-balance"
          v-else
        >
          <img
            class="balance-icon"
            :src="freeBalanceIcon2"
            alt=""
          />
          <span class="balance-label-red">{{ $t('welcome.accountBalance') }}&nbsp;</span>
          <span class="balance-value-red">{{ accountBalance.toFixed(2) }}</span>
          <span class="balance-unit-red">{{ balanceUnitLabel }}</span>
        </div>
      </div>
    </h2>
    <div class="overview-row">
      <div class="base-card cost-card">
        <div class="card-header">{{ $t('welcome.monthlyFee') }}</div>
        <div class="cost-label">{{ $t('welcome.monthEstimate', { month: currentMonth }) }}</div>
        <div class="cost-value">¥ {{ monthCost }}</div>
        <div class="cost-divider"></div>
        <img
          class="cost-token-plan-img"
          :src="currentTokenPlanIcon"
          alt="TokenPlan"
          @click="goToOrderTokenPlan"
        />
      </div>
      <div class="base-card usage-card">
        <div class="usage-header">
          <span class="card-header">{{ $t('welcome.payAsYouGoUsage') }}</span>
          <button
            class="view-detail-btn"
            @click="goToModelMonitor"
          >
            {{ $t('welcome.viewDetail') }}
          </button>
        </div>
        <div class="usage-subtitle">{{ $t('welcome.textTokenCost7Days') }}</div>
        <div class="usage-summary">
          <div class="usage-number">{{ tokenTotalText }}</div>
        </div>
        <div class="usage-chart">
          <Echart :options="usageOptions" />
        </div>
      </div>
    </div>
    <div class="base-card plan-card">
      <div class="plan-header">
        <span class="card-header">{{ $t('welcome.myTokenPlan') }}</span>
        <button
          class="view-detail-btn"
          @click="goToTokenPlan"
        >
          {{ $t('welcome.viewDetail') }}
        </button>
      </div>
      <div class="plan-list scroll-wrapper">
        <div
          v-for="plan in tokenPlans"
          :key="plan.name"
          class="plan-item"
        >
          <div class="plan-info">
            <div class="plan-info-left">
              <span class="plan-name">{{ plan.name }}</span>
              <span class="plan-quota">
                <span class="plan-total">{{ $t('welcome.remain') }}&nbsp;</span>
                <span class="plan-remain">{{ formatTokenNum(plan.remain) }}</span>
                <span class="plan-separator"> / </span>
                <span class="plan-total">{{ formatTokenNum(plan.total) }}</span>
              </span>
            </div>
            <span class="plan-expiry">{{ $t('welcome.expiryTime') }}：{{ plan.expiryTime }}</span>
          </div>
          <div class="plan-bar">
            <div
              class="plan-bar-fill"
              :style="{ width: getPlanPercent(plan) + '%' }"
            ></div>
          </div>
        </div>
        <div
          v-if="!tokenPlans.length"
          class="plan-empty"
        >
          <img
            src="@/assets/img/evalNoData.png"
            alt="noDataModel"
          />
          {{ $t('welcome.noData') }}
        </div>
      </div>
    </div>
    <div class="base-card hot-models-card">
      <div class="hot-header">
        <span class="card-header">{{ $t('welcome.hotModels') }}</span>
        <button
          class="view-detail-btn"
          @click="goToModelSquare"
        >
          {{ $t('welcome.viewMore') }}
          <e-icon
            type="skip"
            size="14"
          />
        </button>
      </div>
      <div
        class="hot-list"
        v-if="hotList.length"
      >
        <div
          v-for="(item, index) in hotList"
          :key="index"
          class="hot-item"
        >
          <ModelCard
            :model-item="item"
            :provider-display-name-map="providerDisplayNameMap"
            :enable-api-call="enableApiCall"
            :token-num="tokenNum"
            :has-init="hasInit"
            :has-voice-init="hasVoiceInit"
            :remain-voice-chart="remainVoiceChart"
            :remain-voice-duration="remainVoiceDuration"
            :has-voice-end="hasVoiceEnd"
            :is-exp-end="isExpEnd"
            @openMarketModal="openMarketModal"
            @openForbiddenModal="openForbiddenModal"
            @apiCall="onApiCall(item)"
          />
        </div>
      </div>
      <div
        class="hot-no-data"
        v-else
      >
        <img
          src="@/assets/img/noDataModel.png"
          alt="noDataModel"
        />
        <p>{{ $t('explore.common.noData') }}</p>
      </div>
    </div>
    <MarketingInstructionModal
      ref="marketingModalRef"
      :is-voice="isVoice"
      :new-info-alert="true"
      @updateExperienceInfo="onStartMarkingExp"
    />
    <ForbiddenReasonModal
      ref="forbiddenModalRef"
      :reason="forbiddenReason"
      @closeReminder="onCloseReminder"
    />
    <FeedBackInfo ref="feedBackInfoRef" />
  </div>
</template>

<script setup>
import { onMounted, ref, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import dayjs from 'dayjs'
import store from '@/store'
import { useAppConfig } from '@/utils/appConfig'
import { pageUrl, getDomainTypeLabel } from '@moma/shared'
import Echart from '@/views/console/components/Echarts'
import ModelCard from '@/views/console/explore/modelSquare/components/modelCard.vue'
import MarketingInstructionModal from '@/views/console/explore/newExperienceCenter/components/marketingInstruction.vue'
import ForbiddenReasonModal from '@/views/console/explore/newExperienceCenter/components/ForbiddenModal.vue'
import FeedBackInfo from '@/views/console/components/feedBackInfo'
import { getContextSizeKLabel } from '@/utils'
import { queryModelCardList, queryModelProvider } from '@/api/modelSquare'
import { queryIsEnableApiCall, queryTokenRemain, queryExperienceStatus, queryAudioExperienceStatus, closeForbiddenRemind } from '@/api/experience'
import { queryAccountBalance, queryBillSummary, queryWeeklyUsage } from '@/api/statisticsCenter'
import { queryOrderInstanceList, querySpecGroupList } from '@/api/newOrder'
import freeBalanceIcon1 from '@/assets/img/free-balance1.png'
import freeBalanceIcon2 from '@/assets/img/free-balance2.png'
import tokenPlanResIcon from '@/assets/img/TokenPlanRes.svg'
import tokenPlanResIconEn from '@/assets/img/tokenPlanResEn.svg'
import { getCurrentLocale } from '@/i18n'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const { userInfo } = store.userStore
const userStore = store.userStore
const config = useAppConfig()
const currentTokenPlanIcon = computed(() => {
  return getCurrentLocale() === 'en-US' ? tokenPlanResIconEn : tokenPlanResIcon
})
// —— 账户余额 / 本月费用 / 近一周Token用量，接入真实接口 ——
const currentMonth = dayjs().month() + 1
const currentBillMonth = dayjs().format('YYYY-MM')
const monthCost = ref('--')
const accountBalance = ref(0)
const balanceUnit = ref('')
const balanceUnitLabel = computed(() => {
  return balanceUnit.value === 'CLOUD_BEAN' ? t('welcome.cloudBean') : t('welcome.yuan')
})
const usageXaxis = ref([])
const usageYaxis = ref([])
const tokenTotalText = computed(() => {
  const total = usageYaxis.value.reduce((sum, val) => sum + val, 0)
  return (total / 1000).toFixed(2) + 'K'
})
const fetchAccountBalance = () => {
  const tenantId = userStore.tenantId || ''
  if (!tenantId) return
  queryAccountBalance(tenantId)
    .then((res) => {
      accountBalance.value = res?.result?.accountBalance ?? 0
      balanceUnit.value = res?.result?.balanceUnit ?? ''
    })
    .catch(() => {
      accountBalance.value = 0
      balanceUnit.value = ''
    })
}
const fetchBillSummary = () => {
  const tenantId = userStore.tenantId || ''
  const body = { billMonth: currentBillMonth }
  if (tenantId) body.tenantIds = [tenantId]
  queryBillSummary(body)
    .then((res) => {
      monthCost.value = res?.result?.summaryDiscount || '--'
    })
    .catch(() => {
      monthCost.value = '--'
    })
}
const fetchWeeklyUsage = () => {
  const param = {
    invokeType: 0,
    domainTypes: ['TEXT']
  }
  queryWeeklyUsage({ ...param })
    .then((res) => {
      const list = Array.isArray(res) ? res : res?.data || []
      usageXaxis.value = list.map((item) => dayjs(item.x).format('MM-DD'))
      usageYaxis.value = list.map((item) => item.y?.totalTokens || 0)
    })
    .catch(() => {
      usageXaxis.value = []
      usageYaxis.value = []
    })
}
const usageOptions = computed(() => ({
  grid: { top: 30, right: 20, bottom: 30, left: 20, containLabel: true },
  tooltip: {
    show: true,
    trigger: 'axis',
    valueFormatter: (value) => (value == null ? value : value.toLocaleString() + ' ' + t('welcome.tokenUnit'))
  },
  xAxis: {
    type: 'category',
    boundaryGap: false,
    data: usageXaxis.value,
    axisLine: { show: true, lineStyle: { color: '#bbb' } },
    axisTick: { show: true, inside: true, alignWithLabel: true },
    axisLabel: { show: true, fontSize: 12, color: '#7d7e87', align: 'center' }
  },
  yAxis: {
    type: 'value',
    min: 0,
    axisLabel: { show: false },
    splitLine: { show: true, lineStyle: { color: '#e9e9e9', type: [3, 3], dashOffset: 0 } }
  },
  series: [
    {
      name: t('welcome.textTokenCost7Days'),
      type: 'line',
      smooth: true,
      symbol: 'circle',
      symbolSize: 6,
      data: usageYaxis.value,
      lineStyle: { width: 2, color: '#1a6aff' },
      itemStyle: { color: '#1a6aff' },
      areaStyle: {
        color: {
          type: 'linear',
          x: 0,
          y: 0,
          x2: 0,
          y2: 1,
          colorStops: [
            { offset: 0, color: 'rgba(26, 106, 255, 0.18)' },
            { offset: 1, color: 'rgba(26, 106, 255, 0)' }
          ]
        }
      }
    }
  ]
}))

const tokenPlans = ref([])
const getPlanPercent = (plan) => (plan.total ? Math.min(100, Math.round((plan.remain / plan.total) * 100)) : 0)
const formatTokenNum = (num) => {
  if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M'
  if (num >= 1000) return (num / 1000).toFixed(1) + 'K'
  return String(num)
}
const fetchTokenPlans = () => {
  const targetPoolId = route.query.poolId || sessionStorage.getItem('pool_id')
  queryOrderInstanceList({
    startTime: '',
    endTime: '',
    pageNo: 1,
    pageSize: 10000,
    packageName: '',
    chaGroupType: '8',
    feeType: 'MONTH',
    orderedChaGroupStatusList: ['MONTH_NONE', 'MONTH_USING'],
    sortParams: [{ fieldName: '', sortOrder: 'ASC' }],
    poolIds: targetPoolId === null ? [] : [targetPoolId]
  })
    .then((res) => {
      const rows = res?.dataRows || []
      tokenPlans.value = rows.map((item) => ({
        name: item.packageName || '--',
        remain: item.remainingResourcePoint || 0,
        total: item.totalResourcePoint || 0,
        expiryTime: item.expireTime ? dayjs(item.expireTime).format('YYYY-MM-DD') : '--'
      }))
    })
    .catch(() => {
      tokenPlans.value = []
    })
}

// 热门模型：复用模型广场的卡片与列表接口
const hotList = ref([])
const providerDisplayNameMap = ref({})
const enableApiCall = ref(false)
const tokenNum = ref(0)
const hasInit = ref(false)
const hasVoiceInit = ref(false)
const hasVoiceEnd = ref(false)
const remainVoiceChart = ref(0)
const remainVoiceDuration = ref(0)
const isExpEnd = ref(false)
const isVoice = ref(false)
const marketingModalRef = ref(null)
const forbiddenModalRef = ref(null)
const feedBackInfoRef = ref(null)
const forbiddenReason = ref(1)

const fetchHotModels = () => {
  const body = {
    pageNo: 1,
    pageSize: 100,
    keyword: '',
    labels: [],
    domainTypes: [],
    modelFamilies: [],
    modelParams: [],
    heatSortOrder: 'DESC',
    modelDateSortOrder: null,
    contextSizeMin: null,
    contextSizeMax: null,
    inputFormats: [],
    outputFormats: [],
    providerNames: [],
    subscribeRequired: null
  }
  Promise.all([queryModelCardList('GLOBAL', body), queryTokenRemain()]).then((res) => {
    const vendorTagMap = {
      SELF: t('llmProvider.providerForm.label.selfModel'),
      VENDOR: t('llmProvider.providerForm.label.largeModelVendor'),
      INDEPENDENT: t('llmProvider.providerForm.label.independentProvider')
    }
    const rows = (res[0]?.dataRows || []).filter((item) => item.hot).slice(0, 3)
    hotList.value = rows.map((item) => {
      const vendorTags = (item.vendorTypes || []).map((vt) => ({ text: vendorTagMap[vt] || vt, type: 'vendor' }))
      return {
        name: item.modelName,
        tags: [
          { text: item.expSupported ? t('explore.modelSquare.onlineExperience') : '', type: 'recommend' },
          { text: getDomainTypeLabel(t, item.domainType, ''), type: 'type' },
          ...item.modelLabels.map((label) => ({ text: label, type: 'label' })),
          ...vendorTags,
          { text: item.modelFamily || '', type: 'model-series' },
          { text: item.modelParams?.toUpperCase() || '', type: 'params' },
          { text: item.subscribeRequired ? t('explore.modelSquare.paid') : t('explore.modelSquare.free'), type: 'price' },
          { text: getContextSizeKLabel(item.contextSize) || '', type: 'contentSize' }
        ],
        desc: item.modelDesc,
        updatedTime: item.modelDate,
        operate:
          (item.tuneReady ? t('explore.modelSquare.train') : '') +
          (item.tuneReady && item.deployReady ? '/' : '') +
          (item.deployReady ? t('explore.modelSquare.deploy') : ''),
        hotNum: item.heat,
        providers: item.providers || [],
        ...item
      }
    })
    tokenNum.value = res[1]?.result
  })
}

const fetchExperienceInfo = () => {
  queryExperienceStatus().then(async (res) => {
    if (res?.result) {
      isExpEnd.value = res.result.expEnd || false
      hasInit.value = res?.result?.init
      const voiceRes = await queryAudioExperienceStatus()
      hasVoiceInit.value = voiceRes.result?.[0]?.init
      hasVoiceEnd.value = voiceRes.result?.[0]?.expEnd || false
      remainVoiceChart.value = voiceRes.result?.find((item) => item.expType == 'TTS')?.remainCharacters
      remainVoiceDuration.value = voiceRes.result?.find((item) => item.expType == 'ASR')?.remainDuration
      if (res.result.init && res.result.expEnd && !res.result.reminded && res.result.isCustomer) {
        forbiddenReason.value = res.result.forbiddenReason
        if (forbiddenReason.value === 1 || forbiddenReason.value === 2) {
          forbiddenModalRef.value.isModalVisible = true
        }
      }
    }
    marketingModalRef.value.newInfoAlert = true
  })
}

const openMarketModal = (value) => {
  if (userInfo.isCustomer) {
    isVoice.value = value
    marketingModalRef.value.isModalVisible = true
  } else {
    feedBackInfoRef.value.isModalVisible = true
  }
}

const openForbiddenModal = () => {
  forbiddenModalRef.value.isModalVisible = true
}

const onStartMarkingExp = () => {
  marketingModalRef.value.isModalVisible = false
  fetchExperienceInfo()
  fetchHotModels()
}

const onCloseReminder = () => {
  closeForbiddenRemind()
    .then(() => {
      forbiddenModalRef.value.isModalVisible = false
    })
    .finally(() => {
      forbiddenModalRef.value.isModalVisible = false
    })
}

const onApiCall = (item) => {
  router.push({
    name: 'modelDetail',
    query: {
      modelName: item.name,
      modelId: item.modelIds?.[0] || '',
      poolId: route.query.poolId,
      scrollToApiCall: '1'
    }
  })
}

const goToModelMonitor = () => {
  router.push({ name: 'statisticsList' })
}

const goToTokenPlan = () => {
  router.push({ name: 'orderManageList', query: { outerTab: 'modelSubscribe' } })
}
const goToOrderTokenPlan = () => {
  // 优先当前资源池查询 Token Plan 规格，硬编码呼池 CIDC-RP-48 在私有云环境查不到规格
  const targetPoolId = route.query.poolId || sessionStorage.getItem('pool_id') || ''
  const queryPoolId = targetPoolId || 'CIDC-RP-48'
  window.open(`${pageUrl(config.order?.icpUrls?.order)}?serviceType=tokenPlanTeam&feeType=month&poolId=${queryPoolId}`, '_blank')
}

const goToModelSquare = () => {
  router.push({ name: 'modelSquareList' })
}

onMounted(() => {
  fetchHotModels()
  fetchExperienceInfo()
  fetchAccountBalance()
  fetchBillSummary()
  fetchWeeklyUsage()
  fetchTokenPlans()
  queryIsEnableApiCall().then((res) => {
    enableApiCall.value = res?.result
  })
  queryModelProvider().then((res) => {
    const nameMap = {}
    res.forEach((item) => {
      if (item.providerName) nameMap[item.providerName] = item.displayName
    })
    providerDisplayNameMap.value = nameMap
  })
})
</script>

<style lang="scss" scoped>
.welcome-page {
  height: 100%;
  overflow-y: auto;
  padding: 24px 32px 40px;
  box-sizing: border-box;
  .welcome-banner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin: 8px 0 32px;
    font-family:
      'PingFang SC',
      -apple-system,
      'Helvetica Neue',
      sans-serif;
    font-size: 24px;
    font-weight: 600;
    line-height: 36px;
    color: #031129;
    text-align: left;
    .account-balance {
      display: flex;
      align-items: center;
      font-size: 16px;
      font-weight: bold;
      line-height: 22px;
      padding: 8px 16px 8px 8px;
      border-radius: 16px;
      background-color: rgba(255, 255, 255, 1);
      color: #1f1f21;
      .balance-icon {
        width: 32px;
        height: 32px;
        margin-right: 12px;
      }
      .balance-label {
        background: linear-gradient(to right, rgba(108, 0, 255, 1), rgba(62, 8, 137, 1));
        -webkit-background-clip: text;
        background-clip: text;
        color: transparent;
      }
      .balance-label-red {
        color: rgba(31, 31, 33, 1);
      }
      .balance-value-red {
        color: rgba(230, 58, 46, 1);
      }
      .balance-unit-red {
        color: rgba(230, 58, 46, 1);
      }
    }
  }
  .highlight {
    background: linear-gradient(to right, rgb(26, 106, 255), rgb(152, 28, 248));
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
    font-weight: bold;
    padding: 0 2px;
  }
  .base-card {
    box-sizing: border-box;
    padding: 24px;
    background: #fff;
    border: 1px solid #ebebed;
    border-radius: 16px;
  }
  .card-header {
    font-size: 20px;
    font-weight: 600;
    line-height: 32px;
    color: #031129;
  }
  .view-detail-btn {
    height: 32px;
    padding: 0 16px;
    border: 1px solid #dcdfe6;
    border-radius: 25px;
    background: #fff;
    font-size: 13px;
    color: #1f1f21;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
    transition: background-color 0.2s;
    &:hover {
      background-color: rgba(243, 243, 243, 1);
    }
  }
  .overview-row {
    display: flex;
    gap: 16px;
    margin-bottom: 16px;
    .cost-card {
      flex: 0 0 393px;
      height: 295px;
      .cost-label {
        margin: 12px 0px 8px 0;
        font-size: 14px;
        line-height: 20px;
        color: #7d7e87;
      }
      .cost-value {
        font-size: 32px;
        font-weight: 600;
        line-height: 56px;
        color: #031129;
      }
      .cost-divider {
        margin: 12px 0;
        width: 100%;
        height: 1px;
        background: #ebebed;
      }
      .cost-token-plan-img {
        width: 100%;
        cursor: pointer;
        border-radius: 8px;
        transition: opacity 0.2s;
        &:hover {
          opacity: 0.85;
        }
      }
    }
    .usage-card {
      position: relative;
      display: flex;
      flex: 1;
      flex-direction: column;
      height: 295px;
      .usage-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
      }
      .usage-subtitle {
        font-size: 14px;
        line-height: 20px;
        margin: 12px 0px 8px 0;
        color: #7d7e87;
      }
      .usage-summary {
        .usage-number {
          margin-top: 4px;
          font-size: 32px;
          font-weight: 600;
          line-height: 34px;
        }
      }
      .usage-chart {
        flex: 1;
        margin-top: 12px;
        min-height: 140px;
      }
    }
  }
  .plan-card {
    margin-bottom: 16px;
    min-height: 400px;
    .plan-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .plan-list {
      margin-top: 10px;
      max-height: 400px;
      overflow-y: auto;
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 16px;
    }
    .plan-empty {
      grid-column: span 2;
      text-align: center;
      margin-top: 70px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 40px 0;
      color: #7d7e87;
      font-size: 14px;
      img {
        width: 140px;
      }
    }
    .plan-item {
      .plan-info {
        display: flex;
        align-items: center;
        justify-content: space-between;
        .plan-info-left {
          display: flex;
          align-items: center;
          gap: 8px;
          min-width: 0;
        }
      }
      .plan-name {
        overflow: hidden;
        font-size: 14px;
        line-height: 20px;
        color: #1f1f21;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .plan-quota {
        flex: 0 0 auto;
        display: inline-flex;
        align-items: baseline;
        .plan-remain {
          font-size: 16px;
          line-height: 24px;
          color: rgba(51, 51, 51, 1);
        }
        .plan-separator {
          font-size: 14px;
          color: rgba(102, 102, 102, 1);
        }
        .plan-total {
          font-size: 12px;
          color: rgba(102, 102, 102, 1);
        }
      }
      .plan-expiry {
        flex: 0 0 auto;
        font-size: 14px;
        line-height: 18px;
        color: #7d7e87;
      }
      .plan-bar {
        margin-top: 8px;
        height: 24px;
        overflow: hidden;
        background: #eef1f7;
        border-radius: 216px;
        .plan-bar-fill {
          height: 100%;
          background: linear-gradient(90deg, #4a8aff 0%, #1a6aff 100%);
          border-radius: 216px;
          transition: width 0.3s ease;
        }
      }
    }
  }
  .hot-models-card {
    min-height: 280px;
    .hot-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .hot-list {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 20px;
      margin-top: 16px;
      .hot-item {
        height: 188px;
        min-width: 0;
      }
    }
    .hot-no-data {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 40px 0;
      color: #7d7e87;
      font-size: 13px;
      img {
        width: 120px;
      }
    }
  }
}
</style>
