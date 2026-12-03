<template>
  <e-popconfirm
    width="315"
    placement="bottom-end"
    :visible-arrow="false"
    trigger="hover"
    transfer
    @on-popper-show="onPopperShow"
  >
    <template #content>
      <div
        :class="['pop-content', 'scroll-wrapper']"
        ref="popContentRef"
      >
        <e-input
          v-model="keyword"
          :placeholder="$t('explore.modelSquare.searchPoolPlaceholder')"
          icon="search"
          style="width: 100%; margin-bottom: 16px"
          @on-enter="onSearch"
          @on-click="onSearch"
          @on-change="onSearch"
        >
        </e-input>
        <div
          class="pool-item"
          v-for="item in poolList"
          :key="item.region"
        >
          <div class="region-name">{{ item.region }}</div>
          <div class="pools">
            <div
              class="pool-name"
              v-for="poolObj in item.pools"
              :key="poolObj.poolId"
              @click="onChangePool(poolObj)"
            >
              {{ poolObj.poolName }}
            </div>
          </div>
        </div>
      </div>
    </template>
    <e-button
      v-if="showPoolTextBtn"
      type="text"
      class="pool-text-btn"
      @click="onClickBtn($event)"
    >
      {{ poolList?.[0].pools?.[0].poolName || btnText }}
      <e-icon
        type="chevron-down"
        style="margin-left: 8px; vertical-align: baseline"
      >
      </e-icon
    ></e-button>
    <e-button
      v-else
      :no-border="noBorder"
      :type="type"
      style="margin-left: 8px"
      @click="onClickBtn($event)"
      >{{ btnText
      }}<e-icon
        type="chevron-down"
        style="margin-left: 8px; vertical-align: baseline"
      >
      </e-icon
    ></e-button>
  </e-popconfirm>
</template>

<script setup>
import { useAppConfig } from '@/utils/appConfig'
import { computed, ref, nextTick } from 'vue'
import { groupBy } from 'lodash-es'
import { useRouter } from 'vue-router'
import { useProxy } from '@/utils/vueApis'
import CheckEllipsis from '@/views/console/components/CheckEllipsis.vue'

const router = useRouter()
const proxy = useProxy()
const props = defineProps({
  btnText: String,
  supportPool: Array,
  type: String,
  noBorder: {
    type: Boolean,
    default: false
  },
  showPoolTextBtn: {
    type: Boolean,
    default: false
  }
})
const emit = defineEmits(['onChangePool'])
const config = useAppConfig()
const keyword = ref('')
const originPool = ref(config.order?.poolList)
const filterPoolList = ref(config.order?.poolList)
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

const onPopperShow = () => {
  keyword.value = ''
  onSearch()
  nextTick(() => {
    popContentHeight.value = popContentRef.value.offsetHeight
  })
}

const onSearch = () => {
  filterPoolList.value = originPool.value.filter((item) => item.poolName.includes(keyword.value))
  nextTick(() => {
    if (keyword.value) popContentRef.value.style.height = popContentHeight.value + 'px'
  })
}
const onChangePool = (poolObj) => {
  emit('onChangePool', poolObj)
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
    }
  }
}
:deep(.haloe-btn-text) {
  padding: 0 !important;
  margin-left: 0 !important;
  vertical-align: baseline;
  height: 20px;
}
.pool-text-btn {
  height: 24px !important;
  background: #ffffff;
  border-radius: 20px !important;
  padding: 2px 8px !important;
  font-weight: 500;
  color: #008dff;
}
</style>
