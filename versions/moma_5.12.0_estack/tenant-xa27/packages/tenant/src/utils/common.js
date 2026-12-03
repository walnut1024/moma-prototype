import { ref } from 'vue'
import defaultImg from '@/assets/img/agentDefault.png'
import { opLink } from '@/utils/opLink'
import currencyImg from '@/assets/img/currency.svg'
import industryImg from '@/assets/img/industry.svg'
import internetImg from '@/assets/img/internet.svg'
import governmentImg from '@/assets/img/government.svg'
import trafficImg from '@/assets/img/traffic.svg'
import educationImg from '@/assets/img/education.svg'
import financeImg from '@/assets/img/finance.svg'
import healthImg from '@/assets/img/health.svg'
import tourismImg from '@/assets/img/tourism.svg'
import startImg from '@/assets/img/workflow/start.svg'
import knowledgeBaseImg from '@/assets/img/workflow/knowledgeBase.svg'
import codeImg from '@/assets/img/workflow/code.svg'
import modelImg from '@/assets/img/workflow/modelImg.svg'
import agentImg from '@/assets/img/workflow/agentIcon.svg'
import documentIcon from '@/assets/img/workflow/documentIcon.svg'
import databaseSqlImg from '@/assets/img/workflow/dbSql.svg'
import databaseQueryImg from '@/assets/img/workflow/dbQuery.svg'
import selectorImg from '@/assets/img/workflow/selector.svg'
import messageImg from '@/assets/img/workflow/message.svg'
import pluginImg from '@/assets/img/workflow/plugin.svg'
import mcpImg from '@/assets/img/workflow/mcpImg.svg'
import endImg from '@/assets/img/workflow/end.svg'
import classifierImg from '@/assets/img/workflow/classifier.svg'
import iterationImg from '@/assets/img/workflow/iteration.svg'
import iterationStartImg from '@/assets/img/workflow/iterationStart.svg'
import loopImg from '@/assets/img/workflow/loop.svg'
import loopEndImg from '@/assets/img/workflow/loopEnd.svg'
import loopStartImg from '@/assets/img/workflow/iterationStart.svg'
import templateTransformImg from '@/assets/img/workflow/templateTransform.svg'
import variableAssignerImg from '@/assets/img/workflow/variableAssigner.svg'
import parameterExtractorImg from '@/assets/img/workflow/parameterExtractor.svg'
import variableAggregatorImg from '@/assets/img/workflow/variableAggregator.svg'
import memeryImg from '@/assets/img/workflow/memery.svg'
import { agentIconList, randomIconList } from '@/views/console/workspace/agentApp/constants/constants'
import { t } from '@/i18n/translate'
import { getCurrentLocale } from '@/i18n'
import { getDomainTypeLabel as getSharedDomainTypeLabel } from '@moma/shared'
import useConfigStore from '@/store/modules/config'
import { useAppConfig } from '@/utils/appConfig'
import { isInIframe } from '@/utils/mode'

import { pageUrl } from '@moma/shared'
// 供应商中文名 API 映射（providerName → displayName），模块级共享；ensure 加载后各处同步读取
const providerDisplayNameMap = ref({})
let providerDisplayNamePromise = null

/**
 * 拉取供应商名称映射（providerName → displayName），结果模块级缓存、并发调用单飞复用；
 * 失败时清空在途 Promise，下一次调用可重试
 * @returns {Promise<void>}
 */
export function ensureProviderDisplayNameMap() {
  if (!providerDisplayNamePromise) {
    // 动态引入避免与 @/api/smartRoute 的静态循环依赖（smartRoute 依赖本模块的 BASE_MODEL_URL）
    providerDisplayNamePromise = import('@/api/smartRoute')
      .then(({ queryProviderList }) => queryProviderList())
      .then((res) => {
        const list = res?.data || res?.result || []
        const map = {}
        list.forEach((item) => {
          const name = item.providerName || ''
          const displayName = item.displayName || ''
          if (name) map[name] = displayName
        })
        providerDisplayNameMap.value = map
      })
      .catch((e) => {
        console.error('Failed to fetch provider list:', e)
        providerDisplayNamePromise = null
      })
  }
  return providerDisplayNamePromise
}

/**
 * 获取供应商展示名称：config.modelSquare?.providerNameOverride 覆盖优先（品牌化定制，
 * 如江苏政务云可配置为 { "CMSS": "江苏移动", "ZHENZE": "江苏移动" }）；
 * 未配置覆盖时展示接口返回的 displayName，接口也没有时回退英文标识
 * @param {string} providerName - 供应商英文标识
 * @param {string} [displayName] - 接口返回的展示名称；省略时回退 ensureProviderDisplayNameMap 拉取的映射
 * @returns {string}
 */
