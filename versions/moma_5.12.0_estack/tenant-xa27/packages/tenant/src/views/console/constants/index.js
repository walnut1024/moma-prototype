import TxtIcon from '@/assets/img/txt-icon.svg'
import WordIcon from '@/assets/img/word-icon.svg'
import PdfIcon from '@/assets/img/pdf-icon.svg'
import PptIcon from '@/assets/img/ppt-icon.svg'
import XlsxIcon from '@/assets/img/excel-icon.svg'
import CsvIcon from '@/assets/img/agent/csv.svg'
import MdIcon from '@/assets/img/md-icon-new.svg'
import HtmlIcon from '@/assets/img/html-icon.svg'
import imgIcon from '@/assets/img/img-icon.svg'
import ofdIcon from '@/assets/img/ofd-icon.svg'
import wpsIcon from '@/assets/img/wps-icon.svg'
import ApiCallIcon from '@/assets/img/apiCallIcon.svg'
import WebIcon from '@/assets/img/web.svg'
import StoreIcon from '@/assets/img/listStore.svg'
import A2aIcon from '@/assets/img/a2a.svg'
import McpIcon from '@/assets/img/publishMcp.svg'
import { t } from '@/i18n/translate'

export const publishIconMap = {
  api: ApiCallIcon,
  web: WebIcon,
  store: StoreIcon,
  a2a: A2aIcon,
  mcp: McpIcon,
  share: WebIcon,
  agent_store: StoreIcon
}

export const periodList = [
  { name: 'WEEK', label: t('consoleConstants.period.week') },
  { name: 'MONTH', label: t('consoleConstants.period.month') },
  { name: 'PERMANENT', label: t('consoleConstants.period.permanent') }
]

export const CHAT_AGENT = 'CHAT'

export const agentTypeName = {
  [CHAT_AGENT]: t('consoleConstants.agentType.llm'), // 存量知识助手Agent渲染成LLM编排Agent
  WORKFLOW: t('consoleConstants.agentType.workflow'),
  LLM: t('consoleConstants.agentType.llm')
  // SUPERVISOR: '多智能体协同Agent'
}

const fileExtensions = {
  '.txt': TxtIcon,
  '.json': TxtIcon,
  '.mobi': TxtIcon,
  '.epub': TxtIcon,
  '.doc': WordIcon,
  '.docx': WordIcon,
  '.pdf': PdfIcon,
  '.ppt': PptIcon,
  '.pptx': PptIcon,
  '.xlsx': XlsxIcon,
  '.xls': XlsxIcon,
  '.csv': CsvIcon,
  '.md': MdIcon,
  '.png': imgIcon,
  '.jpg': imgIcon,
  '.jpeg': imgIcon,
  '.bmp': imgIcon,
  '.gif': imgIcon,
  '.html': HtmlIcon,
  '.htm': HtmlIcon,
  '.jsonl': TxtIcon,
  '.et': XlsxIcon,
  '.ofd': ofdIcon,
  '.wps': wpsIcon
}

// 用于获取文件图标路径
export const getFileIcon = (filename) => {
  const ext = filename.substring(filename.lastIndexOf('.')).toLowerCase()
  return fileExtensions[ext] || ''
}

export const getFileSize = (fileSize) => {
  const KB = 1024
  const MB = KB * KB
  return fileSize > MB ? (fileSize / MB).toFixed(2) + 'MB' : (fileSize / KB).toFixed(2) + 'KB'
}

export function formatbytes(bytes) {
  if (bytes === 0) {
    return '0B'
  } else {
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB', 'ZB', 'YB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return (bytes / Math.pow(k, i)).toFixed(2) + sizes[i]
  }
}

export const uploadStatusMap = {
  UPLOAD_FAILED: 'UPLOAD_FAILED', // 上传失败
  UPLOAD_SUCCESS: 'UPLOAD_SUCCESS', // 上传成功
  PROCESSING: 'PROCESSING', // 处理中
  EXTRACT_FAILED: 'EXTRACT_FAILED', // 解析失败
  EXTRACT_BLANK: 'EXTRACT_BLANK', // 解析为空文件
  EXTRACT_SUCCESS: 'EXTRACT_SUCCESS', // 解析成功
  COMPLETED: 'COMPLETED', // 已完成
  FAILED: 'FAILED', // 失败
  WAITING: 'WAITING', // 等待上传
  UPLOADING: 'UPLOADING', // 上传中
  COMMITTED: 'COMMITTED' // 已提交
}

// 至少有一个解析成功且没有正在上传或解析中的文件可以发送消息即每个文件都是最终态
export const canSendMsg = (uploadList) => {
  return uploadList.every(
    (item) =>
      [uploadStatusMap.EXTRACT_FAILED, uploadStatusMap.EXTRACT_BLANK, uploadStatusMap.EXTRACT_SUCCESS].includes(item.extractStatus) ||
      item.uploadStatus === uploadStatusMap.UPLOAD_FAILED
  )
}

