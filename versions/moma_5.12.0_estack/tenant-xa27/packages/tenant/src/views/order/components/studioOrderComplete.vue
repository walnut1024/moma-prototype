<template>
  <div>
    <div class="complete">
      <template v-if="orderId">
        <div class="detail">
          <div
            v-if="userInfo.approval === '0'"
            class="order-status-complete"
          >
            <e-icon
              type="check-circle-filled"
              color="rgb(11, 178, 49)"
              size="52"
              style="margin-bottom: 10px"
            ></e-icon>
            <div class="order-status">
              <span>{{ $t('orderManage.order.studioOrderComplete.orderSuccess') }}</span>
            </div>
          </div>
          <div
            v-if="userInfo.approval === '1'"
            class="order-status-complete"
          >
            <e-icon
              type="time"
              color="rgb(51, 125, 255)"
              size="52"
              style="margin-bottom: 10px"
            ></e-icon>
            <div class="order-status">
              <span>{{ $t('orderManage.order.studioOrderComplete.orderUnderReview') }}</span>
            </div>
          </div>
          <div class="order-information">
            <span>{{ $t('orderManage.order.studioOrderComplete.pleaseWait') }}</span>
          </div>
          <div class="b-view">
            <e-button
              class="button-style"
              @click="toOrderList"
            >
              {{ $t('orderManage.order.studioOrderComplete.viewOrder') }}
            </e-button>
            <e-button
              class="button-style"
              @click="toModelSquare"
            >
              {{ $t('orderManage.order.studioOrderComplete.modelSquare') }}
            </e-button>
            <e-button
              class="button-style"
              type="primary"
              @click="toApiKeyManage"
            >
              {{ $t('orderManage.order.studioOrderComplete.apiKeyManage') }}
            </e-button>
          </div>
        </div>
      </template>
      <template v-else>
        <!-- 失败原因 -->
        <div class="detail">
          <e-icon
            type="close-circle-filled"
            color="rgb(240, 65, 52)"
            size="52"
            style="margin-bottom: 10px"
          ></e-icon>
          <div class="order-status">
            <span>{{ $t('orderManage.order.studioOrderComplete.orderFailed') }}</span>
          </div>
          <div class="order-information">
            <span>{{ $t('orderManage.order.studioOrderComplete.orderFailedRetry') }}</span>
          </div>
          <div class="b-view">
            <e-button
              v-if="route.params.action"
              class="button-style"
              @click="toOrderList"
            >
              {{ $t('orderManage.order.studioOrderComplete.viewOrder') }}
            </e-button>
            <e-button
              v-else
              class="button-style"
              @click="backToChoose"
            >
              {{ $t('orderManage.order.studioOrderComplete.reorder') }}
            </e-button>
            <e-button
              class="button-style"
              type="primary"
              @click="toModelSquare"
            >
              {{ $t('orderManage.order.studioOrderComplete.managementConsole') }}
            </e-button>
          </div>
        </div>
      </template>
    </div>
  </div>
</template>
<script setup>
import { opLink } from '@/utils/opLink'
import { pageUrl } from '@moma/shared'
import { useAppConfig } from '@/utils/appConfig'
import { ref, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { onStudioConfirmOrder } from '@/api/newOrder'
import { goApiKeyManagePage } from '@/utils/common'
import { useRoute, useProxy, useRouter } from '@/utils/vueApis'
import store from '@/store'
const router = useRouter()
const route = useRoute()
const { t } = useI18n()
const config = useAppConfig()
const proxy = useProxy()
const orderId = route.query.orderId || '' //有orderId则订购成功
const userInfo = ref(store.userStore.userInfo)
onMounted(() => {
  if (orderId) {
    onStudioConfirmOrder(orderId)
      .then((res) => {
        if (!res.result) {
          proxy.$Message.info(t('orderManage.order.studioOrderComplete.pleaseWait'))
        }
      })
      .catch((error) => {
        proxy.$Message.info('订购流程需1分钟左右，请耐心等待')
      })
      .finally(() => {
        localStorage.removeItem('plateform')
      })
  }
})
const toOrderList = () => {
  window.open(`${opLink('orderList')}`, '_blank')
}
const toModelSquare = () => {
  // 控制台为产品内路由：未配置 MAAS_CONSOLE 时按底座页面基底解析（duoyun=/ecsc/web/moma/，estack=/estack/web/moma/）
  const url = config.MAAS_CONSOLE || pageUrl('/console/explore/modelSquare/modelSquareList')
  window.open(url, '_self')
}
const toApiKeyManage = () => {
  goApiKeyManagePage(router, route)
}
const backToChoose = () => {
  router.push({ name: 'serviceOrder' })
}
</script>

<style lang="scss" scoped>
.order-status-complete {
  dislay: block;
  text-align: center;
}
.complete {
  height: calc(100vh - 150px);
  background-color: #fff;
  margin: 20px;

  .detail {
    height: 80%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;

    .order-status {
      font-size: 24px;
      color: #333;
      margin-bottom: 20px;
    }

    .order-information {
      color: #555555;
      font-size: 14px;
      font-weight: 400;
      margin-bottom: 20px;
      .high-light {
        color: #f04134;
      }
    }

    .button-style {
      &:not(:last-child) {
        margin-right: 10px;
      }
    }
  }
}
</style>
