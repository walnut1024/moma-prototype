<template>
  <div class="order thin-overflow">
    <e-form
      class="inner-container"
      :model="orderInfo"
      label-position="left"
      :label-width="150"
      @submit.prevent
    >
      <operateContainer>
        <!-- <e-form-item
          prop="ecscProjectId"
          :label="$t('orderManage.order.newServiceOrder.project')"
          style="margin-bottom: 38px"
        >
          <e-select
            v-model="orderInfo.ecscProjectId"
            ref="selectRef"
            @on-change="onChangeECSCProjectId"
            style="width: 240px"
          >
            <e-option
              v-for="item in ecscProjectList"
              :value="item.id"
              :key="item.id"
              >{{ item.name }}</e-option
            >
          </e-select>
        </e-form-item> -->
        <!-- <e-form-item
          prop="poolId"
          :label="$t('orderManage.order.newServiceOrder.regionAndZone')"
          style="margin-bottom: 38px"
        >
          <div style="display: flex">
            <e-areaSelect
              @on-change="onChangePoolId"
              :areas="currentPools"
              :key="orderInfo.poolId"
              :value="orderInfo.poolId"
            ></e-areaSelect>
            <orderTag :text="orderInfo.zoneName" />
          </div>
        </e-form-item> -->

        <!-- <serviceTypes
          :order-info="orderInfo"
          @changeServiceType="onChangeServiceType"
        /> -->

        <npPermission
          v-if="isNoPermission"
          :service-type="orderInfo.serviceType"
        />

        <template v-else>
          <e-form-item
            class="order-type-item"
            prop="periodType"
            :label="$t('orderManage.order.newServiceOrder.feeType')"
            style="margin-bottom: 11px"
          >
            <chargeType
              v-if="orderInfo.poolId"
              :order-info="orderInfo"
              @changePeriodType="onChangePeriodType"
            />
            <div class="period-type-info">
              <span v-if="orderInfo.periodType === 'hour'">{{ $t('orderManage.order.newServiceOrder.hourBillingDesc') }}</span>
              <!-- 按资源包计费 - 暂时注释 <span v-else-if="orderInfo.periodType === 'once'">一次性收取产品的全部费用，在订购月的次月1日进行一次性出账，不支持退订</span> -->
              <span v-else-if="orderInfo.periodType === 'month'">{{ $t('orderManage.order.newServiceOrder.monthBillingDesc') }}</span>
            </div>
          </e-form-item>
        </template>
      </operateContainer>

      <template v-if="!isNoPermission">
        <studioToken
          ref="studioTokenRef"
          :order-info="orderInfo"
          :origin-pools="originPools"
        />
      </template>
    </e-form>
    <e-spin
      :show="store.loadingStore.status"
      fix
    />
  </div>
</template>

<script setup>
import { useAppConfig } from '@/utils/appConfig'
import sensors from 'sa-sdk-javascript'
import { ref, computed, onBeforeMount, onMounted, nextTick } from 'vue'
import { operateContainer, orderTag, chargeType, studioToken, serviceTypes, npPermission, poolBottomTip } from '@/views/order/components'
import { useRoute } from '@/utils/vueApis'
import { queryReOrderInfo } from '@/api/newOrder'
import { PLATEFORMS } from '@/utils/common.js'
import store from '@/store'
import { setLocalStorageExpiry } from '@/utils/index.js'
import { queryECSCProjectList } from '@/api/attachProject.js'
import { getECSCProjectListParams } from '@/utils/momaContext'
import TokenPlanCoefficient from './components/tokenPlanCoefficient.vue'
import { useI18n } from 'vue-i18n'
const route = useRoute()
const config = useAppConfig()
const { userInfo } = store.userStore
const { t } = useI18n()

const props = defineProps({
  regions: Array,
  originPools: Array
})

const studioTokenRef = ref()

const orderInfo = ref({
  poolId: '',
  zoneId: '',
  zoneName: '',
  zoneDesc: '',
  serviceType: '',
  instanceType: '',

  clusterVersion: '',
  periodType: '',
  duration: 1,
  autoRenew: false,
  clusterName: '',
  specCode: '',
  nodeNum: 0,
  maxNodeNum: 1,
  checkMaxFailedReason: '',
  hasReadProto: false,

  kcsVpc: '',
  kcsMaster: [],
  kcsWorker: [],
  ecs: '',
  system: '',
  data: '',
  ecscProjectId: ''
})

const currentPools = ref([])
const isNoPermission = computed(() => {
  return !userInfo.isMaaSStudioWhiteUser && orderInfo.value.serviceType === 'presetModelService'
})