export function getProviderDisplayName(providerName, displayName) {
  const config = useAppConfig()
  const providerNameOverride = config?.modelSquare?.providerNameOverride || {}
  if (providerName && providerNameOverride[providerName]) {
    return providerNameOverride[providerName]
  }
  if (displayName === undefined) {
    displayName = providerDisplayNameMap.value[providerName] || ''
  }
  return displayName || providerName || ''
}

/**
 * 供应商展示名（订购/订购列表共用）：空值展示 '-'，其余走 getProviderDisplayName
 *（config 覆盖优先，其次 API 映射，最后原始英文标识）
 * @param {string} providerName - 供应商英文标识
 * @returns {string}
 */
export function getVendorDisplayName(providerName) {
  if (!providerName) return '-'
  return getProviderDisplayName(providerName)
}

/**
 * config 多语言文案取值：支持 locale-map 对象（{ "zh-CN": …, "zh-HK": …, "en-US": … }，按当前语言取值，
 * 缺失回退 zh-CN）与旧字符串格式（始终原样返回）；两者皆空时回退 fallback。
 * 统一约定：config 中面向用户的文案不再用 _EN 后缀双键，一律本格式（参照 momaDeclaration；纯 UI 文案一律走 i18n，仅项目差异文案留 config）
 * @param {string|object} value - config 键值（locale-map 对象或字符串）
 * @param {string} [fallback] - 兜底文案
 * @returns {string}
 */
export function getLocalizedConfigValue(value, fallback = '') {
  if (!value) return fallback
  if (typeof value === 'string') return value
  const locale = getCurrentLocale()
  return value[locale] || value['zh-CN'] || fallback
}

/**
 * 服务使用声明文案：优先读顶层 momaDeclaration（getLocalizedConfigValue 的特例）
 * 其次读 branding.declaration（单字符串），未配置时回退传入的 i18n 默认文案
 * @param {string} fallback - i18n 默认文案
 * @returns {string}
 */
export function getMomaDeclarationText(fallback = '') {
  const config = useAppConfig()
  return getLocalizedConfigValue(config?.momaDeclaration, config?.branding?.declaration || fallback)
}

const AGREEMENT_FILES = {
  ecloud: { 'zh-CN': 'product-sales-agreement.docx', 'zh-HK': 'product-sales-agreement.docx', 'en-US': 'product-sales-agreement-EN.docx' },
  moma: { 'zh-CN': 'service-declaration.docx', 'zh-HK': 'service-declaration.docx', 'en-US': 'service-declaration-EN.docx' }
}

export function getAgreementSrc(type) {
  const locale = getCurrentLocale()
  const fileMap = AGREEMENT_FILES[type]
  if (!fileMap) return ''
  const file = fileMap[locale] || fileMap['zh-CN']
  return `${import.meta.env.BASE_URL}agreements/${file}`
}

// 领域类型文案统一委托 @moma/shared modelDomain 注册表（原 DOMAIN_TYPE_I18N_MAP 已删除）；
// 注册表未登记值回退接口动态描述（fallbackMap，后端 domain-types）或原值
export function getDomainTypeLabel(domainType, fallbackMap) {
  const label = getSharedDomainTypeLabel(t, domainType, '')
  if (label) return label
  return fallbackMap?.get(domainType) || domainType
}

/**
 * 去除模型名中的供应商标识（"供应商/模型名" 前缀 / "模型名-供应商" 后缀）
 * 如 "ZHENZE/DeepSeek-R1" → "DeepSeek-R1"，"DeepSeek-R1-ZHENZE" → "DeepSeek-R1"；
 * 名称本身不带供应商标识时原样返回
 * @param {string} inferenceName - 接口返回的推理名
 * @param {string} [provider] - 接口返回的供应商英文标识，用于精确匹配
 * @returns {string} 去除供应商后的纯模型名
 */
export function cleanModelDisplayName(inferenceName, provider) {
  if (!inferenceName) return inferenceName
  if (provider) {
    if (inferenceName.startsWith(provider + '/')) {
      return inferenceName.slice(provider.length + 1)
    }
    if (inferenceName.endsWith('-' + provider)) {
      return inferenceName.slice(0, -(provider.length + 1))
    }
  }
  const slashIdx = inferenceName.indexOf('/')
  if (slashIdx >= 0) return inferenceName.slice(slashIdx + 1)
  return inferenceName
}

/**
 * 模型观测筛选下拉的模型展示名：统一为「模型供应商/模型名称」形态
 * 与 cleanModelDisplayName（去供应商）配对使用：名称自带 "供应商/" 前缀时原样保留
 * （前缀即供应商标识，保留原始写法）；无前缀但行数据带供应商编码时补 "供应商/" 前缀
 * （视觉/语音域后端返回的模型名已去除前缀，需据此还原）；两者都无时原样返回
 * @param {string} inferenceName - 接口返回的模型名（可能带 "供应商/" 前缀或已被后端去除）
 * @param {string} [provider] - 行数据携带的供应商编码
 * @returns {string} "供应商/模型名" 形式的展示名
 */
