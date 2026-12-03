<template>
  <div class="abnormal">
    <div class="main">
      <div class="detail">
        <template v-if="reason === noOrderAuthorityReason.noYxOrderAuthor">
          <img
            src="@/assets/img/noOrder.png"
            alt=""
          />
          <div class="abnormal-information">
            <div class="top">{{ $t('orderManage.order.abnormal.temporarilyUnavailable') }}</div>
            <div class="tip">{{ $t('orderManage.order.abnormal.noYxOrderAuthorTip') }}</div>
          </div>
          <e-button
            type="primary"
            @click="onBackEcloud()"
            >{{ $t('orderManage.order.abnormal.homePage') }}</e-button
          >
        </template>

        <template v-if="reason === noOrderAuthorityReason.isApproveUser">
          <img
            src="@/assets/img/noOrder.png"
            alt=""
          />
          <div class="abnormal-information">
            <div style="font-size: 14px; margin-bottom: 20px">{{ $t('orderManage.order.abnormal.activityNotQualified') }}</div>
          </div>
        </template>

        <template v-if="reason === noOrderAuthorityReason.noOrder">
          <img
            src="@/assets/img/noOrder.png"
            alt=""
          />
          <div class="abnormal-information">
            <div class="top">{{ $t('orderManage.order.abnormal.serviceTemporarilyUnavailable') }}</div>
            <div class="tip">{{ $t('orderManage.order.abnormal.insufficientPermissionTip') }}</div>
          </div>
          <e-button
            type="primary"
            @click="onBackEcloud()"
            >{{ $t('orderManage.order.abnormal.homePage') }}</e-button
          >
        </template>

        <template v-if="reason === noOrderAuthorityReason.blackListUser">
          <img
            src="@/assets/img/noOrder.png"
            alt=""
          />
          <div class="abnormal-information">
            <div class="top">{{ $t('orderManage.order.abnormal.serviceTemporarilyUnavailable') }}</div>
            <div class="tip">{{ $t('orderManage.order.abnormal.insufficientPermissionSimple') }}</div>
          </div>
          <e-button
            type="primary"
            @click="onBackEcloud()"
            >{{ $t('orderManage.order.abnormal.homePage') }}</e-button
          >
        </template>

        <template v-if="reason === noOrderAuthorityReason.allInOneNoPriority">
          <img
            src="@/assets/img/noOrder.png"
            alt=""
          />
          <div class="abnormal-information">
            <div class="top">{{ $t('orderManage.order.abnormal.serviceTemporarilyUnavailable') }}</div>
            <div class="tip">{{ $t('orderManage.order.abnormal.insufficientPermissionAllInOne') }}</div>
          </div>
          <e-button
            type="primary"
            @click="onBackEcloud()"
            >{{ $t('orderManage.order.abnormal.homePage') }}</e-button
          >
        </template>

        <template v-if="reason === noOrderAuthorityReason.userStatusUnNormal">
          <img
            src="@/assets/img/noOrder.png"
            alt=""
          />
          <div class="abnormal-information">
            <div class="top">{{ $t('orderManage.order.abnormal.serviceTemporarilyUnavailable') }}</div>
            <div class="tip">{{ $t('orderManage.order.abnormal.abnormalAccountTip') }}</div>
          </div>
          <e-button
            type="primary"
            @click="onBackEcloud()"
            >{{ $t('orderManage.order.abnormal.homePage') }}</e-button
          >
        </template>

        <template v-if="reason === 'aioNotEnableOrder'">
          <img
            src="@/assets/img/noOrder.png"
            alt=""
          />
          <div class="abnormal-information">
            <div class="top">{{ $t('orderManage.order.abnormal.serviceTemporarilyUnavailable') }}</div>
            <div class="tip">{{ $t('orderManage.order.abnormal.enterpriseAccountOnlyTip') }}</div>
          </div>
          <e-button
            type="primary"
            @click="onBackEcloud()"
            >{{ $t('orderManage.order.abnormal.homePage') }}</e-button
          >
        </template>

        <template v-if="reason === noOrderAuthorityReason.approval">
          <img
            src="@/assets/img/noOrder.png"
            alt=""
          />
          <div class="abnormal-information">
            <div class="top">{{ $t('orderManage.order.abnormal.serviceTemporarilyUnavailable') }}</div>
            <div class="tip">{{ $t('orderManage.order.abnormal.approvalUserTip') }}</div>
          </div>
          <e-button
            type="primary"
            @click="onBackEcloud()"
            >{{ $t('orderManage.order.abnormal.homePage') }}</e-button
          >
        </template>

        <template v-if="reason === noOrderAuthorityReason.internet">
          <img
            src="@/assets/img/noOrder.png"
            alt=""
          />
          <div class="abnormal-information">
            <div class="top">{{ $t('orderManage.order.abnormal.serviceTemporarilyUnavailable') }}</div>
            <div class="tip">{{ $t('orderManage.order.abnormal.internetUserTip') }}</div>
          </div>
          <e-button
            type="primary"
            @click="onBackEcloud()"
            >{{ $t('orderManage.order.abnormal.homePage') }}</e-button
          >
        </template>

        <template v-if="reason === noOrderAuthorityReason.userPaused">
          <img
            src="@/assets/img/noOrder.png"
            alt=""
          />
          <div class="abnormal-information">
            <div class="top">{{ $t('orderManage.order.abnormal.serviceTemporarilyUnavailable') }}</div>
            <div class="tip">{{ $t('orderManage.order.abnormal.accountPausedTip') }}</div>
          </div>
          <e-button
            type="primary"
            @click="onBackEcloud()"
            >{{ $t('orderManage.order.abnormal.homePage') }}</e-button
          >
        </template>

        <template v-if="reason === noOrderAuthorityReason.underCarriage">
          <img
            src="@/assets/img/undercarriage.png"
            alt=""
          />
          <div class="abnormal-information">
            <div class="tip">{{ $t('orderManage.order.abnormal.productRemovedTip') }}</div>
          </div>
          <e-button
            type="primary"
            @click="onBackEcloud()"
            >{{ $t('orderManage.order.abnormal.homePage') }}</e-button
          >
        </template>
      </div>
    </div>
  </div>
</template>

<script setup>
import { useAppConfig } from '@/utils/appConfig'
import { noOrderAuthorityReason } from '../common/constant'

const props = defineProps({
  reason: String,
  originPools: Array
})

const config = useAppConfig()

const onBackEcloud = () => {
  window.open(config.ORIGIN, '_self')
}
</script>

<style lang="scss" scoped>
.abnormal {
  height: calc(100vh - 150px);
  overflow: auto;
  background-color: #f6f7f8;
  position: relative;
  margin-top: 20px;

  .main {
    height: 100%;
    margin: 0 20px;
    .detail {
      height: 100%;
      min-height: 450px;
      background-color: #fff;
      padding: 55px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      img {
        width: 390px;
        height: 192px;
      }
      .abnormal-information {
        text-align: center;
        color: #333333;
        .top {
          margin: 10px;
          font-size: 18px;
          font-weight: 400;
          line-height: normal;
        }
        .tip {
          font-size: 12px;
          font-weight: 400;
          margin-bottom: 25px;
        }
      }
    }
  }
}
</style>
