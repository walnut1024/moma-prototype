import useConfigStore from '@/store/modules/config'
import { useAppConfig } from '@/utils/appConfig'
import { resolveMode, DEPLOY_MODE } from '@/utils/mode'
import { MOMA_CONSOLE_MENU } from '@/views/console/components/momaMenuConfig'

// 判断 feature 开关是否开启（config 中 true/1/'1'/'true' 均视为开启）
export const isFeatureEnabled = (config, key) => [true, 1, '1', 'true'].includes(config?.[key])

// 合并 MoMA 菜单与 MaaS 菜单并按 name 去重（兜底：未配置 MOMA_MAAS_CONSOLE_MENU 时使用）
export const mergeMoMaAndMaas = (momaMenus, maasMenus) => {
  const seen = new Set()
  const dedup = (it) => {
    if (!it.name || seen.has(it.name)) return false
    seen.add(it.name)
    return true
  }
  return [...(momaMenus || []).filter(dedup), ...(maasMenus || []).filter(dedup)]
}

// 当前生效的菜单源：本仓库纯 MOMA，直接使用 menu 数组；maas 分支仅作防御（返回空菜单）
export const getConsoleMenuSource = (config = useAppConfig()) => {
  const mode = resolveMode(config)
  if (mode === DEPLOY_MODE.MAAS) return []
  if (mode === DEPLOY_MODE.MOMA_MAAS) return mergeMoMaAndMaas(config.menu ?? MOMA_CONSOLE_MENU, [])
  // 纯 moma：优先从配置读取菜单，配置缺失或为空时回退到内置默认菜单
  return config.menu?.length ? config.menu : MOMA_CONSOLE_MENU
}

// 按 featureKey 过滤菜单；featureDefault 为未配置时的默认行为（true=显示，false=隐藏）。
// featureKey 统一指向 features 组键（smartRoute/openModelExperience 等），顶层回退兼容
// enableWelcome 这类顶层键与线上 ConfigMap 老格式
export const filterMenusByFeature = (list = [], config = useAppConfig()) =>
  list
    .filter((item) => {
      if (!item.featureKey) return true
      const val = config?.features?.[item.featureKey] ?? config?.[item.featureKey]
      if (val === undefined || val === null) return item.featureDefault !== false
      return isFeatureEnabled({ [item.featureKey]: val }, item.featureKey)
    })
    .map((item) => {
      if (!item.subMenus) {
        return item
      }
      return { ...item, subMenus: filterMenusByFeature(item.subMenus, config) }
    })

const findMenuByName = (list = [], name) =>
  list.some((item) => item.name === name || (Array.isArray(item.subMenus) && findMenuByName(item.subMenus, name)))

/**
 * 当前控制台左侧菜单中是否存在指定菜单项（含子菜单，含 feature 开关过滤）
 * @param {string} name 菜单项 name，如 'agentApp'
 * @param {object} config 可选，默认取 config store
 * @returns {boolean}
 */
export const hasConsoleMenu = (name, config = useAppConfig()) =>
  findMenuByName(filterMenusByFeature(getConsoleMenuSource(config) || [], config), name)
