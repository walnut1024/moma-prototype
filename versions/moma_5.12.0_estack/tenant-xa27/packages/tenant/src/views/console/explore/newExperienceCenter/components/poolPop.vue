<template>
  <e-popconfirm
    width="315"
    placement="bottom-end"
    :visible-arrow="false"
    :trigger="trigger"
    transfer
    :disabled="disabled"
  >
    <template #content>
      <div
        :class="['pop-content', 'scroll-wrapper']"
        ref="popContentRef"
      >
        <e-input
          v-model="keyword"
          :placeholder="$t('explore.newExperienceCenter.searchPoolName')"
          icon="search"
          style="width: 100%; margin-bottom: 16px"
          @on-enter="onSearch"
          @on-click-icon="onSearch"
          @on-change="onSearch"
          @compositionstart="trigger = 'click'"
          @compositionend="trigger = 'hover'"
        />
        <div
          class="pool-item"
          v-for="item in filteredPoolList"
          :key="item.region"
        >
          <div class="region-name">{{ item.region }}</div>
          <div
            class="pools"
            v-for="pool in item.pools"
            :key="pool.poolId"
          >
            <div
              v-if="!pool.modelInstance.disabled"
              :class="pool.modelInstance.selected ? 'pool-name selected' : 'pool-name'"
              @click="onChangePool(pool)"
            >
              {{ pool.poolName }}
            </div>
            <div
              v-else
              :class="'pool-name disabled'"
            >
              <e-tooltip
                :disabled="!pool.modelInstance.disabled"
                :max-width="550"
                placement="top"
              >
                {{ pool.poolName }}
                <template #content>
                  <div
                    v-if="
                      pool.modelInstance.subscribeRequired &&
                      !pool.modelInstance.subscribed &&
                      ['NOT_SUBSCRIBED', 'ACTIVE'].includes(pool.modelInstance.subscriptionState)
                    "
                  >
                    <span
                      >{{ $t('explore.newExperienceCenter.orderToUsePool')
                      }}<span
                        style="color: rgb(117, 165, 255); cursor: pointer"
                        @click="goSubscribe(pool.modelInstance.poolId)"
                        >{{ $t('explore.newExperienceCenter.goOrderPool') }}<e-icon type="skip"></e-icon
                      ></span>
                    </span>
                  </div>
                  <div
                    v-if="
                      pool.modelInstance.subscribeRequired && !pool.modelInstance.subscribed && pool.modelInstance.subscriptionState == 'SUSPENDED'
                    "
                  >
                    <span>{{ $t('explore.newExperienceCenter.poolSpecSuspended') }}</span>
                  </div>
                  <div
                    v-if="
                      pool.modelInstance.subscribeRequired && !pool.modelInstance.subscribed && pool.modelInstance.subscriptionState == 'UNSUBSCRIBED'
                    "
                  >
                    <span
                      >{{ $t('explore.newExperienceCenter.poolSpecUnsubscribed')
                      }}<span
                        style="color: rgb(117, 165, 255); cursor: pointer"
                        @click="goSubscribe(pool.modelInstance.poolId)"
                        >{{ $t('explore.newExperienceCenter.goOrderPool') }}<e-icon type="skip"></e-icon
                      ></span>
                    </span>
                  </div>
                </template>
              </e-tooltip>
            </div>
          </div>
        </div>
      </div>
    </template>
    <div
      :class="disabled ? 'title-resource disabled' : 'title-resource'"
      @click="onClickBtn($event)"
    >
      {{ btnText
      }}<e-icon
        type="chevron-down"
        style="margin-left: 8px; vertical-align: baseline"
      >
      </e-icon>
    </div>
  </e-popconfirm>
</template>

