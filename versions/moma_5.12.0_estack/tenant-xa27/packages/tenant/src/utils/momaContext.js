import { queryECSCProjectList, createProject } from '@/api/attachProject'
import { queryECSCPoolList } from '@/api/newOrder'
import { queryAllProject } from '@/api/modelSquare'
import useConfigStore from '@/store/modules/config'
import { useAppConfig } from '@/utils/appConfig'

// ECSC 项目列表查询参数；productList 取自 config.json 的 platform.ecscProductList（与 admin ECSC_PRODUCT_LIST 同语义，统一 MoMA），便于按部署调整
export const getECSCProjectListParams = () => ({
  pageNum: 1,
  pageSize: 10000,
  productList: useAppConfig()?.platform?.ecscProductList || ['MoMA']
})

// ECSC 资源池列表查询参数；resourceType 与项目列表同源（platform.ecscProductList[0]，后端兼容保留不透传底座）
export const getECSCPoolListParams = (projectId) => ({
  projectId,
  resourceType: useAppConfig()?.platform?.ecscProductList?.[0] || 'MoMA'
})

const toStringValue = (value) => (Array.isArray(value) ? value[0] : value || '')

export const getArrayPayload = (res) => {
  if (Array.isArray(res)) {
    return res
  }
  const payload =
    res?.body?.list ||
    res?.body?.pools ||
    res?.body?.data ||
    res?.data?.list ||
    res?.data?.pools ||
    res?.result?.list ||
    res?.result ||
    res?.list ||
    res?.pools ||
    res?.body ||
    res?.data
  return Array.isArray(payload) ? payload : []
}

export const normalizeProject = (project = {}) => {
  const projectId = project.projectId || project.id || project.ecscProjectId || ''
  return {
    ...project,
    projectId,
    projectName: project.projectName || project.name || projectId,
    ecscProjectId: project.ecscProjectId || project.id || projectId,
    isDefault: project.isDefault ?? project.defaulted
  }
}

export const normalizePool = (pool = {}) => {
  const poolId = pool.poolId || pool.id || pool.resourcePoolId || pool.servicePoolId || pool.value || ''
  return {
    ...pool,
    poolId,
    poolName: pool.poolName || pool.name || pool.region || pool.label || poolId
  }
}

export const extractPoolsFromTree = (res) => {
  const poolTree = res?.body?.poolTree || res?.data?.poolTree || res?.poolTree
  if (Array.isArray(poolTree)) {
    return poolTree.flatMap((center) => center.pools || [])
  }
  return null
}

const getProjectById = (list, projectId) => list.find((p) => p.projectId === projectId)

const getDefaultProject = (list, preferredProjectId) => {
  return getProjectById(list, preferredProjectId) || list.find((p) => p.isDefault) || list[0]
}

const getPoolById = (list, poolId) => list.find((p) => p.poolId === poolId)

// 读取 moma 上下文保存的项目/资源池（initMomaContext 写入 sessionStorage），供 URL 参数缺失时回退
export const getSavedProjectId = () => getSavedProjectInfo()?.projectId || ''
export const getSavedPoolId = () => sessionStorage.getItem('pool_id') || ''

const getSavedProjectInfo = () => {
  try {
    return JSON.parse(sessionStorage.getItem('projectInfo') || '{}')
  } catch (e) {
    return {}
  }
}

/**
 * MOMA 模式下的上下文初始化（纯数据获取 + sessionStorage 写入）
 * 在 init.js 中 app.mount 之前调用，保证后续 API 请求的 header 已就绪
 *
 * @returns {Promise<{projectId: string, poolId: string, projectList: Array, poolList: Array}>}
 */
