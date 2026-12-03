<template>
  <operateContainer>
    <e-form v-if="codingPlanSpecificationsList.length > 0">
      <e-formItem :label-width="150">
        <template #label>
          <span class="prefix">*</span>
          <span style="margin-right: 5px">{{ $t('orderManage.common.resourceSpec') }}</span>
          <e-tooltip
            max-width="300"
            placement="top"
            transfer
          >
            <e-icon
              class="title-info"
              type="help-circle"
              size="14"
            />
            <template #content>
              <span>{{ $t('orderManage.order.codingPlanSpec.codingPlanSeeDetail') }} 。</span>
              <span>{{ $t('orderManage.order.codingPlanSpec.tokenPlanSeeDetail') }} </span>
            </template>
          </e-tooltip>
        </template>
        <!-- mobileclaw跳转过来参数为fromSource才展示 -->
        <e-alert
          v-if="route.query.fromSource === 'mobileclaw'"
          type="warning"
          :show-icon="false"
          size="small"
          style="max-width: 1060px"
        >
          <template #desc>
            <span class="err-text">{{ $t('orderManage.order.codingPlanSpec.personalOrderTip') }}</span>
          </template>
        </e-alert>
        <div
          v-if="isCodingPlanOrdered"
          class="spec-wrap"
        >
          <!-- 订购过个人版时，个人版被禁用 -->
          <template
            v-for="item in personSpecList"
            :key="item.chaGroupId"
          >
            <e-tooltip
              :content="$t('orderManage.order.codingPlanSpec.codingPlanOrderedTip')"
              max-width="216"
              transfer
            >
              <div class="disabled-charge-item">
                <div class="spec-level disabled-spec-level">
                  {{ getSpecDesc(item.chaGroupName) }}
                </div>
                <div class="content">
                  <span class="title">{{ item.chaGroupName }}</span>
                  <span class="sub-title">{{ getSubTitle(item.chaGroupName) }}</span>
                  <div class="price-container">
                    <span class="prefix">￥</span>
                    <span class="price">{{ item.scenes[0]?.fee }}</span>
                    <span class="unit">{{ getFeeUnit(item.chaGroupName) }}</span>
                  </div>
                  <span class="interest-title">{{ $t('orderManage.order.codingPlanSpec.interestTitle') }}</span>
                  <template v-if="item.chaGroupName.includes('Coding Plan')">
                    <div
                      v-for="el in getIntersetData(item.chaGroupName)"
                      :key="el.title"
                      class="interest-row"
                    >
                      <span class="row-title">{{ el.title }}</span>
                      <span class="row-title"
                        >{{ $t('orderManage.order.codingPlanSpec.maxAbout') }}<span class="value">{{ el.value }}</span
                        >{{ $t('orderManage.order.codingPlanSpec.timesUnit') }}</span
                      >
                    </div>
                  </template>
                </div>
              </div>
            </e-tooltip>
          </template>
          <!-- 订购过个人版时，企业版可以订购 -->
          <div
            class="charge-item"
            :class="{ active: item.chaGroupName === codingPlanOrderData.chaGroupName }"
            v-for="item in groupSpecList"
            :key="item.chaGroupId"
            @click="onSpecChange(item)"
          >
            <div
              class="spec-level"
              :class="{ active: item.chaGroupName === codingPlanOrderData.chaGroupName }"
            >
              {{ getSpecDesc(item.chaGroupName) }}
            </div>
            <div class="content">
              <span
                class="title"
                :class="{ active: item.chaGroupName === codingPlanOrderData.chaGroupName }"
                >{{ item.chaGroupName }}</span
              >
              <span class="sub-title">{{ getSubTitle(item.chaGroupName) }}</span>
              <div class="price-container">
                <span class="prefix">￥</span>
                <span class="price">{{ item.scenes[0]?.fee }}</span>
                <span class="unit">{{ getFeeUnit(item.chaGroupName) }}</span>
              </div>
              <span class="interest-title">{{ $t('orderManage.order.codingPlanSpec.interestTitle') }}</span>
              <template v-if="item.chaGroupName.includes('Token Plan')">
                <div class="interest-row">
                  <span class="row-title">{{ $t('orderManage.order.codingPlanSpec.largeCapacityPlan') }}</span>
                  <span class="row-title"
                    ><span class="value">{{ $t('orderManage.order.codingPlanSpec.fiveBillion') }}</span
                    >tokens</span
                  >
                </div>
                <div class="interest-row">
                  <span class="row-title">{{ $t('orderManage.order.codingPlanSpec.enjoyMainstreamModel') }}</span>
                  <div class="row-title model-list">
                    <span class="support-model-content">
                      <span>{{ supportModelPreview }}</span>
                      <template v-if="supportModelList.length > 5">
                        <span>{{ t('orderManage.order.codingPlanSpec.andMore') }}</span>
                        <e-tooltip
                          theme="light"
                          transfer
                          max-width="320"
                          placement="bottom"
                        >
                          <span class="view-all-trigger"
                            >{{ t('orderManage.order.codingPlanSpec.view')
                            }}<span class="view-all-model">{{ t('orderManage.order.codingPlanSpec.viewAllModels') }}</span></span
                          >
                          <template #content>
                            <div class="all-model-list">
                              <div
                                v-for="(model, index) in supportModelList"
                                :key="index"
                                class="all-model-item"
                              >
                                {{ model }}
                              </div>
                            </div>
                          </template>
                        </e-tooltip>
                      </template>
                    </span>
                  </div>
                </div>
                <div class="interest-row">
                  <span class="row-title">{{ $t('orderManage.order.codingPlanSpec.multiTeamManagement') }}</span>
                  <span class="row-title">{{ $t('orderManage.order.codingPlanSpec.multiTeamDesc') }}</span>
                </div>
              </template>
            </div>
          </div>
        </div>
        <div
          v-else
          class="spec-wrap"
        >
          <!-- 没订购过个人版时，个人版和企业版都可订购 -->
          <div
            class="charge-item"
            :class="{ active: item.chaGroupName === codingPlanOrderData.chaGroupName }"
            v-for="item in codingPlanSpecificationsList"
            :key="item.chaGroupId"
            @click="onSpecChange(item)"
          >
            <div
              class="spec-level"
              :class="{ active: item.chaGroupName === codingPlanOrderData.chaGroupName }"
            >
              {{ getSpecDesc(item.chaGroupName) }}
            </div>
            <div class="content">
              <span
                class="title"
                :class="{ active: item.chaGroupName === codingPlanOrderData.chaGroupName }"
                >{{ item.chaGroupName }}</span
              >
              <span class="sub-title">{{ getSubTitle(item.chaGroupName) }}</span>
              <div class="price-container">
                <span class="prefix">￥</span>
                <span class="price">{{ item.scenes[0]?.fee }}</span>
                <span class="unit">{{ getFeeUnit(item.chaGroupName) }}</span>
              </div>
              <span class="interest-title">{{ $t('orderManage.order.codingPlanSpec.interestTitle') }}</span>
              <template v-if="item.chaGroupName.includes('Coding Plan')">
                <div
                  v-for="el in getIntersetData(item.chaGroupName)"
                  :key="el.title"
                  class="interest-row"
                >
                  <span class="row-title">{{ el.title }}</span>
                  <span class="row-title"
                    >{{ $t('orderManage.order.codingPlanSpec.maxAbout') }}<span class="value">{{ el.value }}</span
                    >{{ $t('orderManage.order.codingPlanSpec.timesUnit') }}</span
                  >
                </div>
              </template>
              <template v-else-if="item.chaGroupName.includes('Token Plan')">
                <div class="interest-row">
                  <span class="row-title">{{ $t('orderManage.order.codingPlanSpec.largeCapacityPlan') }}</span>
                  <span class="row-title"
                    ><span class="value">{{ $t('orderManage.order.codingPlanSpec.fiveBillion') }}</span
                    >tokens</span
                  >
                </div>
                <div class="interest-row">
                  <span class="row-title">{{ $t('orderManage.order.codingPlanSpec.enjoyMainstreamModel') }}</span>
                  <div class="row-title model-list">
                    <span class="support-model-content">
                      <span>{{ supportModelPreview }}</span>
                      <template v-if="supportModelList.length > 5">
                        <span>{{ t('orderManage.order.codingPlanSpec.andMore') }}</span>
                        <e-tooltip
                          theme="light"
                          transfer
                          max-width="320"
                          placement="bottom"
                        >
                          <span class="view-all-trigger"
                            >{{ t('orderManage.order.codingPlanSpec.view')
                            }}<span class="view-all-model">{{ t('orderManage.order.codingPlanSpec.viewAllModels') }}</span></span
                          >
                          <template #content>
                            <div class="all-model-list">
                              <div
                                v-for="(model, index) in supportModelList"
                                :key="index"
                                class="all-model-item"
                              >
                                {{ model }}
                              </div>
                            </div>
                          </template>
                        </e-tooltip>
                      </template>
                    </span>
                  </div>
                </div>
                <div class="interest-row">
                  <span class="row-title">{{ $t('orderManage.order.codingPlanSpec.multiTeamManagement') }}</span>
                  <span class="row-title">{{ $t('orderManage.order.codingPlanSpec.multiTeamDesc') }}</span>
                </div>
              </template>
            </div>
          </div>
        </div>
        <div
          v-if="codingPlanOrderData.chaGroupName?.includes('Coding Plan')"
          class="no-copy"
        >
          <e-tag
            size="large"
            color="error"
            >{{ $t('orderManage.common.attention') }}</e-tag
          >
          <span class="err-text">
            {{ $t('orderManage.order.codingPlanSpec.currentSupport') }}{{ supportModels }}{{ $t('orderManage.order.codingPlanSpec.modelSuffix') }}
          </span>
        </div>
      </e-formItem>
    </e-form>
    <div
      v-else
      class="no-order"
    >
      <img
        src="@/assets/img/undercarriage.png"
        alt=""
      />
      <div>{{ $t('orderManage.common.specNotOnShelf') }}</div>
    </div>
  </operateContainer>
