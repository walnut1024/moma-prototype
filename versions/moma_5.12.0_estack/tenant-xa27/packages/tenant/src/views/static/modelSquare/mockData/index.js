import { modelList } from './data.js'
import { orderBy, toLower } from 'lodash-es'

/**
 * Mock API - modelSquare
 * 模拟 src/api/modelSquare.js 中的接口返回，所有方法用 Promise.resolve 返回 mock 数据
 */

// ========== 模型系列 ==========

/**
 * 列出模型系列
 * GET /model-square/model-families
 */
export function queryModelFamilies(poolId) {
  return Promise.resolve([
    {
      label: 'Qwen',
      occurrences: 33,
      description: null
    },
    {
      label: 'DeepSeek',
      occurrences: 14,
      description: null
    },
    {
      label: 'Kimi',
      occurrences: 4,
      description: null
    },
    {
      label: 'Bge',
      occurrences: 3,
      description: null
    },
    {
      label: 'GLM',
      occurrences: 3,
      description: null
    },
    {
      label: 'MiniMax',
      occurrences: 3,
      description: null
    },
    {
      label: 'HappyHorse',
      occurrences: 1,
      description: null
    }
  ])
}

// ========== 模型参数量 ==========

/**
 * 列出模型参数量
 * GET /model-square/model-params
 */
export function queryModelParams(poolId) {
  return Promise.resolve([
    {
      label: '官方未公开',
      occurrences: 8,
      description: null
    },
    {
      label: '32B',
      occurrences: 6,
      description: null
    },
    {
      label: '671B',
      occurrences: 5,
      description: null
    },
    {
      label: '14B',
      occurrences: 3,
      description: null
    },
    {
      label: '72B',
      occurrences: 3,
      description: null
    },
    {
      label: '7B',
      occurrences: 3,
      description: null
    },
    {
      label: '397B',
      occurrences: 2,
      description: null
    },
    {
      label: '4B',
      occurrences: 2,
      description: null
    },
    {
      label: '230B',
      occurrences: 2,
      description: null
    },
    {
      label: '568M',
      occurrences: 2,
      description: null
    },
    {
      label: '35B',
      occurrences: 2,
      description: null
    },
    {
      label: '27B',
      occurrences: 2,
      description: null
    },
    {
      label: '284B',
      occurrences: 2,
      description: null
    },
    {
      label: '约744B',
      occurrences: 1,
      description: null
    },
    {
      label: '约1T',
      occurrences: 1,
      description: null
    },
    {
      label: '2.4T',
      occurrences: 1,
      description: null
    },
    {
      label: '1.6T',
      occurrences: 1,
      description: null
    },
    {
      label: '1B',
      occurrences: 1,
      description: null
    },
    {
      label: '8B',
      occurrences: 1,
      description: null
    },
    {
      label: '30B',
      occurrences: 1,
      description: null
    },
    {
      label: '16B',
      occurrences: 1,
      description: null
    },
    {
      label: '70B',
      occurrences: 1,
      description: null
    },
    {
      label: '1T',
      occurrences: 1,
      description: null
    },
    {
      label: '0.6B/4B/8B',
      occurrences: 1,
      description: null
    },
    {
      label: '2.8万亿',
      occurrences: 1,
      description: null
    },
    {
      label: '110m',
      occurrences: 1,
      description: null
    },
    {
      label: '未公开',
      occurrences: 1,
      description: null
    },
    {
      label: '9B',
      occurrences: 1,
      description: null
    },
    {
      label: '闭源',
      occurrences: 1,
      description: null
    },
    {
      label: '756B',
      occurrences: 1,
      description: null
    },
    {
      label: '23.5B',
      occurrences: 1,
      description: null
    },
    {
      label: '685.70B',
      occurrences: 1,
      description: null
    }
  ])
}

// ========== 模型格式（输入/输出） ==========

/**
 * 查询模型输入输出格式
 * GET /model-square/model-formats
 * 返回格式：{ input: [{name, value}], output: [{name, value}] }
 */
export function queryModelFormat() {
  return Promise.resolve({ inputFormats: ['TEXT', 'IMAGE'], outputFormats: ['TEXT'] })
}

// ========== 模型服务商 ==========

/**
 * 列出模型服务商
 * GET /model-square/model-providers
 * 返回格式：[{ displayName, providerName }]
 */
export function queryModelProvider() {
  return Promise.resolve([
    {
      providerId: '2',
      providerName: 'CMSS',
      displayName: '移动云-MoMA',
      description: '',
      providerVendorType: 'SELF'
    },
    {
      providerId: '4',
      providerName: 'CUCLOUD',
      displayName: '联通',
      description: '',
      providerVendorType: 'SELF'
    },
    {
      providerId: '3',
      providerName: 'TokenHub',
      displayName: '电信',
      description: '',
      providerVendorType: 'SELF'
    },
    {
      providerId: '1',
      providerName: 'ZHENZE',
      displayName: '移动云-震泽',
      description: '',
      providerVendorType: 'SELF'
    }
  ])
}

// ========== 模型功能 ==========

/**
 * 列出模型功能标签（Demo 专用，对应左侧筛选栏"模型功能"分组）
 */
export function queryModelFuncs() {
  return Promise.resolve([
    { name: '在线体验', type: 'operate' },
    { name: 'API 调用', type: 'operate' },
    { name: '部署', type: 'operate' },
    { name: '微调', type: 'operate' }
  ])
}

// ========== 模型卡片列表 ==========

/**
 * 模型卡片列表
 * POST /model-square/query?poolId={poolId}
 * 返回格式：{ data: [], totalSize, totalPage, offset, limit }
 */
export function queryModelCardList(poolId, params = {}) {
  const { modelDateSortOrder, heatSortOrder, keyword, inputFormats, outputFormats, modelFamilies, providerNames, expSupported, apiSupported } = params
  let sortedModelList = []
  if (modelDateSortOrder === 'DESC') {
    // 最近更新
    sortedModelList = orderBy(modelList, ['modelDate'], ['desc'])
  } else if (heatSortOrder === 'DESC') {
    // 最受欢迎
    sortedModelList = modelList
  } else {
    // 最近发布
    sortedModelList = orderBy(modelList, ['updatedDate'], ['desc'])
  }

  let filteredModelList = sortedModelList
  if (keyword) {
    const keywordLower = toLower(keyword)
    filteredModelList = filteredModelList.filter(
      (item) => toLower(item.modelName).includes(keywordLower) || toLower(item.modelDesc).includes(keywordLower)
    )
  }
  if (inputFormats.length) {
    filteredModelList = filteredModelList.filter((item) => item.inputFormats.some((format) => inputFormats.includes(format)))
  }
  if (outputFormats.length) {
    filteredModelList = filteredModelList.filter((item) => item.outputFormats.some((format) => outputFormats.includes(format)))
  }
  if (modelFamilies.length) {
    filteredModelList = filteredModelList.filter((item) => modelFamilies.includes(item.modelFamily))
  }
  if (providerNames.length) {
    filteredModelList = filteredModelList.filter((item) => providerNames.some((providerName) => item.providerNames.includes(providerName)))
  }
  if (expSupported) {
    filteredModelList = filteredModelList.filter((item) => item.expSupported)
  }
  if (apiSupported) {
    filteredModelList = filteredModelList.filter((item) => item.apiSupported)
  }

  const allModels = {
    totalSize: filteredModelList.length,
    dataRows: filteredModelList
  }
  return Promise.resolve(allModels)
}