export async function initMomaContext() {
  // 从 URL 参数或 sessionStorage 读取初始值
  const urlParams = new URLSearchParams(window.location.search)
  const params = Object.fromEntries(urlParams)

  const savedProjectInfo = getSavedProjectInfo()
  const initialProjectId = toStringValue(params.estackProjectId) || savedProjectInfo.ecscProjectId || savedProjectInfo.projectId || ''
  const initialPoolId = toStringValue(params.poolId) || sessionStorage.getItem('pool_id') || ''

  // 1. 获取项目列表
  const res = await queryECSCProjectList(getECSCProjectListParams()).catch(() => null)
  const projectList = getArrayPayload(res)
    .map(normalizeProject)
    .filter((project) => project.projectId)

  // 2. 选中项目
  const project = getDefaultProject(projectList, initialProjectId)
  const selectedProjectId = project?.projectId || ''

  // 3. 获取资源池列表
  let poolList = []
  let selectedPoolId = ''
  if (selectedProjectId) {
    const poolRes = await queryECSCPoolList(getECSCPoolListParams(selectedProjectId)).catch(() => null)
    const rawPools = extractPoolsFromTree(poolRes) || getArrayPayload(poolRes)
    poolList = rawPools.map(normalizePool).filter((pool) => pool.poolId)
    const pool = getPoolById(poolList, initialPoolId) || poolList[0]
    selectedPoolId = pool?.poolId || ''
  }

  // 4. 写入 sessionStorage
  // MOMA 模式下项目空间使用 estack_project_id，不设置 project_id
  sessionStorage.removeItem('project_id')
  if (project) {
    sessionStorage.setItem(
      'projectInfo',
      JSON.stringify({
        ...project,
        projectId: selectedProjectId,
        ecscProjectId: project.ecscProjectId || selectedProjectId
      })
    )
  } else {
    sessionStorage.removeItem('projectInfo')
  }

  if (selectedPoolId) {
    sessionStorage.setItem('pool_id', selectedPoolId)
  } else {
    sessionStorage.removeItem('pool_id')
  }

  // 缓存列表数据，避免 leftMenu 重复请求
  sessionStorage.setItem('momaProjectList', JSON.stringify(projectList))
  sessionStorage.setItem('momaPoolList', JSON.stringify(poolList))

  return {
    projectId: selectedProjectId,
    poolId: selectedPoolId,
    projectList,
    poolList
  }
}

/**
 * 查询当前资源池下已有的 MaaS 项目空间（取 isDefault 或首个）
 * @param {string} poolId 资源池 ID
 * @returns {Promise<string>} projectId，无则空串
 */
const queryExistingProjectId = async (poolId) => {
  try {
    const res = await queryAllProject(poolId)
    const list = getArrayPayload(res)
    const def = list.find((p) => p.isDefault ?? p.defaulted) || list[0]
    return def?.projectId || def?.id || ''
  } catch (e) {
    return ''
  }
}

/**
 * moma_maas 模式下确保 MaaS 项目空间（project_id）就绪。
 *
 * 原 maas 以 iframe 嵌在 icp-web 下，项目空间由 aiops public web 创建并经 URL
 * projectId 注入。moma_maas 为独立顶层页，无父页面注入 project_id，故需在此
 * 自动补齐：切换 estack 项目/资源池后查询当前资源池是否已有项目空间，没有则
 * 创建一个名为 default 的默认项目空间，并把 projectId 写入 sessionStorage
 * （request.js 据此注入 project_id header），使后续 agent/knowledge 等 MaaS
 * 接口能拿到后端所需的 project_id。
 *
 * 查询/创建失败不阻塞应用挂载——后续接口拿不到 project_id 由后端报错暴露。
 *
 * @param {string} poolId 资源池 ID（来自 initMomaContext 的返回值）
 * @returns {Promise<string>} 写入的 projectId，失败为空串
 */
export async function ensureProjectSpace(poolId) {
  if (!poolId) return ''
  let projectId = await queryExistingProjectId(poolId)
  if (!projectId) {
    // 无项目空间 → 创建默认（与 attachProject/index.vue#onCreateDefaultProject 一致）
    try {
      await createProject(poolId, {
        projectName: 'default',
        members: [],
        storageQuota: null,
        projectDesc: ''
      })
      // 创建接口不一定回带 projectId，重新查询取回新建项
      projectId = await queryExistingProjectId(poolId)
    } catch (e) {
      projectId = ''
    }
  }
  if (projectId) {
    sessionStorage.setItem('project_id', projectId)
  }
  return projectId
}