</template>
<script setup>
import { useAppConfig } from '@/utils/appConfig'
import { computed } from 'vue'
import { operateContainer } from '@/views/order/components'
import { useRoute } from '@/utils/vueApis'
import { onOpenHelperModal } from '@/utils/index.js'
import CheckEllipsis from '@/views/console/components/CheckEllipsis.vue'
import { useI18n } from 'vue-i18n'

const props = defineProps({
  codingPlanSpecificationsList: Array,
  codingPlanOrderData: Object,
  poolId: String
})
const emit = defineEmits(['handleSpecChange'])
const config = useAppConfig()
const route = useRoute()
const { t } = useI18n()

// 支持模型列表
const supportModelList = computed(() => {
  if (!config.tokenPlan?.supportModel) return []
  return config.tokenPlan?.supportModel
    .split('、')
    .map((m) => m.trim())
    .filter(Boolean)
})
const supportModelPreview = computed(() => supportModelList.value.slice(0, 5).join('、'))

const supportModels = config.codingPlan?.supportModel[props.poolId]?.join('、') || ''

const getLiteInterest = () => [
  {
    title: t('orderManage.order.codingPlanSpec.per5HoursRequests'),
    value: 1200
  },
  {
    title: t('orderManage.order.codingPlanSpec.perWeekRequests'),
    value: 9000
  },
  {
    title: t('orderManage.order.codingPlanSpec.perMonthRequests'),
    value: 18000
  }
]
const getProInterest = () => [
  {
    title: t('orderManage.order.codingPlanSpec.per5HoursRequests'),
    value: 6000
  },
  {
    title: t('orderManage.order.codingPlanSpec.perWeekRequests'),
    value: 45000
  },
  {
    title: t('orderManage.order.codingPlanSpec.perMonthRequests'),
    value: 90000
  }
]

