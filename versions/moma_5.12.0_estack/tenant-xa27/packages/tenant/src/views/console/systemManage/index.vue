<template>
  <div class="system-manage-page">
    <div class="page-header">
      <h2>{{ $t('menu.systemSettingsPage') }}</h2>
    </div>

    <div class="settings-card">
      <div class="settings-section">
        <div class="section-label">{{ $t('menu.projectSpace') }}</div>
        <e-select
          v-model="selectedProjectId"
          transfer
          :placeholder="$t('common.selectPlaceholder')"
          @on-change="onProjectChange"
        >
          <e-option
            v-for="project in projectList"
            :key="project.projectId"
            :value="project.projectId"
          >
            {{ project.projectName || project.name || project.projectId }}
          </e-option>
        </e-select>
      </div>

      <div class="settings-section">
        <div class="section-label">{{ $t('menu.resourcePool') }}</div>
        <e-select
          v-model="selectedPoolId"
          transfer
          :placeholder="$t('common.selectPlaceholder')"
          @on-change="onPoolChange"
        >
          <e-option
            v-for="pool in poolList"
            :key="pool.poolId"
            :value="pool.poolId"
          >
            {{ pool.poolName || pool.region || pool.poolId }}
          </e-option>
        </e-select>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { queryECSCProjectList } from '@/api/attachProject'
import { queryECSCPoolList } from '@/api/newOrder'
import {
  normalizeProject,
  normalizePool,
  extractPoolsFromTree,
  getArrayPayload,
  getECSCProjectListParams,
  getECSCPoolListParams
} from '@/utils/momaContext'

const router = useRouter()
const route = useRoute()

const poolList = ref([])
const projectList = ref([])
const selectedPoolId = ref('')
const selectedProjectId = ref('')

const getSavedProjectInfo = () => {
  try {
    return JSON.parse(sessionStorage.getItem('projectInfo') || '{}')
  } catch (e) {
    return {}
  }
}

const loadProjectList = async () => {
  const cached = sessionStorage.getItem('momaProjectList')
  if (cached) {
    try {
      projectList.value = JSON.parse(cached)
      return
    } catch (e) {
      // 缓存解析失败，回退到 API 请求
    }
  }
  const res = await queryECSCProjectList(getECSCProjectListParams()).catch(() => null)
  projectList.value = getArrayPayload(res)
    .map(normalizeProject)
    .filter((project) => project.projectId)
}

const loadPoolList = async (projectId) => {
  if (!projectId) {
    poolList.value = []
    return
  }
  const cached = sessionStorage.getItem('momaPoolList')
  if (cached) {
    try {
      poolList.value = JSON.parse(cached)
      return
    } catch (e) {
      // 缓存解析失败，回退到 API 请求
    }
  }
  const res = await queryECSCPoolList(getECSCPoolListParams(projectId)).catch(() => null)
  const rawPools = extractPoolsFromTree(res) || getArrayPayload(res)
  poolList.value = rawPools.map(normalizePool).filter((pool) => pool.poolId)
}

const reloadPageWithContext = (overrides = {}) => {
  const query = {
    ...route.query,
    ...(overrides.estackProjectId !== undefined ? { estackProjectId: overrides.estackProjectId || undefined } : {}),
    ...(overrides.poolId !== undefined ? { poolId: overrides.poolId || undefined } : {})
  }
  delete query.projectId
  if (overrides.poolId === undefined && Object.prototype.hasOwnProperty.call(overrides, 'poolId')) {
    delete query.poolId
  }
  const { href } = router.resolve({ path: route.path, query })
  window.location.href = href
}

const onPoolChange = (poolId) => {
  reloadPageWithContext({ poolId })
}

const onProjectChange = (projectId) => {
  reloadPageWithContext({ estackProjectId: projectId, poolId: undefined })
}

const restoreContextFromStorage = () => {
  const savedProjectInfo = getSavedProjectInfo()
  selectedProjectId.value = savedProjectInfo.ecscProjectId || savedProjectInfo.projectId || ''
  selectedPoolId.value = sessionStorage.getItem('pool_id') || ''

  loadProjectList().then(() => {
    return loadPoolList(selectedProjectId.value)
  })
}

onMounted(() => {
  restoreContextFromStorage()
})
</script>

<style lang="scss" scoped>
.system-manage-page {
  padding: 24px;
}

.page-header {
  margin-bottom: 24px;

  h2 {
    margin: 0;
    font-size: 20px;
    font-weight: 600;
    color: #1f1f21;
  }
}

.settings-card {
  background: #ffffff;
  border: 1px solid #e7edf5;
  border-radius: 8px;
  padding: 32px;
  max-width: 560px;
}

.settings-section {
  & + & {
    margin-top: 24px;
  }

  .section-label {
    margin-bottom: 8px;
    font-size: 14px;
    color: #35506e;
    font-weight: 500;
  }

  :deep(.haloe-select) {
    width: 100%;
  }
}
</style>