export function composeVendorModelLabel(inferenceName, provider) {
  if (!inferenceName) return inferenceName
  if (inferenceName.includes('/')) return inferenceName
  const bare = cleanModelDisplayName(inferenceName, provider)
  if (provider) return `${provider}/${bare}`
  return bare
}

/**
 * 模型观测下拉按跳转参数（chaGroupName）匹配选项：
 * 依次尝试完整「供应商/模型名」（label，新跳转参数）、去除供应商后的纯模型名（displayName，
 * 兼容旧跳转参数）、以及参数自带 "供应商/" 前缀但供应商编码与行数据不一致时剥离前缀再匹配
 * @param {Array<{label?: string, displayName?: string}>} list - 模型下拉选项列表
 * @param {string} name - URL 携带的模型名（「供应商/模型名」或纯模型名）
 * @returns {object|null} 命中的选项；未命中返回 null
 */
export function matchModelOptionByParam(list, name) {
  if (!name || !Array.isArray(list) || list.length === 0) return null
  return (
    list.find((item) => item.label === name) ||
    list.find((item) => item.displayName === name) ||
    list.find((item) => item.displayName === cleanModelDisplayName(name)) ||
    null
  )
}

/**
 * 协议点击统一处理：ENABLE_CUSTOM_AGREEMENT 开启时弹窗查看（openAgreement 由组件实现），
 * 默认跳转帮助中心（OP_LINKS 配置：ecloud→ecloudPro，moma→massServ）
 * @param {string} type - 协议类型：'ecloud' | 'moma'
 * @param {(type: string) => void} openAgreement - 组件内的协议弹窗打开函数
 */
export function onAgreementClick(type, openAgreement) {
  const config = useAppConfig()
  if (isConfigEnabled(config, 'customAgreement')) {
    openAgreement(type)
    return
  }
  const linkKey = { ecloud: 'ecloudPro', moma: 'massServ' }[type]
  window.open(`${opLink(linkKey)}`, '_blank')
}

/**
 * 前往 API Key 管理页（组件模板绑定 onGoApiKey 时复用）：
 * MoMA 家族（moma / moma_maas）跳平台内 apiKeyManage 路由（新标签），
 * 其他模式跳订购门户的 API Key 管理页
 * @param {object} router - 组件内 useRouter() 实例
 * @param {object} route - 组件内 useRoute() 实例
 */
export function goApiKeyManagePage(router, route) {
  const config = useAppConfig()
  if (!isInIframe()) {
    const objectRoute = router.resolve({
      name: 'apiKeyManage',
      query: { poolId: route.query.poolId }
    })
    window.open(objectRoute.href, '_blank')
  } else {
    window.open(`${pageUrl(config.order?.icpUrls?.apikeyManage)}?poolId=${route.query.poolId}&from=maas`, '_blank')
  }
}

// AES密钥
export const cryptKey = 'AIOPSIMAGESERVER'

export const appStatusMap = {
  CREATING: {
    iconColor: '#337dff',
    text: t('status.creating'),
    icon: 'run'
  },
  NORMAL: {
    iconColor: '#337dff',
    text: t('status.running'),
    icon: 'run'
  },
  DELETING: {
    iconColor: '#337dff',
    text: t('status.deleting'),
    icon: 'run'
  }
}

export const evaluateStatusMap = {
  SUCCESS: {
    iconColor: '#10C038',
    text: t('status.evaluateSuccess'),
    icon: 'check-circle-filled'
  },
  PROCESSING: {
    iconColor: '#337dff',
    text: t('status.evaluating'),
    icon: 'run'
  },
  FAIL: {
    iconColor: '#F04134',
    text: t('status.evaluateFailed'),
    icon: 'close-circle-filled'
  },
  CHECK: {
    iconColor: '#337dff',
    text: t('status.checking'),
    icon: 'run'
  },
  CHECK_FAIL: {
    iconColor: '#F04134',
    text: t('status.checkFailed'),
    icon: 'close-circle-filled'
  }
}

export const deployStatusMap = {
  PREPARING: {
    iconColor: '#75849B',
    text: t('status.preparing'),
    icon: 'cmss-icon icon-progressing'
  },
  PROCESSING: {
    iconColor: '#337dff',
    text: t('status.processing'),
    icon: 'cmss-icon icon-progressing'
  },
  DEPLOYING: {
    iconColor: '#337dff',
    text: t('status.deploying'),
    icon: 'run'
  },
  RUNNING: {
    iconColor: '#10C038',
    text: t('status.running'),
    icon: 'check-circle-filled'
  },
  FAILED: {
    iconColor: '#F04134',
    text: t('status.deployFailed'),
    icon: 'close-circle-filled'
  },
  EXPIRE: {
    iconColor: '#FE983D',
    text: t('status.expiredOffline'),
    icon: 'warning-filled'
  },
  FROZEN: {
    iconColor: '#75849B',
    text: t('status.frozenOffline'),
    icon: 'freeze'
  },
  OFFLINE: {
    iconColor: '#FE983D',
    text: t('status.offline'),
    icon: 'warning-filled'
  }
}

