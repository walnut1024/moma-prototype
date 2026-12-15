<template>
  <div class="console-home">
    <div>
      <userAbnormal v-if="isUserAbnormal && !isLiteEnv" />

      <div
        v-else
        class="console-content-container"
      >
        <div v-if="showTenantSidebar(route.name, workspaceState.identity)" class="console-left">
          <leftMenu v-if="showLeftMenu"></leftMenu>
        </div>

        <div
          class="console-right"
          v-if="isEisEnv || isLiteEnv"
        >
          <router-view :key="projectDataKey" />
        </div>
        <div
          class="console-right"
          v-else
        >
          <div
            class="right-container"
            v-if="showInternetDefault"
          >
            <InternetDefault />
          </div>
          <router-view v-else :key="projectDataKey" />
        </div>
      </div>
    </div>
    <MenuManualBtn v-if="isCustomAgreement && route.name !== 'welcome'" />
  </div>
</template>

<script setup>
import { useAppConfig } from '@/utils/appConfig'
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import userAbnormal from '@/views/console/components/userAbnormal.vue'
import leftMenu from '@/views/console/components/leftMenu.vue'
import MenuManualBtn from '@/views/console/components/MenuManualBtn.vue'
import { useProxy } from '@/utils/vueApis'
import { internetPage, noLeftMenu, isConfigEnabled } from '@/utils/common'
import { isInIframe } from '@/utils/mode'
import InternetDefault from '@/views/console/components/internetDefault.vue'
import useUserStore from '@/store/modules/user'
import useConfigStore from '@/store/modules/config'
import { workspaceState } from '@workspace/workspaceNavigation'
import { showTenantSidebar } from '@prototype/tenant-xa27-navigation.mjs'

const useUser = useUserStore()
const config = useConfigStore()
const proxy = useProxy()
const router = useRouter()
const route = useRoute()

// These views fetch on mount. A new workspace must load its own rows and model actions.
const projectDataViews = ['smartRouteList', 'orderManageList']
const projectDataKey = computed(() => route.query.scope === 'project' && projectDataViews.includes(route.name)
  ? route.query.workspaceId
  : undefined)

const showLeftMenu = computed(() => useAppConfig().platform?.showLeft && !noLeftMenu.includes(route.name) && !isInIframe())
const isLiteEnv = computed(() => useAppConfig().platform?.liteEnv)
// 有自有产品协议的项目才展示用户手册下载（默认隐藏，协议点击跳帮助中心）
const isCustomAgreement = computed(() => isConfigEnabled(useAppConfig(), 'customAgreement'))

const showInternetDefault = computed(() => {
  // Demo 环境不区分客户类型权限，直接放行
  return false
})

const isEisEnv = computed(() => useAppConfig().platform?.eisEnv) // eis环境

const isUserAbnormal = computed(() => {
  // Demo 环境跳过用户状态检查
  return false
})
</script>

<style lang="scss">
@use '~@/styles/console.scss';
</style>
