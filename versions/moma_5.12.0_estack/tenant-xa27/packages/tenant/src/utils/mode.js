import useConfigStore from '@/store/modules/config'
import { useAppConfig } from '@/utils/appConfig'

/**
 * 部署模式常量（config.json 的 mode 字段取值）：
 *  - MAAS      纯 MaaS（无 MoMA）
 *  - MOMA      纯 MoMA
 *  - MOMA_MAAS MoMA + MaaS
 */
export const DEPLOY_MODE = {
  MAAS: 'maas',
  MOMA: 'moma',
  MOMA_MAAS: 'moma_maas'
}

const VALID_MODES = Object.values(DEPLOY_MODE)

/**
 * 解析当前部署模式（直接读 config.json 的 mode 字段），
 * 未配置或值非法时默认 MOMA。
 */
export const resolveMode = (config = useAppConfig()) => {
  const m = config?.platform?.mode
  if (VALID_MODES.includes(m)) return m
  return DEPLOY_MODE.MOMA
}

// 是否iframe嵌入到icp中
export const isInIframe = () => {
  try {
    return window.self !== window.top
  } catch (e) {
    return true
  }
}

// 是否为 MoMA + MaaS 第三模式
export const isMomaMaasMode = (config = useAppConfig()) => resolveMode(config) === DEPLOY_MODE.MOMA_MAAS
//纯moma
export const isMomaMode = (config = useAppConfig()) => resolveMode(config) === DEPLOY_MODE.MOMA