export const trainStatusMap = {
  SUCCESS: {
    iconColor: '#10C038',
    text: t('status.trainSuccess'),
    icon: 'check-circle-filled'
  },
  TRAINING: {
    iconColor: '#337dff',
    text: t('status.training'),
    icon: 'run'
  },
  FAIL: {
    iconColor: '#F04134',
    text: t('status.trainFailed'),
    icon: 'close-circle-filled'
  },
  CHECK: {
    iconColor: '#337dff',
    text: t('status.checking'),
    icon: 'run'
  },
  CHECK_FAIL: {
    iconColor: '#F04134',
    text: t('status.checkFailed'),
    icon: 'close-circle-filled'
  }
}

export const resourceConfigStatusMap = {
  USING: {
    color: 'success',
    text: t('status.available')
  },
  SELL_OUT: {
    color: 'warning',
    text: t('status.soldOut')
  },
  NONE_ORDER: {
    color: 'default',
    text: t('status.notOrdered')
  },
  FROZEN: {
    text: t('status.paused'),
    color: 'default'
  },
  EXPIRED: {
    text: t('status.expired'),
    color: 'default'
  },
  OFFLINE: {
    text: t('status.offShelf'),
    color: 'default'
  }
}

export const resourceStatusMap = {
  PENDING: {
    text: t('status.opening'),
    color: 'primary'
  },
  FROZEN: {
    text: t('status.pause'),
    color: 'default'
  },
  FAILED: {
    text: t('status.openFailed'),
    color: 'error'
  },
  // 按量
  NOT_ORDERED: {
    text: t('status.notOpened'),
    color: 'default'
  },
  BILL_USING: {
    text: t('status.opened'),
    color: 'success'
  },
  // 资源包
  EFFECTIVE: {
    text: t('status.effective'),
    color: 'success'
  },
  INVALID: {
    text: t('status.invalid'),
    color: 'error'
  },
  EXPIRED: {
    text: t('status.expired'),
    color: 'default'
  },
  CANCELING: {
    text: t('status.canceling'),
    color: 'default'
  },
  CANCEL: {
    text: t('status.canceled'),
    color: 'default'
  },
  NONE: {
    text: t('status.usedUp'),
    color: 'default'
  }
}

export const pluginStatusMap = {
  UNPUBLISHED: {
    status: 'UNPUBLISHED',
    text: t('status.unpublished'),
    color: 'default'
  },
  PUBLISHED: {
    status: 'PUBLISHED',
    text: t('status.published'),
    color: 'success'
  }
}

export const apiStatusMap = {
  FAILURE: {
    text: t('status.debugFailed'),
    color: 'error'
  },
  SUCCESS: {
    text: t('status.debugSuccess'),
    color: 'success'
  },
  null: {
    text: t('status.notDebugged'),
    color: 'default'
  }
}

export const recordStatusMap = {
  ON: {
    text: t('status.onShelf'),
    color: 'success'
  },
  APPROVING: {
    text: t('status.approving'),
    color: 'primary'
  },
  APPROVED: {
    text: t('status.approved'),
    color: 'success'
  },
  CANCEL: {
    text: t('status.approvalCanceled'),
    color: 'warning'
  },
  ROLLBACK: {
    text: t('status.approvalRolledBack'),
    color: 'default'
  },
  REJECTED: {
    text: t('status.approvalRejected'),
    color: 'error'
  },
  OFF: {
    text: t('status.notOnShelf'),
    color: 'warning'
  },
  ON_FAILED: {
    text: t('status.onShelfFailed'),
    color: 'error'
  },
  OFF_FAILED: {
    text: t('status.offShelfFailed'),
    color: 'error'
  }
}

export const headerMap = {
  overview: t('nav.overview'),
  applicationCenter: t('nav.applicationCenter'),
  modelSquare: t('nav.modelSquare'),
  pluginSquare: t('nav.pluginSquare'),
  experienceCenter: t('nav.experienceCenter'),
  resourceDetails: t('nav.resourceDetails'),
  usageDetails: t('nav.usageDetails'),
  modelData: t('nav.modelData'),
  modelTrain: t('nav.modelTrain'),
  modelDeploy: t('nav.modelDeploy'),
  modelEvaluate: t('nav.modelEvaluate')
}

export const applicationStatusMap = {
  APPROVED: {
    text: t('status.applyApproved'),
    icon: 'check-circle-filled',
    iconColor: '#10C038'
  },
  REJECTED: {
    text: t('status.applyRejected'),
    icon: 'close-circle-filled',
    iconColor: '#F04134'
  },
  NEW: {
    text: t('status.applying')
  },
  null: {
    text: t('status.notApplied')
  }
}

