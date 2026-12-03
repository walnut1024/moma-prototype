<template>
  <operateContainer>
    <e-form v-if="specList.length > 0">
      <e-formItem :label-width="150">
        <template #label>
          <span class="prefix">*</span>
          <span style="margin-right: 5px">{{ $t('orderManage.common.packageType') }}</span>
        </template>
        <!-- 套餐类型：config 控制是否显示版本 tab -->
        <div
          v-if="tokenPlanEditions?.length > 1"
          class="edition-tabs"
        >
          <div
            v-for="ed in tokenPlanEditions"
            :key="ed"
            class="edition-tab"
            :class="{ active: edition === ed }"
            @click="onEditionChange(ed)"
          >
            {{ ed === 'personal' ? $t('orderManage.common.personalEdition') : $t('orderManage.common.teamEdition') }}
          </div>
        </div>
        <div class="spec-wrap">
          <div
            v-for="item in filteredSpecList"
            :key="item.chaGroupId"
            :class="[
              'charge-item',
              {
                active: item.chaGroupId === codingPlanOrderData.chaGroupId,
                disabled: item.disabled,
                trial: item.isTrial
              }
            ]"
            @click="!item.disabled && onSpecChange(item)"
          >
            <img
              class="trial-badge"
              src="@/assets/img/order/onlyOnce.png"
              :alt="$t('orderManage.order.codingPlanSpec.onlyOnce')"
            />
            <!-- 已订购，不可重复订购 -->
            <div class="disabled-mask">
              {{ item.disabledTip }}
            </div>
            <div class="content">
              <span
                class="title"
                :class="{ active: item.chaGroupId === codingPlanOrderData.chaGroupId }"
                >{{ item.displayedChaGroupName?.replace(/^.*\//, '').replace(/^[^-]*-(.+)-[^-]*$/, '$1') }}</span
              >
              <span class="sub-title">{{ item.desc }}</span>
              <div class="price-container">
                <span class="prefix-rmb">￥</span>
                <span class="price">{{ item.scenes[0]?.fee }}</span>
                <span class="unit">{{ $t('orderManage.common.perUnitPerMonth') }}</span>
              </div>
              <div class="com-power">
                <span class="power">{{ item.scenes[0]?.tokenNum }}</span>
                <span>{{ $t('orderManage.order.codingPlanSpec.tokensPerUnit') }}</span>
                <span
                  v-if="item.trialMonth"
                  class="trial-duration-tip"
                >
                  {{ $t('orderManage.tokenPlanSpecBase.validPeriodMonths', { count: item.trialMonth }) }}
                </span>
              </div>
            </div>
          </div>
        </div>
        <div class="warning-tip">
          <template v-if="edition === 'team'">
            <div class="tip-row">
              <span class="title">{{ $t('orderManage.order.codingPlanSpec.supportModel') }}</span>
              <span>
                {{ $t('orderManage.tokenPlanSpecBase.teamSupportPrefix') }}{{ teamModelSummary }}{{ $t('orderManage.order.codingPlanSpec.andMore')
                }}{{ $t('orderManage.order.codingPlanSpec.view') }}
                <ModelDiscountTooltip placement="top-end">
                  <span class="api-style">{{ $t('orderManage.tokenPlanSpecBase.allModelsAndDeduction') }}</span>
                </ModelDiscountTooltip>
              </span>
            </div>
          </template>
          <div class="tip-row">
            <span class="title">{{ $t('orderManage.order.codingPlanSpec.usageScope') }}</span>
            <span>{{ $t('orderManage.order.codingPlanSpec.usageScopeDesc') }}</span>
          </div>
          <div class="tip-row no-title">
            <span>{{ $t('orderManage.order.codingPlanSpec.multiTeamManagementDesc') }}</span>
          </div>
          <div class="tip-row">
            <span class="title">{{ $t('orderManage.order.codingPlanSpec.usageInstruction') }}</span>
            <span v-if="!showDeductionDetail">
              <span
                class="link"
                @click="goToOrderManage"
                >{{ $t('orderManage.common.tokenPlanSubscribe') }}<e-icon type="skip"></e-icon
              ></span>
              {{ $t('orderManage.order.codingPlanSpec.managePlan') }}
            </span>
            <span
              v-else
              class="usage-desc"
            >
              {{ $t('orderManage.order.codingPlanSpec.deductionCoefficient') }}<br />
              {{ $t('orderManage.order.codingPlanSpec.deductionRule') }}<br />
              {{ $t('orderManage.order.codingPlanSpec.basicTokens') }}<br />
              {{ $t('orderManage.order.codingPlanSpec.convertedTokens') }}<br />
              {{ $t('orderManage.order.codingPlanSpec.deductionExample') }}
            </span>
          </div>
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
import { pageUrl } from '@moma/shared'
import { useAppConfig } from '@/utils/appConfig'
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import operateContainer from './operateContainer'
import ModelDiscountTooltip from './ModelDiscountTooltip.vue'
import { getModelDiscountList } from './tokenPlanDiscount'

const props = defineProps({
  tokenPlanEditions: {
    type: Array,
    default: () => []
  },
  specList: {
    type: Array,
    default: () => []
  },
  codingPlanOrderData: Object,
  poolId: String,
  edition: {
    type: String,
    default: 'personal'
  }
})
const emit = defineEmits(['handleSpecChange', 'handleEditionChange'])
const config = useAppConfig()
const { t } = useI18n()

// === 订购页 config 驱动 ===
const orderCfg = computed(() => config?.order || {})
// 按版本过滤规格（仅当显示 tab 时才过滤）
const filteredSpecList = computed(() => {
  return props.specList?.filter((item) => item.packageType === props.edition) || []
})
// 是否显示抵扣系数详细说明（江苏显示详细版）
const showDeductionDetail = computed(() => orderCfg.value.showDeductionDetail === true)

// 支持模型列表
const supportModelList = computed(() => {
  if (!config.tokenPlan?.supportModel) return []
  return config.tokenPlan?.supportModel
    .split('、')
    .map((m) => m.trim())
    .filter(Boolean)
})
const supportModelPreview = computed(() => supportModelList.value.slice(0, 5).join(t('orderManage.tokenPlan.modelSeparator')))

const goToOrderManage = () => {
  window.open(`${pageUrl(config.order?.icpUrls?.orderManage)}?poolId=${props.poolId}&outerTab=modelSubscribe&innerTab=tokenPlan`, '_blank')
}

const onSpecChange = (item) => {
  emit('handleSpecChange', item)
}

const onEditionChange = (val) => {
  emit('handleEditionChange', val)
}

// 团队版提示：支持模型摘要（取接口返回的前 6 个模型名，区分大小写）
const teamModelSummary = ref(t('orderManage.tokenPlanSpecBase.multiModel'))

onMounted(async () => {
  const list = await getModelDiscountList()
  if (list.length) {
    teamModelSummary.value = list
      .slice(0, 6)
      .map((item) => item.model)
      .join(t('orderManage.tokenPlan.modelSeparator'))
  }
})
</script>
<style lang="scss" scoped>
.usage-desc {
  line-height: 1.8;
  font-size: 13px;
  color: #4b6078;
}

.edition-tabs {
  display: flex;
  gap: 0;
  margin-bottom: 16px;

  .edition-tab {
    min-width: 88px;
    height: 32px;
    line-height: 30px;
    text-align: center;
    padding: 0 16px;
    border: 1px solid #cdd3e3;
    cursor: pointer;
    font-size: 14px;
    color: #1f1f21;
    border-radius: 4px;
    background-color: #f6f7fb;
    user-select: none;

    &:not(:last-child) {
      margin-right: 16px;
    }

    &:hover {
      color: #1a6aff;
      border-color: #1a6aff;
    }

    &.active {
      background-color: #dce8ff;
      color: #1a6aff;
      border-color: #1a6aff;
    }
  }
}

.spec-wrap {
  display: flex;
  flex-wrap: wrap;
  gap: 20px;

  // 置灰遮罩：深色半透明遮罩盖住卡片内容 + 白色文案「已订购，不可重复订购」，不可点击
  .disabled-mask {
    opacity: 0;
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 2;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 12px;
    font-size: 20px;
    font-weight: 600;
    color: #fff;
    background: rgba(31, 31, 33, 0.55);
    user-select: none;
    text-align: center;
  }

  .trial-badge {
    opacity: 0;
    position: absolute;
    top: 0;
    right: 0;
    width: 72px;
    height: 24px;
    z-index: 1;
  }

  .content {
    padding: 20px;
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
      height: 48px;
      margin-top: 12px;

      .prefix-rmb {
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

    .com-power {
      display: flex;
      align-items: center;
      gap: 4px;
      font-size: 14px;
      color: #1f1f21;

      .power {
        font-weight: 500;
      }

      .trial-duration-tip {
        margin-left: auto;
        color: #e63a2e;
        font-size: 15px;
        font-weight: 500;
      }
    }

    .free-duration-tip {
      position: absolute;
      right: 12px;
      bottom: 8px;
      color: #e63a2e;
      font-size: 12px;
      font-weight: 500;
    }
  }

  .charge-item {
    min-width: 240px;
    height: 170px;
    border: 1px solid #cdd3e3;
    cursor: pointer;
    border-radius: 12px;
    position: relative;

    &:hover {
      border: 1px solid #4787ff;

      .content {
        .title {
          color: #4787ff;
        }
      }
    }

    &.active {
      border: 1px solid #1a6aff;
      background-image: url('@/assets/img/order/codingPlanSelected.png');
      background-size: cover;
    }

    &.trial {
      &.active {
        border: 1px solid transparent;
        background-image: url('@/assets/img/order/codingPlanSelected1.png');
        background-size: cover;
      }

      &::after {
        content: '';
        position: absolute;
        inset: -1px;
        border-radius: 13px;
        padding: 1px;
        background: linear-gradient(135deg, rgba(239, 81, 65, 1), rgba(243, 107, 39, 1), rgba(245, 138, 24, 1));
        -webkit-mask:
          linear-gradient(#fff 0 0) content-box,
          linear-gradient(#fff 0 0);
        -webkit-mask-composite: xor;
        mask:
          linear-gradient(#fff 0 0) content-box,
          linear-gradient(#fff 0 0);
        mask-composite: exclude;
        pointer-events: none;
        opacity: 0;
      }

      &:hover {
        border: 1px solid transparent;
      }

      &:hover::after,
      &.active::after {
        opacity: 1;
      }
      .trial-badge {
        opacity: 1;
      }
      .content {
        padding-right: 80px;
        .com-power {
          margin-right: -60px;
        }
      }
    }

    &.disabled {
      border-color: #e8e8e8;
      background-color: #fafafa;
      cursor: not-allowed;

      &:hover {
        border-color: #e8e8e8;

        .content {
          .title {
            color: #1f1f21;
          }
        }
      }
      .disabled-mask {
        opacity: 1;
      }
    }
  }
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

.warning-tip {
  margin-top: 20px;

  .api-style {
    color: #1a6aff;
    cursor: pointer;

    &:hover {
      text-decoration: underline;
    }
  }

  .tip-row {
    color: #7d7e87;
    font-size: 14px;
    line-height: 22px;

    .title {
      font-weight: 500;
    }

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

  .no-title {
    padding-left: 70px;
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
</style>