<script setup>
import { pageUrl } from '@moma/shared'
import { useAppConfig } from '@/utils/appConfig'
import { computed, ref, nextTick, onMounted, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { groupBy } from 'lodash-es'
import { useRouter } from 'vue-router'
import { useProxy } from '@/utils/vueApis'
const router = useRouter()
const proxy = useProxy()
const { t } = useI18n()
const props = defineProps({
  supportPool: Array,
  modelList: Array,
  btnText: Object,
  disabled: Boolean
})
const emit = defineEmits(['onChangePool'])
const config = useAppConfig()
const keyword = ref('')
const originPool = ref(config.order?.poolList)
const filterPoolList = ref(config.order?.poolList)
const selectedPoolId = ref('')
const poolList = computed(() => {
  const groupedByRegion = groupBy(
    filterPoolList.value.filter((item) => props.supportPool.includes(item.poolId)),
    'region'
  )
  return Object.keys(groupedByRegion).map((region) => ({
    region,
    pools: groupedByRegion[region]
  }))
})
const popContentRef = ref(null)
const popContentHeight = ref(0)
const trigger = ref('hover')
const onPopperShow = () => {
  keyword.value = ''
  onSearch()
  nextTick(() => {
    popContentHeight.value = popContentRef.value.offsetHeight
  })
}
const getRegionByPoolId = (poolId) => {
  // 从POOL_LIST创建poolId到region的映射表（仅初始化一次）
  if (!getRegionByPoolId.poolRegionMap) {
    getRegionByPoolId.poolRegionMap = config.order?.poolList.reduce((map, pool) => {
      // 以poolId为键，region为值构建映射
      map[pool.poolId] = pool.region
      return map
    }, {})
  }
  return getRegionByPoolId.poolRegionMap[poolId] || t('explore.newExperienceCenter.unknownRegion')
}
const onSearch = () => {}
const uniquePools = computed(() => {
  const poolMap = new Map()

  props.modelList.forEach((model) => {
    if (!poolMap.has(model.poolId)) {
      const region = getRegionByPoolId(model.poolId)

      poolMap.set(model.poolId, {
        poolId: model.poolId,
        poolName: model.poolName,
        region: region,
        zoneName: model.zoneName || '',
        modelInstance: model
      })
    }
  })
  return Array.from(poolMap.values())
})
// 2. 按地区分组（保持原有分组逻辑）
const basePoolList = computed(() => {
  const groupedByRegion = groupBy(uniquePools.value, 'region')
  return Object.keys(groupedByRegion).map((region) => ({
    region,
    pools: groupedByRegion[region]
  }))
})

// 3. 带搜索过滤的资源池列表
const filteredPoolList = computed(() => {
  if (!keyword.value.trim()) {
    return basePoolList.value
  }

  const searchKey = keyword.value.trim().toLowerCase()
  return basePoolList.value
    .map((regionGroup) => {
      const filteredPools = regionGroup.pools.filter((pool) => pool.poolName.toLowerCase().includes(searchKey))
      return { ...regionGroup, pools: filteredPools }
    })
    .filter((regionGroup) => regionGroup.pools.length > 0)
})
const onChangePool = (poolObj) => {
  emit('onChangePool', poolObj.modelInstance)
}
const goSubscribe = (poolId) => {
  window.open(`${pageUrl(config.order?.icpUrls?.order)}?serviceType=presetModelService&poolId=${poolId}`, '_blank')
}
const onClickBtn = (event) => {
  event.stopPropagation()
}
</script>

<style scoped lang="scss">
.pop-content {
  width: 100%;
  max-height: 390px;
  overflow-y: auto;
  .pool-item {
    display: flex;
    width: 100%;
    .region-name {
      margin-right: 8px;
      height: 32px;
      line-height: 32px;
    }
    .pools {
      display: flex;
      flex-wrap: wrap;
      width: calc(100% - 30px);
    }
    .pool-name {
      height: 32px;
      max-width: 200px;
      flex: 1 1 calc(50% - 4px);
      border-radius: 4px !important;
      margin-left: 2px;
      margin-right: 2px;
      margin-bottom: 10px;
      box-sizing: border-box;
      border: 1px solid rgb(205, 211, 227);
      border-radius: 2px;
      background: rgb(246, 247, 251);
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      &:hover {
        color: #1a6aff;
      }
      &:active {
        background: rgb(220, 232, 255);
      }
      &.selected {
        color: #1a6aff;
        background-color: rgb(220, 232, 255);
        border: 1px solid rgb(26, 106, 255);
      }
      &.disabled {
        cursor: not-allowed;
        color: rgb(157, 158, 169);
        background-color: rgb(246, 247, 251);
        border: 1px solid rgb(215, 216, 220);
      }
    }
  }
}
.title-resource {
  display: flex;
  align-items: center;
  justify-content: center;
  padding-left: 8px;
  min-width: 130px;
  height: 36px;
  border-radius: 16px;
  color: rgb(26, 106, 255);
  font-size: 12px;
  &.disabled {
    color: rgb(157, 158, 169);
    border: 1px solid rgb(215, 216, 220);
  }
}
:deep(.haloe-btn-text) {
  padding: 0 !important;
  margin-left: 0 !important;
  vertical-align: baseline;
  height: 20px;
}
</style>