export const indexingStatusMap = {
  WAITING: {
    text: t('status.initializing'),
    color: 'default'
  },
  PARSING: {
    text: t('status.parsing'),
    color: 'default'
  },
  CLEANING: {
    text: t('status.cleaning'),
    color: 'default'
  },
  SPLITTING: {
    text: t('status.splitting'),
    color: 'default'
  },
  INDEXING: {
    text: t('status.indexing'),
    color: 'default'
  },
  QUEUING: {
    text: t('status.queuing'),
    color: 'default'
  },
  ERROR: {
    text: t('status.failed'),
    color: 'error'
  },
  COMPLETED: {
    text: t('status.success'),
    color: 'success'
  },
  DELETING: {
    text: t('status.deleting'),
    color: 'default'
  },
  EMPTY: {
    text: t('status.invalid'),
    color: 'default'
  },
  COLUMNNAMEILLEGAL: {
    text: t('status.columnNameIllegal'),
    color: 'error'
  },
  DELETED: {
    text: t('common.delete'),
    color: 'default'
  },
  EXCEEDED: {
    text: t('status.exceeded'),
    color: 'error'
  },
  FILENAMENOTMATCH: {
    text: t('status.fileNameNotMatch'),
    color: 'error'
  }
}

export const databaseFailedStatus = ['EXCEEDED', 'COLUMNNAMEILLEGAL', 'ERROR']

export const agentEvalStatusMap = {
  QUEUING: {
    text: t('status.queuing'),
    color: 'default'
  },
  RUNNING: {
    text: t('status.agentEvaluating'),
    color: 'default'
  },
  TERMINATE: {
    text: t('status.terminated'),
    color: 'warning'
  },
  FAILURE: {
    text: t('status.failed'),
    color: 'error'
  },
  SUCCESS: {
    text: t('status.success'),
    color: 'success'
  }
}

// 全局资源池页面
export const globalPoolPage = [
  'modelAppList',
  'modelAppCreate',
  'agentAppList',
  'agentAppCreate',
  'pluginList',
  'apiList',
  'apiCreate',
  'knowledgeList',
  'knowledgeCreate',
  'documentCreate',
  'documentList',
  'paragraphList',
  'modelServiceList',
  'workflowList',
  'workflowGraph',
  'agentStoreList',
  'agentStoreExperience',
  'experienceCenter'
]

export const noShowDefaultPage = [
  'modelSquareList',
  'modelSquareDetails',
  'experienceCenter',
  'resourceDetails',
  'usageDetails',
  'resourceList',
  'usageChart'
]

// 互联网用户可访问的页面
export const internetPage = [
  'modelSquare',
  'modelSquareList',
  'modelSquareDetails',
  'experienceCenter',
  'statisticsList',
  'statisticsChats',
  'statisticsVoiceCharts',
  'speechModel',
  'visualModel',
  'orderManage',
  'orderManageList',
  'resourceDetails',
  'quotaManage',
  'quotaList',
  'quotaCreate',
  'voiceCallDetails',
  'tokenPlanApiKey'
]

// 无左侧导航栏页面
export const noLeftMenu = ['workflowGraph', 'agentStoreExperience', 'generalAgentTaskDetails', 'universalAgent']
export const nodeTypeList = [
  { name: t('workflow.node.start'), type: 'start', img: startImg },
  { name: t('workflow.node.knowledgeRetrieval'), type: 'knowledge-retrieval', img: knowledgeBaseImg },
  // { name: '长期记忆', type: 'longterm-memory', img: memeryImg },
  { name: t('workflow.node.code'), type: 'code', img: codeImg },
  { name: t('workflow.node.llm'), type: 'llm', img: modelImg },
  { name: 'Agent', type: 'agent', img: agentImg },
  { name: t('workflow.node.selector'), type: 'if-else', img: selectorImg },
  { name: t('workflow.node.message'), type: 'answer', img: messageImg },
  { name: t('workflow.node.plugin'), type: 'api', img: pluginImg },
  // { name: t('workflow.node.mcp'), type: 'mcp', img: mcpImg },
  // { name: 'SQL自定义', type: 'database-sql', img: databaseSqlImg },
  // { name: '查询数据', type: 'database-query', img: databaseQueryImg },
  { name: t('workflow.node.documentParser'), type: 'document-parser', img: documentIcon },
  { name: t('workflow.node.questionClassifier'), type: 'question-classifier', img: classifierImg },
  { name: t('workflow.node.iteration'), type: 'iteration', img: iterationImg },
  { name: t('workflow.node.loop'), type: 'loop', img: loopImg },
  { name: t('workflow.node.loopEnd'), type: 'loop-end', img: loopEndImg },
  { name: t('workflow.node.templateTransform'), type: 'template-transform', img: templateTransformImg },
  { name: t('workflow.node.parameterExtractor'), type: 'parameter-extractor', img: parameterExtractorImg },
  { name: t('workflow.node.variableAssigner'), type: 'variable-assigner', img: variableAssignerImg },
  { name: t('workflow.node.variableAggregator'), type: 'variable-aggregator', img: variableAggregatorImg },
  { name: '', type: 'iteration-start', img: iterationStartImg },
  { name: '', type: 'loop-start', img: loopStartImg }
  // { name: '结束', type: 'end', img: endImg }
]