const codingPlanInfo = computed(() => [
  t('orderManage.order.newServiceOrder.effectRule'),
  t('orderManage.order.newServiceOrder.mutexRule'),
  t('orderManage.order.newServiceOrder.upgradeRule'),
  t('orderManage.order.newServiceOrder.unsubscribeRule'),
  t('orderManage.order.newServiceOrder.renewRule')
])

onBeforeMount(async () => {
  if (route.query.orderId && route.query.from) {
    // 统一订购确认页返回，先回填资源池、可用区、订购类型、计费方式、规格和数量
    await queryReOrderInfo(orderInfo.value.poolId, route.query.orderId).then((res) => {
      // 资源池回填
      orderInfo.value.poolId = res?.poolId
      //可用区回填
      let zoneInfoList = props.originPools?.find((item) => item.poolId === res?.poolId)?.zoneInfo
      const zone = zoneInfoList?.find((item) => item.zoneId === res?.zoneId)
      if (zone) {
        orderInfo.value.zoneId = zone.zoneId
        orderInfo.value.zoneName = zone.zoneName
        orderInfo.value.zoneDesc = zone.zoneDesc
      }
      // 计费方式、规格、数量
      const monthFromList = ['codingPlan', 'tokenPlanTeam']
      if (route.query.from && monthFromList.includes(route.query.from)) {
        // Token Plan订阅拆分后，确认页回跳通过 from 标识月包场景
        orderInfo.value.periodType = 'month'
        studioTokenRef.value.codingPlanOrderData.openReOrder = res?.autoRenew ?? false
        studioTokenRef.value.codingPlanOrderData.chaGroupId = res?.items[0]?.chaGroupId
        studioTokenRef.value.codingPlanOrderData.duration = res?.duration
        studioTokenRef.value.codingPlanOrderData.orderNum = res?.items[0]?.productOrderNum
        studioTokenRef.value.codingPlanOrderData.comboName = res?.items[0]?.packageName
      } else if (res?.feeType === 'BILL') {
        orderInfo.value.periodType = 'hour'
        if (route.query.from === 'cooperativePlan') {
          studioTokenRef.value.tokenModelCategory = 'cooperativePlan'
        } else if (route.query.from === 'presetModelService') {
          studioTokenRef.value.tokenModelCategory = 'presetModelService'
        }
        res.items.forEach((item) => {
          studioTokenRef.value.targetId.push(item.chaGroupId)
        })
      } else if (res?.feeType === 'ONCE') {
        orderInfo.value.periodType = 'once'
        if (route.query.from === 'aicc') {
          studioTokenRef.value.packageModelCategory = 'aicc'
          studioTokenRef.value.replyAiccOnceChaGroupId = res?.items[0]?.chaGroupId
          studioTokenRef.value.replyAiccOnceOrderNum = res?.items[0]?.productOrderNum
        } else if (route.query.from === 'presetModelService') {
          studioTokenRef.value.packageModelCategory = 'presetModelService'
          studioTokenRef.value.replyOnceChaGroupId = res?.items[0]?.chaGroupId
          studioTokenRef.value.replySelfOnceOrderNum = res?.items[0]?.productOrderNum
        }
      } else if (res?.feeType === 'MONTH') {
        // Token Plan订阅
        orderInfo.value.periodType = 'month'
        studioTokenRef.value.codingPlanOrderData.openReOrder = res?.autoRenew ?? false
        studioTokenRef.value.codingPlanOrderData.chaGroupId = res?.items[0]?.chaGroupId
        studioTokenRef.value.codingPlanOrderData.duration = res?.duration
        studioTokenRef.value.codingPlanOrderData.orderNum = res?.items[0]?.productOrderNum
        studioTokenRef.value.codingPlanOrderData.comboName = res?.items[0]?.packageName
      }
    })
  } else {
    orderInfo.value.poolId =
      route.query?.poolId && props.originPools.find((item) => item.poolId === route.query?.poolId) ? route.query.poolId : props.originPools[0]?.poolId
    onChangePoolId(orderInfo.value.poolId, 'mount')
  }
  orderInfo.value.serviceType = 'presetModelService'
  reportOrderType(periodTypeNameMap.value[orderInfo.value.periodType] || t('orderManage.order.newServiceOrder.presetModelService'))
})