const personSpecList = computed(() => {
  return props.codingPlanSpecificationsList.filter((item) => item.chaGroupName.includes('Coding Plan')) // 个人版规格
})
const groupSpecList = computed(() => {
  return props.codingPlanSpecificationsList.filter((item) => item.chaGroupName.includes('Token Plan')) // 企业版规格
})
const isCodingPlanOrdered = computed(() => {
  // codingplan个人版是否订购过，企业版与个人版互斥
  return personSpecList.value.some((item) => item.isOrdered)
})

const getSpecDesc = (chaGroupName) => {
  switch (chaGroupName) {
    case 'Coding Plan Lite': {
      return t('orderManage.order.codingPlanSpec.litePlan')
    }
    case 'Coding Plan Pro': {
      return t('orderManage.order.codingPlanSpec.proPlan')
    }
    case 'Token Plan 团队版': {
      return t('orderManage.order.codingPlanSpec.enterprisePlan')
    }
    default:
      return ''
  }
}

const getSubTitle = (chaGroupName) => {
  switch (chaGroupName) {
    case 'Coding Plan Lite': {
      return t('orderManage.order.codingPlanSpec.litePlanSub')
    }
    case 'Coding Plan Pro': {
      return t('orderManage.order.codingPlanSpec.proPlanSub')
    }
    case 'Token Plan 团队版': {
      return t('orderManage.order.codingPlanSpec.enterprisePlanSub')
    }
    default:
      return ''
  }
}