export const nodeTypeMapList = [
  {
    label: '',
    list: [
      { name: t('workflow.node.llm'), type: 'llm', img: modelImg },
      { name: 'Agent', type: 'agent', img: agentImg }
    ]
  },
  {
    label: t('workflow.group.output'),
    list: [{ name: t('workflow.node.message'), type: 'answer', img: messageImg }]
  },
  {
    label: t('workflow.group.tool'),
    list: [
      // { name: t('workflow.node.mcp'), type: 'mcp', img: mcpImg },
      { name: t('workflow.node.plugin'), type: 'api', img: pluginImg },
      { name: t('workflow.node.templateTransform'), type: 'template-transform', img: templateTransformImg },
      { name: t('workflow.node.parameterExtractor'), type: 'parameter-extractor', img: parameterExtractorImg },
      { name: t('workflow.node.documentParser'), type: 'document-parser', img: documentIcon }
    ]
  },
  {
    label: t('workflow.group.logic'),
    list: [
      { name: t('workflow.node.selector'), type: 'if-else', img: selectorImg },
      { name: t('workflow.node.code'), type: 'code', img: codeImg },
      { name: t('workflow.node.loop'), type: 'loop', img: loopImg },
      { name: t('workflow.node.iteration'), type: 'iteration', img: iterationImg },
      { name: t('workflow.node.loopEnd'), type: 'loop-end', img: loopEndImg },
      { name: t('workflow.node.variableAggregator'), type: 'variable-aggregator', img: variableAggregatorImg },
      { name: t('workflow.node.variableAssigner'), type: 'variable-assigner', img: variableAssignerImg },
      { name: t('workflow.node.questionClassifier'), type: 'question-classifier', img: classifierImg }
    ]
  }
  // {
  //   label: t('workflow.group.data'),
  //   list: [
  //     // { name: 'SQL自定义', type: 'database-sql', img: databaseSqlImg },
  //     // { name: '查询数据', type: 'database-query', img: databaseQueryImg },
  //     { name: t('workflow.node.knowledgeRetrieval'), type: 'knowledge-retrieval', img: knowledgeBaseImg }
  //     // { name: '长期记忆', type: 'longterm-memory', img: memeryImg }
  //   ]
  // }
]

export const NodeType = {
  Start: 'start',
  LLM: 'llm',
  API: 'api',
  IfElse: 'if-else',
  Iteration: 'iteration',
  IterationStart: 'iteration-start',
  QuestionClassifier: 'question-classifier',
  KnowledgeRetrieval: 'knowledge-retrieval',
  TemplateTransform: 'template-transform',
  Assigner: 'variable-assigner',
  ParameterExtractor: 'parameter-extractor',
  Message: 'answer',
  Code: 'code',
  VariableAggregator: 'variable-aggregator'
}

export const ParameterTypeList = [
  { label: 'String', value: 'string' },
  { label: 'Number', value: 'number' },
  { label: 'Object', value: 'object' },
  { label: 'Array[String]', value: 'array[string]' },
  { label: 'Array[Number]', value: 'array[number]' },
  { label: 'Array[Object]', value: 'array[object]' }
]

export const eisNodeTypeList = [
  { name: t('workflow.node.knowledgeRetrieval'), type: 'knowledge-retrieval', img: knowledgeBaseImg },
  { name: t('workflow.node.llm'), type: 'llm', img: modelImg },
  { name: t('workflow.node.selector'), type: 'if-else', img: selectorImg },
  { name: t('workflow.node.message'), type: 'answer', img: messageImg },
  { name: t('workflow.node.plugin'), type: 'api', img: pluginImg }
]

const OperatorMap = {
  Contains: 'contains',
  NotContains: 'not contains',
  StartWith: 'start with',
  EndWith: 'end with',
  Is: 'is',
  IsNot: 'is not',
  Empty: 'empty',
  NotEmpty: 'not empty',
  RegexMatch: 'regex match'
}

export const StringConditionMap = [
  { condition: OperatorMap.Contains, name: t('condition.contains') },
  { condition: OperatorMap.NotContains, name: t('condition.notContains') },
  { condition: OperatorMap.StartWith, name: t('condition.startWith') },
  { condition: OperatorMap.EndWith, name: t('condition.endWith') },
  { condition: OperatorMap.Is, name: t('condition.is') },
  { condition: OperatorMap.IsNot, name: t('condition.isNot') },
  { condition: OperatorMap.Empty, name: t('condition.empty') },
  { condition: OperatorMap.NotEmpty, name: t('condition.notEmpty') }
]