// 获取解析成功的文件列表
export const getExtractSuccessFiles = (uploadList) => {
  return uploadList
    .filter((fileInfo) => fileInfo.extractStatus === uploadStatusMap.EXTRACT_SUCCESS)
    .map((item) => {
      return {
        fileName: item.fileInfo.name,
        fileSize: getFileSize(item.fileInfo.size),
        fileId: item.uploadFileId
      }
    })
}

export const databaseCreateType = {
  UPLOAD: 'UPLOAD', // 上传数据表
  DIRECT: 'DIRECT' // 直连数据库
}

export const databaseCreateTypeText = {
  UPLOAD: t('consoleConstants.databaseCreateType.upload'),
  DIRECT: t('consoleConstants.databaseCreateType.direct')
}

export const PUBLIC_CONNECT = 'PUBLIC'
export const MYSQL = 'CLOUD_MYSQL'
export const ACTIVATED = 'OPENED'

export const pluginStatusList = [
  { label: t('consoleConstants.pluginStatus.all'), value: 'ALL' },
  { label: t('consoleConstants.pluginStatus.unopened'), value: 'UNPUBLISHED' },
  { label: t('consoleConstants.pluginStatus.opened'), value: 'PUBLISHED' }
]

export const pluginLabelList = [
  { label: t('consoleConstants.pluginLabel.efficiency'), value: 'EFFICIENCY' },
  { label: t('consoleConstants.pluginLabel.entertainment'), value: 'ENTERTAINMENT' },
  { label: t('consoleConstants.pluginLabel.office'), value: 'OFFICE' },
  { label: t('consoleConstants.pluginLabel.education'), value: 'EDUCATION' },
  { label: t('consoleConstants.pluginLabel.webSearch'), value: 'WEB_SEARCH' },
  { label: t('consoleConstants.pluginLabel.other'), value: 'OTHER' }
]

export const mcpRunStatusMcp = {
  success: {
    color: '#0BB231',
    type: 'check-circle',
    text: t('consoleConstants.mcpRunStatus.success')
  },
  error: {
    color: '#E63A2E',
    type: 'warning',
    text: t('consoleConstants.mcpRunStatus.failed')
  }
}

// 判断是否是json字符串
export const formatJsonString = (input) => {
  try {
    const parsed = JSON.parse(input)
    return JSON.stringify(parsed, null, '\t')
  } catch (error) {
    return JSON.stringify(input, null, '\t')
  }
}

export const MCP_TYPE = 'MCP'

export const MCP_CANCEL_PUBLISH = 'cancelPublish'

export const authTypeMap = {
  NULL: t('consoleConstants.authType.none'),
  API_KEY: 'API KEY',
  BASIC: 'Http Basic Authentication'
}

export const mcpTypeMap = {
  SYSTEM: 'SYSTEM',
  CUSTOM: 'CUSTOM'
}

// 删除父页面路径中的参数
export const removeQueryParams = (paramsToRemove) => {
  const parentUrl = new URL(window.parent.location.href) // 获取父页面的 URL
  paramsToRemove.forEach((param) => {
    parentUrl.searchParams.delete(param) // 删除指定的查询参数
  })
  window.parent.history.replaceState({}, '', parentUrl.href) // 更新父页面的 URL
}

// 格式化数字逗号
export const formatNumberWithCommas = (num) => {
  return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')
}