const getFeeUnit = (chaGroupName) => {
  if (chaGroupName.includes('Coding Plan')) {
    return t('orderManage.common.perMonth')
  } else if (chaGroupName.includes('Token Plan')) {
    return t('orderManage.common.perUnitPerMonth')
  } else {
    return ''
  }
}

const getIntersetData = (chaGroupName) => {
  switch (chaGroupName) {
    case 'Coding Plan Lite': {
      return getLiteInterest()
    }
    case 'Coding Plan Pro': {
      return getProInterest()
    }
    default:
      return []
  }
}

const onSpecChange = (item) => {
  emit('handleSpecChange', item)
}
</script>
<style lang="scss" scoped>
.spec-wrap {
  display: flex;
  gap: 20px;

  .disabled-charge-item {
    width: 340px;
    height: 308px;
    border: 1px solid #cdd3e3;
    border-radius: 12px;
    background-color: #f5f5f6;
  }

  .charge-item {
    width: 340px;
    height: 308px;
    border: 1px solid #cdd3e3;
    cursor: pointer;
    border-radius: 12px;

    &:hover {
      border: 1px solid #4787ff;

      .content {
        .title {
          color: #4787ff;
        }
      }
    }
  }

  .charge-item.active {
    border: 1px solid #1a6aff;
    background-image: url('@/assets/img/order/codingPlanSelected.png');
    background-size: cover;
  }

  .spec-level {
    width: 72px;
    height: 24px;
    border-radius: 0 12px 0 12px;
    margin-left: auto;
    background-color: #eff1f7;
    color: #1a6aff;
    font-weight: 600;
    line-height: 24px;
    text-align: center;
  }

  .disabled-spec-level {
    color: #9d9ea9;
  }

  .spec-level.active {
    background-color: #1a6aff;
    color: #ffffff;
  }

  .content {
    padding: 10px 20px 32px 20px;
    display: flex;
    flex-direction: column;

    .title {
      color: #1f1f21;
      font-weight: 500;
      font-size: 18px;
      line-height: 18px;
    }

    .title.active {
      color: #1a6aff;
    }

    .sub-title {
      color: #7d7e87;
      line-height: 18px;
      margin-top: 8px;
    }

    .price-container {
      height: 64px;
      margin-top: 20px;
      padding-bottom: 16px;
      border-bottom: 1px dashed #cdd3e3;

      .prefix {
        font-size: 16px;
        color: #1f1f21;
      }

      .price {
        font-size: 36px;
        color: #1f1f21;
      }

      .unit {
        font-size: 16px;
        color: #7d7e87;
      }
    }

    .interest-title {
      color: #1f1f21;
      font-weight: 500;
      line-height: 12px;
      margin: 16px 0 6px 0;
    }

    .interest-row {
      display: flex;
      justify-content: space-between;
      line-height: 18px;
      margin-top: 6px;
      font-size: 12px;

      .row-title {
        color: #7d7e87;
        .value {
          color: #1f1f21;
        }
      }

      .model-list {
        height: 36px;
        width: 200px;

        .support-model-content {
          display: inline-flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 0 4px;
        }

        .view-all-trigger {
          cursor: pointer;
          .view-all-model {
            color: #1a6aff;
            &:hover {
              text-decoration: underline;
            }
          }
        }
      }
    }
  }
}

.all-model-list {
  max-height: 240px;
  overflow-y: auto;
  padding: 4px 0;
  .all-model-item {
    padding: 6px 12px;
    font-size: 13px;
    line-height: 20px;
    color: #1f1f21;
    white-space: nowrap;
  }
}

.no-copy {
  margin-top: 6px;
}
.err-text {
  font-size: 14px;
  color: #e63a2e;
}
.no-order {
  margin: 0px 0px 20px 0px;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.link {
  cursor: pointer;
  color: #1a6aff;
}
.prefix {
  display: inline-block;
  margin-right: 4px;
  line-height: 1;
  font-family: SimSun;
  color: #e63a2e;
}
</style>