export const NumberConditionMap = [
  { condition: '=', name: '=' },
  { condition: '≠', name: '≠' },
  { condition: '>', name: '>' },
  { condition: '<', name: '<' },
  { condition: '≥', name: '≥' },
  { condition: '≤', name: '≤' },
  { condition: 'null', name: t('condition.empty') },
  { condition: 'not null', name: t('condition.notEmpty') }
]

export const ObjectConditionMap = [
  { condition: 'null', name: t('condition.empty') },
  { condition: 'not null', name: t('condition.notEmpty') }
]

export const TypeComparisonMapList = {
  number: NumberConditionMap,
  string: StringConditionMap,
  object: ObjectConditionMap,
  array: StringConditionMap
}

export const parameterTypeMap = {
  STRING: 'string',
  INTEGER: 'number',
  NUMBER: 'number'
}

export const iconList = [
  { name: 'default', label: t('agentIcon.default'), status: 'inactive', img: defaultImg },
  { name: 'currency', label: t('agentIcon.currency'), status: 'inactive', img: currencyImg },
  { name: 'government', label: t('agentIcon.government'), status: 'inactive', img: governmentImg },
  { name: 'finance', label: t('agentIcon.finance'), status: 'inactive', img: financeImg },
  { name: 'education', label: t('agentIcon.education'), status: 'inactive', img: educationImg },
  { name: 'tourism', label: t('agentIcon.tourism'), status: 'inactive', img: tourismImg },
  { name: 'traffic', label: t('agentIcon.traffic'), status: 'inactive', img: trafficImg },
  { name: 'industry', label: t('agentIcon.industry'), status: 'inactive', img: industryImg },
  { name: 'internet', label: t('agentIcon.internet'), status: 'inactive', img: internetImg },
  { name: 'health', label: t('agentIcon.health'), status: 'inactive', img: healthImg }
]
  .concat([...agentIconList])
  .concat([...randomIconList])

export const listAgentType = [
  { name: 'UNIVERSAL', label: t('agentType.universal') },
  { name: 'GOVERNMENT', label: t('agentType.government') },
  { name: 'FINANCE', label: t('agentType.finance') },
  { name: 'EDUCATION', label: t('agentType.education') },
  { name: 'CULTURE', label: t('agentType.culture') },
  { name: 'TRANSPORTATION', label: t('agentType.transportation') },
  { name: 'INDUSTRY', label: t('agentType.industry') },
  { name: 'INTERNET', label: t('agentType.internet') },
  { name: 'MEDICAL', label: t('agentType.medical') }
]

export const workflowStatusMap = {
  DRAFT: {
    text: t('status.unpublished'),
    color: 'default'
  },
  PUBLISHED: {
    text: t('status.published'),
    color: 'success'
  }
}

export const systemVariables = [
  {
    id: 'sys',
    value: 'sys',
    label: t('variable.system'),
    children: [
      {
        id: 'query',
        value: 'query',
        label: 'query',
        type: 'string',
        children: []
      },
      {
        id: 'conversation_id',
        value: 'conversation_id',
        label: 'conversation_id',
        type: 'string',
        children: []
      },
      {
        id: 'user_key',
        value: 'user_key',
        label: 'user_key',
        type: 'string',
        children: []
      }
    ]
  }
]

export const iteratorVariables = [
  {
    id: '',
    value: '',
    label: t('workflow.node.iteration'),
    children: [
      {
        id: 'item',
        value: 'item',
        label: 'item',
        type: 'string',
        children: []
      },
      {
        id: 'index',
        value: 'index',
        label: 'index',
        type: 'number',
        children: []
      }
    ]
  }
]

export const variableType = [
  {
    value: 'constant',
    label: t('variable.constant')
  },
  {
    value: 'variable',
    label: t('variable.variable')
  }
]

export const modelTagColorMap = {
  recommend: '#4c80ff',
  type: '#a06df9',
  params: '#616f8c',
  'model-series': '#f4840a',
  price: '#ed5612'
}

export const retrieveTypeMap = {
  HYBRID: t('retrieve.hybrid'),
  HYBRID_RERANKING_MODEL: t('retrieve.hybrid'),
  HYBRID_WEIGHTED_SCORE: t('retrieve.hybrid'),
  FULL_TEXT: t('retrieve.fullText'),
  SEMANTIC: t('retrieve.semantic')
}