const onChangePoolId = (val, type) => {
  if (type !== 'mount') orderInfo.value.poolId = val

  if (type === 'mount') {
    if (route.query.fromSource === 'mobileclaw' || route.query.mobileClawType === 'personal' || route.query.mobileClawType === 'team') {
      orderInfo.value.periodType = 'month'
    } else {
      orderInfo.value.periodType = route.query.feeType || 'hour'
      nextTick(() => {
        if (orderInfo.value.periodType === 'hour') {
          studioTokenRef.value.tokenModelCategory = route.query?.serviceType || 'presetModelService'
        } else if (orderInfo.value.periodType === 'once') {
          studioTokenRef.value.packageModelCategory = route.query?.serviceType || 'presetModelService'
        }
      })
    }
  } else {
    // 重置计费方式
    if (route.query.fromSource === 'mobileclaw' || route.query.mobileClawType === 'personal' || route.query.mobileClawType === 'team') {
      orderInfo.value.periodType = 'month'
    } else {
      orderInfo.value.periodType = 'hour'
    }
  }

  //可用区信息赋值
  let zoneInfoList = props.originPools?.find((item) => item.poolId === val)?.zoneInfo
  let zone = zoneInfoList?.find((item) => item.zoneName === '可用区一') || zoneInfoList?.[0]
  if (zone) {
    orderInfo.value.zoneId = zone.zoneId
    orderInfo.value.zoneName = zone.zoneName
    orderInfo.value.zoneDesc = zone.zoneDesc
  }

  if (type !== 'mount') {
    studioTokenRef.value.updataSpecData()
  }
}

// 计费方式名称映射
const periodTypeNameMap = computed(() => ({
  hour: t('orderManage.order.newServiceOrder.tokenUsageBilling'),
  once: t('orderManage.order.newServiceOrder.resourcePackageBilling'),
  month: t('orderManage.common.tokenPlanSubscribe')
}))

const onChangeServiceType = () => {
  reportOrderType()
}

// 修改计费方式
const onChangePeriodType = (value) => {
  orderInfo.value.periodType = value
  reportOrderType(periodTypeNameMap.value[value])
  studioTokenRef.value.updataSpecData()
}

const reportOrderType = (title) => {
  let ECLOUD_PRODUCTION = 'ecloud.10086.cn'
  if (window.location.host === ECLOUD_PRODUCTION) {
    sensors.track('pruchase_baseConfOperateClick', {
      content_name: t('orderManage.order.newIndex.orderTitle'),
      button_name: title || t('orderManage.order.newServiceOrder.presetModelService')
    })
  }
}

onMounted(() => {
  getECSOProjectList()
  if (PLATEFORMS.includes(route.query.plateform)) {
    setLocalStorageExpiry('plateform', route.query.plateform, 7)
  }
  currentPools.value = props.regions
})

// 对接私有云
const ecscProjectList = ref([])

const getECSOProjectList = async () => {
  // 优先从 sessionStorage 缓存读取（initMomaContext 已写入），避免重复请求
  const cached = sessionStorage.getItem('momaProjectList')
  if (cached) {
    try {
      ecscProjectList.value = JSON.parse(cached)
    } catch (e) {
      // 缓存解析失败，回退到 API 请求
    }
  }
  if (!ecscProjectList.value.length) {
    const res = await queryECSCProjectList(getECSCProjectListParams())
    if (res?.body) {
      ecscProjectList.value = res.body?.list
    }
  }
  const projectInfo = sessionStorage.getItem('projectInfo')
  const ecscProjectId = projectInfo && JSON.parse(projectInfo)?.ecscProjectId
  orderInfo.value.ecscProjectId = ecscProjectId || ecscProjectList.value?.[0]?.id
}

const onChangeECSCProjectId = (id) => {
  const str = JSON.stringify({
    projectId: '',
    thirdParty: false,
    ecscProjectId: id
  })
  sessionStorage.setItem('projectInfo', str)

  studioTokenRef.value.updataSpecData()
}
</script>

<style lang="scss" scoped>
.order {
  position: relative;
  padding-bottom: 80px;

  .inner-container {
    .order-type-item {
      margin-bottom: 24px;
    }
  }

  .buy-warn {
    margin: 20px;
    padding: 12px 24px;
    background-color: #fdf5e6;
    border: 1px solid #f9d99b;
    border-radius: 8px;

    .title-wrap {
      display: flex;
      align-items: center;
      gap: 6px;
      .warn-title {
        color: #1f1f21;
        font-size: 14px;
        font-weight: 500;
        line-height: 20px;
      }
    }

    .warn-text {
      margin-top: 4px;
      padding-left: 24px;
      color: #3e3f43;
      font-size: 14px;

      .text-row {
        line-height: 20px;
      }
    }
  }
}

.period-type-info {
  margin-top: 0px;
  margin-bottom: 10px;
  font-size: 12px;
  line-height: 12px;
  color: #7d7e87;
}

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
</style>