// ipv4或CIDR网段正则表达式
export const ipv4Regex = /^((25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(25[0-5]|2[0-4]\d|[01]?\d\d?)(\/(\d|[1-2]\d|3[0-2]))?$/
// ipv6或CIDR网段正则表达式
export const ipv6Regex =
  /^([\da-fA-F]{1,4}:){6}((25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(25[0-5]|2[0-4]\d|[01]?\d\d?)(\/([1-9]?\d|(1([0-1]\d|2[0-8]))))?$|^::([\da-fA-F]{1,4}:){0,4}((25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(25[0-5]|2[0-4]\d|[01]?\d\d?)(\/([1-9]?\d|(1([0-1]\d|2[0-8]))))?$|^([\da-fA-F]{1,4}:):([\da-fA-F]{1,4}:){0,3}((25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(25[0-5]|2[0-4]\d|[01]?\d\d?)(\/([1-9]?\d|(1([0-1]\d|2[0-8]))))?$|^([\da-fA-F]{1,4}:){2}:([\da-fA-F]{1,4}:){0,2}((25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(25[0-5]|2[0-4]\d|[01]?\d\d?)(\/([1-9]?\d|(1([0-1]\d|2[0-8]))))?$|^([\da-fA-F]{1,4}:){3}:([\da-fA-F]{1,4}:){0,1}((25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(25[0-5]|2[0-4]\d|[01]?\d\d?)(\/([1-9]?\d|(1([0-1]\d|2[0-8]))))?$|^([\da-fA-F]{1,4}:){4}:((25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(25[0-5]|2[0-4]\d|[01]?\d\d?)(\/([1-9]?\d|(1([0-1]\d|2[0-8]))))?$|^([\da-fA-F]{1,4}:){7}[\da-fA-F]{1,4}(\/([1-9]?\d|(1([0-1]\d|2[0-8]))))?$|^:((:[\da-fA-F]{1,4}){1,6}|:)(\/([1-9]?\d|(1([0-1]\d|2[0-8]))))?$|^[\da-fA-F]{1,4}:((:[\da-fA-F]{1,4}){1,5}|:)(\/([1-9]?\d|(1([0-1]\d|2[0-8]))))?$|^([\da-fA-F]{1,4}:){2}((:[\da-fA-F]{1,4}){1,4}|:)(\/([1-9]?\d|(1([0-1]\d|2[0-8]))))?$|^([\da-fA-F]{1,4}:){3}((:[\da-fA-F]{1,4}){1,3}|:)(\/([1-9]?\d|(1([0-1]\d|2[0-8]))))?$|^([\da-fA-F]{1,4}:){4}((:[\da-fA-F]{1,4}){1,2}|:)(\/([1-9]?\d|(1([0-1]\d|2[0-8]))))?$|^([\da-fA-F]{1,4}:){5}:([\da-fA-F]{1,4})?(\/([1-9]?\d|(1([0-1]\d|2[0-8]))))?$|^([\da-fA-F]{1,4}:){6}:(\/([1-9]?\d|(1([0-1]\d|2[0-8]))))?$/

export const GUIDES = {
  knowledge: [
    {
      title: t('consoleConstants.guide.createKnowledge'),
      desc: t('consoleConstants.guide.createKnowledgeDesc')
    },
    {
      title: t('consoleConstants.guide.uploadDoc'),
      desc: t('consoleConstants.guide.uploadDocDesc')
    },
    {
      title: t('consoleConstants.guide.retrieveQa'),
      desc: t('consoleConstants.guide.retrieveQaDesc')
    },
    {
      title: t('consoleConstants.guide.knowledgeApp'),
      desc: t('consoleConstants.guide.knowledgeAppDesc')
    }
  ],
  modelLink: [
    {
      title: t('consoleConstants.guide.addModelService'),
      desc: t('consoleConstants.guide.addModelServiceDesc')
    },
    {
      title: t('consoleConstants.guide.connectionTest'),
      desc: t('consoleConstants.guide.connectionTestDesc')
    },
    {
      title: t('consoleConstants.guide.useModelService'),
      desc: t('consoleConstants.guide.useModelServiceDesc')
    }
  ],
  smartRoute: [
    {
      title: t('consoleConstants.guide.createSmartRoute'),
      desc: t('consoleConstants.guide.createSmartRouteDesc')
    },
    {
      title: t('consoleConstants.guide.experienceSmartRoute'),
      desc: t('consoleConstants.guide.experienceSmartRouteDesc')
    }
    // {
    //   title: t('consoleConstants.guide.viewEffectiveness'),
    //   desc: t('consoleConstants.guide.viewEffectivenessDesc')
    // }
  ]
}

export const sceneSourceMap = {
  TEXT_TO_TEXT: t('consoleConstants.sceneSource.textToText')
  // TEXT_TO_IMAGE: '文生图'
}

export const extractVariables = (text = '') => {
  const reg = /\{\{\s*([\w\u4e00-\u9fa5]+)\s*\}\}/g
  const set = new Set()
  let m
  while ((m = reg.exec(text)) !== null) {
    set.add(m[1])
  }
  return {
    variables: [...set],
    join: [...set].join(',')
  }
}

export const DataTableType = {
  TEST: 'test',
  PRD: 'prd'
}

export const DataBaseType = {
  DIRECT: 'DIRECT',
  UPLOAD: 'UPLOAD'
}

export const channelMap = {
  api: 'api',
  web: 'share',
  store: 'agent_store',
  a2a: 'a2a'
}

export const channelNameMap = {
  api: t('consoleConstants.channel.api'),
  web: t('consoleConstants.channel.web'),
  share: t('consoleConstants.channel.web'),
  store: t('consoleConstants.channel.agentStore'),
  agent_store: t('consoleConstants.channel.agentStore'),
  a2a: t('consoleConstants.channel.a2a')
}

export const operatorTypeMap = {
  ON: t('consoleConstants.operator.on'),
  APPROVED: t('consoleConstants.operator.approved'),
  CANCEL: t('consoleConstants.operator.cancel'),
  ROLLBACK: t('consoleConstants.operator.rollback'),
  REJECTED: t('consoleConstants.operator.rejected'),
  OFF: t('consoleConstants.operator.off')
}