export const agentClassificationList = [
  { label: t('agentClassification.efficiency'), value: 'EFFICIENCY' },
  { label: t('agentClassification.entertainment'), value: 'ENTERTAINMENT' },
  { label: t('agentClassification.office'), value: 'OFFICE' },
  { label: t('agentClassification.programming'), value: 'PROGRAMMING' },
  { label: t('agentClassification.learning'), value: 'LEARNING' },
  { label: t('agentClassification.creation'), value: 'CREATION' },
  { label: t('agentType.government'), value: 'GOVERNMENT' },
  { label: t('common.other'), value: 'OTHER' }
]

export const agentAllTypeList = [
  { label: t('agentType.education'), value: 'EDUCATION' },
  { label: t('agentType.government'), value: 'GOVERNMENT' },
  { label: t('agentType.medical'), value: 'MEDICAL' },
  { label: t('agentType.culture'), value: 'CULTURE' },
  { label: t('agentType.internet'), value: 'INTERNET' },
  { label: t('agentType.industry'), value: 'INDUSTRY' },
  { label: t('agentType.finance'), value: 'FINANCE' },
  { label: t('agentType.transportation'), value: 'TRANSPORTATION' },
  { label: t('agentType.universal'), value: 'UNIVERSAL' },
  { label: t('agentClassification.efficiency'), value: 'EFFICIENCY' },
  { label: t('agentClassification.entertainment'), value: 'ENTERTAINMENT' },
  { label: t('agentClassification.office'), value: 'OFFICE' },
  { label: t('agentClassification.programming'), value: 'PROGRAMMING' },
  { label: t('agentClassification.learning'), value: 'LEARNING' },
  { label: t('agentClassification.creation'), value: 'CREATION' },
  { label: t('common.other'), value: 'OTHER' }
]
export const mcpClassificationList = [
  { label: t('agentClassification.efficiency'), value: 'EFFICIENCY' },
  { label: t('agentClassification.entertainment'), value: 'ENTERTAINMENT' },
  { label: t('agentClassification.office'), value: 'OFFICE' },
  { label: t('agentClassification.scienceEducation'), value: 'EDUCATION' },
  { label: t('agentClassification.webSearch'), value: 'WEB_SEARCH' },
  { label: t('common.other'), value: 'OTHER' }
]

export const expireTypeMap = {
  WEEK: t('expire.week'),
  MONTH: t('expire.month'),
  PERMANENT: t('expire.permanent')
}

export const resourceConfig = {
  0: t('resourceConfig.developer'),
  1: t('resourceConfig.user')
}

export const PLATEFORMS = ['aiia', 'aiia-gov', 'aiia-int']

// 判断运行时配置（config.json）里的布尔开关是否开启：
// 键统一从 features 组读取（顶层回退兼容线上 ConfigMap 老格式直挂顶层的写法），
// 兼容 true/1/'1'/'true'，未配置（undefined）时返回 defaultValue
export function isConfigEnabled(config, key, defaultValue = false) {
  const value = config?.features?.[key] ?? config?.[key]
  if (value === undefined) {
    return defaultValue
  }
  return [true, 1, '1', 'true'].includes(value)
}

const BASE_URL = '/maas'
const BASE_MODEL_URL = '/maas/model'
const BASE_EXP_URL = '/maas/exp'
const BASE_APP_URL = '/maas/app'
const BASE_ORDER_URL = '/maas/console'
const BASE_EVAL_URL = '/maas/eval'
const BASE_DEPLOY_URL = '/maas/deploy'
const BASE_TRAIN_URL = '/maas/tune'
const BASE_DATA_URL = '/maas/data'
const BASE_WORKS_URL = '/maas/works'
const BASE_WORKS_WS_URL = '/maas/ws/works'
const BASE_SAFETY_URL = '/maas/safety'
const BASE_A2A_URL = '/maas/a2a'
const JIUTIAN_ORDER_URL = '/icp-order'
const BASE_AUTO_AGENT_URL = '/maas/auto-agent'
// API Key 管理 v2（apikey-manager 契约）：key 增删查与配额管理共用基底
const APIKEY_BASE = '/maas/model/apikey-manager/apikey'

export {
  BASE_URL,
  BASE_MODEL_URL,
  BASE_EXP_URL,
  BASE_APP_URL,
  BASE_ORDER_URL,
  BASE_EVAL_URL,
  BASE_DEPLOY_URL,
  BASE_TRAIN_URL,
  BASE_DATA_URL,
  BASE_WORKS_URL,
  JIUTIAN_ORDER_URL,
  BASE_SAFETY_URL,
  BASE_A2A_URL,
  BASE_WORKS_WS_URL,
  BASE_AUTO_AGENT_URL,
  APIKEY_BASE
}

export const CUSTOMER_TYPE = {
  ENTERPRISE: '政企集团客户'
}

export function formatMillion(num) {
  const val = num / 1000000
  return (Math.round(val * 10000) / 10000).toFixed(4)
}

export function formatThousand(num) {
  const val = num / 1000
  return (Math.round(val * 1000) / 1000).toFixed(3)
}
