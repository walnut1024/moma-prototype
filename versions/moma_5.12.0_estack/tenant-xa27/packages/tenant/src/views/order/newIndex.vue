<template>
  <div class="order-container">
    <!-- <div class="title">
      <div class="type-tab">
        <span>{{ $t('orderManage.order.newIndex.orderTitle') }}</span>
      </div>

      <div class="link-help">
        <span
          class="consoleButtn"
          @click="onToConsole"
          id="icp-exclusive-order-productconsole-span"
        >
          {{ $t('orderManage.order.newIndex.productConsole') }}
        </span>
      </div>
    </div> -->

    <div class="content thin-overflow">
      <abnormal
        v-if="!isPassValid"
        :reason="abnormalReason"
        :origin-pools="originPools"
      />
      <router-view
        v-else-if="regions.length > 0 || route.name === 'studio'"
        :origin-pools="originPools"
        :regions="regions"
      />
    </div>
    <!-- <globalWarn /> -->
  </div>
</template>

<script setup>
import { opLink } from '@/utils/opLink'
import { pageUrl } from '@moma/shared'
import { useAppConfig } from '@/utils/appConfig'
import { abnormal } from '@/views/order/components'
import { ref, onBeforeMount } from 'vue'
import { noOrderAuthorityReason } from './common/constant'
import { useRoute } from '@/utils/vueApis'
import { queryPoolList } from '@/api/newOrder'
import store from '@/store'
import globalWarn from './components/globalWarn.vue'

const route = useRoute()

const config = useAppConfig()
const { userInfo } = store.userStore

const currentPoolId = route.query.poolId || route.params.poolId
console.log('route.params.poolId', route.params.poolId)
const originPools = ref([])
const regions = ref([])
const isPassValid = ref(true)
const abnormalReason = ref('')

onBeforeMount(() => {
  route.name !== 'studio' ? checkAuthoritys() : null
})

const checkAuthoritys = () => {
  // 1：正常; 7、2：暂停（主用户暂停为7，子用户暂停为2）; 3：非法; 4：非法及暂停; 5：锁定; 6：已删除、注销
  const userStatusMap = { normal: '1' }
  // 用户身份

  if (!userInfo.isMaaSStudioWhiteUser) {
    // 非白名单用户不允许订购
    isPassValid.value = false
    abnormalReason.value = noOrderAuthorityReason.noOrder
    return
  }

  if (userInfo.isMaaSStudioBlackUser) {
    // 黑名单用户不允许订购
    isPassValid.value = false
    abnormalReason.value = noOrderAuthorityReason.blackListUser
    return
  }

  if (userInfo.userStatus !== userStatusMap.normal) {
    isPassValid.value = false
    abnormalReason.value = noOrderAuthorityReason.userStatusUnNormal
    return
  }

  // ram用户无权限订购
  if (userInfo.isRamUser) {
    isPassValid.value = false
    abnormalReason.value = noOrderAuthorityReason.noOrder
    return
  }

  store.loadingStore.startLoading()
  // 不同省份显示不同资源池
  queryPoolList()
    .then((res) => {
      const poolList = Array.isArray(res) ? res : res?.data || []
      originPools.value = poolList
      if (originPools.value) {
        if (originPools.value.length === 0) {
          isPassValid.value = false
          abnormalReason.value = noOrderAuthorityReason.underCarriage
          return
        } else {
          let combinRegions = []
          originPools.value.forEach((originPool) => {
            let zoneId = originPool.poolArea || 'ALL'
            let filterRegion = combinRegions.filter((region) => {
              return region.zoneId === zoneId
            })
            if (filterRegion.length > 0) {
              filterRegion[0].pools.push(originPool)
            } else {
              combinRegions.push({
                zoneId: zoneId,
                pools: [originPool]
              })
            }
          })
          // debugger
          regions.value = combinRegions
          console.log('combinRegions', combinRegions)
        }
      }

      isPassValid.value = true
    })
    .finally(() => {
      store.loadingStore.finishLoading()
    })
}

const onToIntroduce = () => {
  window.open(`${opLink('introduce')}`, '_blank')
}
const onToHelp = () => {
  window.open(`${opLink('orderHelp')}`, '_blank')
}
const onToConsole = () => {
  window.open(`${pageUrl(config.order?.icpUrls?.dataview)}?poolId=${currentPoolId}`, '_blank')
}
</script>

<style lang="scss" scoped>
.order-container {
  background-color: #f6f7f8;
  position: relative;

  .title {
    height: 60px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 0 20px;
    font-size: 16px;
    font-weight: 400;
    font-family: MicrosoftYaHei, 微软雅黑;
    background-color: #fff;
    box-shadow: 0px 4px 4px 0px rgba(155, 168, 200, 0.5) !important;
    position: relative;
    z-index: 9;
    .type-tab {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 40px;
      height: 100%;
      :deep(.haloe-tabs-bar) {
        height: 60px;
        margin-bottom: 0px;
        display: flex;
        align-items: flex-end;
        .haloe-tabs-nav {
          height: 60px;
          display: flex;
          .haloe-tabs-tab {
            display: flex;
            align-items: center;
            text-align: center;
          }
          .haloe-tabs-tab-active {
            font-weight: 600;
          }
        }
      }
    }
  }

  .link-help {
    font-size: 12px;
    .consoleButtn {
      color: #999;
      cursor: pointer;
      &:hover {
        color: #1a6aff;
      }
    }
    .splitLine {
      margin: 0 10px;
      color: #d8d8d8;
    }
  }
  .content {
    width: 100%;
    height: calc(100vh - 110px);
    overflow-y: auto;
  }
  .thin-overflow {
    &::-webkit-scrollbar {
      width: 6px;
      height: 6px;
    }

    &::-webkit-scrollbar-track {
      border-radius: 6px;
    }

    &::-webkit-scrollbar-thumb {
      border-radius: 2px;
      background-color: #999;
    }
  }
}
</style>
