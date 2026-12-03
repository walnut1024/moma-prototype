<template>
  <div class="console-default-container">
    <div
      class="console-default-content"
      v-if="!pageLoading"
    >
      <img
        src="@/assets/img/poolNotOnline.png"
        alt=""
      />
      <div class="default-title">{{ $t('consoleComponents.poolDefault.noService') }}</div>
      <div class="default-tips">
        {{ $t('consoleComponents.poolDefault.switchPoolPrefix') }}
        <e-select
          style="width: 165px; margin-left: 10px"
          v-model="poolId"
          :placeholder="$t('consoleComponents.poolDefault.poolPlaceholder')"
          @on-change="onChangePool"
        >
          <e-option
            v-for="item in poolList"
            :value="item.poolId"
            :key="item.poolId"
          >
            {{ item.poolName }}
          </e-option>
        </e-select>
      </div>
    </div>
    <loading-circle :is-show-loading="pageLoading" />
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useProxy } from '@/utils/vueApis'
import { useRouter, useRoute } from 'vue-router'

const router = useRouter()
const proxy = useProxy()
const route = useRoute()
const poolId = ref(route.query.poolId)
const props = defineProps({
  poolList: Array,
  pageLoading: Boolean
})
const onChangePool = (val) => {
  let objectRoute = router.resolve({
    name: proxy.$route.name,
    params: proxy.$route.params,
    query: { ...proxy.$route.query, poolId: val }
  })
  window.open(objectRoute.href, '_self')
}
</script>

<style lang="scss" scoped>
.console-default-container {
  height: calc(100vh - 150px);
  min-height: 616px;
  background: #fff;
  padding-top: 60px;
  position: relative;
  .default-title {
    font-size: 18px;
    color: #333;
    font-weight: 600;
  }
  .default-tips {
    margin-top: 16px;
    margin-bottom: 20px;
    color: #555;
    font-size: 14px;
    display: flex;
    align-items: center;
  }
}
</style>
