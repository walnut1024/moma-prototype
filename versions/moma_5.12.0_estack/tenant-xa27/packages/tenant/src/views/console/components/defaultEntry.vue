<template>
  <consoleComp>
    <template #header>
      <span>{{ defaultInfo.title }}</span>
    </template>
    <div class="console-default-container">
      <div class="empty-top-box"></div>
      <div class="console-default-content">
        <img
          src="@/assets/img/welcome.svg"
          width="250"
          height="118"
          alt=""
        />
        <div class="console-default-detail">
          <h1>{{ defaultInfo.title }}</h1>
          <p>{{ defaultInfo.info }}</p>
          <div class="top-action">
            <div style="line-height: 2.7">{{ $t('consoleComponents.defaultEntry.selectProject') }}</div>
            <e-button
              type="text"
              @click="onCreateProjectSpace"
              v-if="!isRamUser"
            >
              {{ $t('consoleComponents.defaultEntry.createProject') }}
            </e-button>
          </div>
          <e-select
            style="width: 398px"
            :transfer="true"
            v-model="projectId"
          >
            <e-option
              v-for="item in projectList"
              :value="item.projectId"
              :key="item.projectId"
              >{{ item.projectName }}
            </e-option>
          </e-select>
          <e-button
            class="bottom-button"
            :disabled="!projectId"
            type="primary"
            @click="onToProjectDetail"
            >{{ $t('consoleComponents.defaultEntry.enterProject') }}</e-button
          >
        </div>
      </div>
      <div class="empty-bottom-box"></div>
    </div>
  </consoleComp>
</template>

<script setup>
import { originUrl } from '@moma/shared'
import { useAppConfig } from '@/utils/appConfig'
import { ref, onMounted, computed, reactive } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { getIcpPlatformStatus, queryAllProject, queryModelIds } from '@/api/modelSquare'
import store from '@/store'
import { isMomaMaasMode } from '@/utils/mode'

const config = useAppConfig()
const router = useRouter()
const route = useRoute()
const { t } = useI18n()

const defaultInfo = computed(() => infoMap.value[route.query.from])
const isRamUser = computed(() => store.userStore.userInfo.isRamUser)

const infoMap = computed(() => ({
  agentApp: {
    title: t('menu.agentApp'),
    info: t('consoleComponents.defaultEntry.agentAppInfo')
  },
  workflow: {
    title: t('menu.workflow'),
    info: t('consoleComponents.defaultEntry.workflowInfo')
  },
  pluginList: {
    title: t('menu.plugin'),
    info: t('consoleComponents.defaultEntry.pluginInfo')
  },
  knowledgeList: {
    title: t('menu.knowledgeBase'),
    info: t('consoleComponents.defaultEntry.knowledgeInfo')
  },
  databaseList: {
    title: t('consoleComponents.defaultEntry.databaseTitle'),
    info: t('consoleComponents.defaultEntry.databaseInfo')
  },
  modelService: {
    title: t('menu.modelService'),
    info: t('consoleComponents.defaultEntry.modelServiceInfo')
  },
  pluginSquareList: {
    title: t('menu.pluginSquare'),
    info: t('consoleComponents.defaultEntry.pluginSquareInfo')
  },
  security: {
    title: t('consoleComponents.defaultEntry.securityTitle'),
    info: t('consoleComponents.defaultEntry.securityInfo')
  },
  promptTemplateList: {
    title: t('promptTemplate.list.title'),
    info: t('promptTemplate.list.subtitle')
  },
  promptGenerate: {
    title: t('promptTemplate.generate.title'),
    info: t('promptTemplate.generate.subtitle')
  }
}))

let projectId = ref('')

let projectList = ref([])

const getProjectList = () => {
  queryAllProject(currentPoolId.value).then((res) => {
    projectList.value = res
  })
}
onMounted(() => {
  // moma_maas 模式下 ensureProjectSpace 已自动选好 default 项目空间并写入 sessionStorage('project_id')，
  // 无需用户手动选择，直接带 projectId 跳回目标页（from），跳过「选择项目空间」页。
  // iframe/纯 maas 模式仍走原手动选择流程（project_id 由父页面注入或用户选择）。
  const ensuredProjectId = sessionStorage.getItem('project_id')
  if (isMomaMaasMode(config) && ensuredProjectId && route.query.from) {
    router.replace({
      name: route.query.from,
      query: {
        projectId: ensuredProjectId,
        poolId: currentPoolId.value
      }
    })
    return
  }
  getProjectList()
})

const currentPoolId = computed(() => route.query.poolId || sessionStorage.getItem('pool_id'))

const onToProjectDetail = () => {
  window.parent.postMessage({ projectId: projectId.value })
  sessionStorage.setItem('project_id', projectId.value)
  router.push({
    name: route.query.from,
    query: {
      projectId: projectId.value,
      poolId: currentPoolId.value
    }
  })
}

const onCreateProjectSpace = () => {
  window.open(`${originUrl('/estack/web/icp/console/projectSpace/create')}?poolId=${currentPoolId.value}`, '_blank')
}
</script>

<style scoped>
.console-default-container {
  height: calc(100vh - 160px);
  min-height: 616px;
  border-radius: 16px;
}
.console-default-content {
  margin: 24px 0;
}
.top-action {
  width: 398px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.bottom-button {
  margin-top: 10px;
  width: 120px;
  align-self: flex-start;
  margin-left: 101px;
}
</style>
