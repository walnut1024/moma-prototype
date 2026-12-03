import { queryPoolList } from '@/api/order'
import { opLink } from '@/utils/opLink'

/**
 * This is just a simple version of deep copy
 * Has a lot of edge cases bug
 * If you want to use a perfect deep copy, use lodash's _.cloneDeep
 * @param {Object} source
 * @returns {Object}
 */
export function deepClone(source) {
  if (!source && typeof source !== 'object') {
    throw new Error('error arguments', 'deepClone')
  }
  const targetObj = source.constructor === Array ? [] : {}
  Object.keys(source).forEach((keys) => {
    if (source[keys] && typeof source[keys] === 'object') {
      targetObj[keys] = deepClone(source[keys])
    } else {
      targetObj[keys] = source[keys]
    }
  })
  return targetObj
}

/**
 * @desc 函数防抖
 * @param func 函数
 * @param wait 延迟执行毫秒数
 * @param immediate true 表立即执行，false 表非立即执行
 */
export function debounce(func, wait, immediate) {
  let timeout
  return function () {
    const context = this
    const args = arguments
    if (timeout) clearTimeout(timeout)
    if (immediate) {
      const callNow = !timeout
      timeout = setTimeout(() => {
        timeout = null
      }, wait)
      if (callNow) func.apply(context, args)
    } else {
      timeout = setTimeout(function () {
        func.apply(context, args)
      }, wait)
    }
  }
}

export async function getCurrentPool(poolId) {
  let currentPool = ''
  let poolList = []
  await queryPoolList().then((res) => {
    poolList = res
    const poolObj = res.find((item) => item.poolId === poolId)
    if (poolObj && Object.keys(poolObj).length) {
      currentPool = poolObj.poolName + ' ' + poolObj.zoneInfo[0]?.zoneName
    } else {
      currentPool = '--'
    }
  })
  return { poolList, currentPool }
}

// bview Tree树形控件 遍历祖宗节点，获取当前节点的目录完整路径
export function getFullPath(node, path) {
  if (node.parent) {
    let newPath = ''
    if (node.childNodes.length) {
      newPath = node.data.name + '/' + path // 如果当前节点是文件夹，后面加/
    } else {
      newPath = node.data.name + path
    }
    return getFullPath(node.parent, newPath)
  } else {
    return path
  }
}

export function hasEmptyKeyOrValue(arr) {
  return arr.some((obj) => obj.key === '' || obj.value === '')
}
export function hasRepeatKey(arr, paramsName) {
  let hasInvalid = false
  const keySet = new Set()
  arr.forEach((obj) => {
    if (keySet.has(obj[paramsName]) && obj[paramsName]) {
      hasInvalid = true
      return
    }
    keySet.add(obj[paramsName])
  })
  return hasInvalid
}

export const getContextSizeLabel = (contextSize) => {
  if (contextSize === null || contextSize === undefined) {
    return null
  }

  if (contextSize < 16 * 1024) {
    return '16K以下'
  } else if (contextSize >= 16 * 1024 && contextSize <= 64 * 1024) {
    return '16K-64K'
  } else if (contextSize > 64 * 1024) {
    return '64K以上'
  }

  return null
}

export const getContextSizeKLabel = (contextSize) => {
  if (contextSize === null || contextSize === undefined) {
    return null
  }
  return Math.round(contextSize / 1024) + 'K'
}

/**
 * 将 token 数自动格式化为合适的单位（K 或 M）
 * - < 1M (1048576) 时显示 K：Math.round(tokens / 1024) + 'K'
 * - >= 1M 时显示 M：保留1位小数 + 'M'
 */
export const formatTokenSize = (tokens) => {
  if (tokens === null || tokens === undefined || tokens === '') {
    return null
  }
  const num = Number(tokens)
  if (isNaN(num)) return null
  const M = 1024 * 1024
  if (num >= M) {
    const mVal = num / M
    return Math.round(mVal * 10) / 10 + 'M'
  }
  return Math.round(num / 1024) + 'K'
}

export const getModelParams = (modelParams) => {
  if (modelParams == null) return null
  if (modelParams.toUpperCase().includes('M')) return '<14B' //处理包含M的情况
  let number
  if (modelParams.includes('*')) {
    const parts = modelParams.split('*') //处理包含*的情况
    number = parseFloat(parts[0]) * parseFloat(parts[1].replace('B', ''))
  } else {
    number = parseFloat(modelParams.toUpperCase().replace('B', ''))
  }
  const labels = ['<14B', '14B-32B', '33B-72B', '>72B']
  const thresholds = [14, 32, 72]
  for (let i = thresholds.length - 1; i >= 0; i--) {
    if (number > thresholds[i]) return labels[i + 1]
  }
  return labels[0]
}

export const onOpenHelperModal = (config, docUrl) => {
  // docUrl 为完整地址（opLink 解析结果）时原样打开；文档相对路径（/doc/...）拼 helpCenter 前缀
  const url = /^https?:\/\//.test(String(docUrl || '')) ? docUrl : `${opLink('helpCenter')}${docUrl}`
  window.eventBus.$emit('iframeUrl', `${url}?accessType=helpWindow`)
  window.eventBus.$emit('showDialog', true)
}

export function setLocalStorageExpiry(key, value, days) {
  const now = new Date()
  const item = {
    value: value,
    expiry: now.getTime() + days * 24 * 60 * 60 * 1000 // 将天数转换为毫秒
  }
  localStorage.setItem(key, JSON.stringify(item))
}

export function getLocalStorageValue(key) {
  const itemStr = localStorage.getItem(key)
  let item = {}
  if (itemStr) {
    item = JSON.parse(itemStr)
    if (new Date().getTime() > item.expiry) {
      localStorage.removeItem(key) // 如果已过期，则删除项
      return null
    } else {
      return item.value // 返回值或null（如果已过期）
    }
  }
  return null // 如果项不存在或已过期，返回null
}

export function showLeftModal() {
  window.parent.postMessage({ isShowMask: true })
}

export function hideLeftModal() {
  window.parent.postMessage({ isShowMask: false })
}

/**
 * 计算两个ISO时间字符串的差值
 * @param {string} time1 第一个时间（ISO格式，如"2025-07-31T09:16:33"）
 * @param {string} time2 第二个时间（ISO格式）
 * @returns {Object} 包含不同单位的差值（毫秒、秒、分钟、小时）
 */
export function getTimeDifference(time1, time2) {
  // 转换为Date对象
  const date1 = new Date(time1)
  const date2 = new Date(time2)

  // 验证时间格式是否有效
  if (isNaN(date1.getTime()) || isNaN(date2.getTime())) {
    throw new Error('无效的时间格式，请使用ISO 8601格式（如2025-07-31T09:16:33）')
  }

  // 计算毫秒差（取绝对值，避免顺序影响）
  const msDiff = Math.abs(date2.getTime() - date1.getTime())

  // 转换为其他单位
  return {
    milliseconds: msDiff, // 毫秒
    seconds: Math.floor(msDiff / 1000), // 秒
    minutes: Math.floor(msDiff / (1000 * 60)), // 分钟
    hours: Math.floor(msDiff / (1000 * 60 * 60)), // 小时
    days: Math.floor(msDiff / (1000 * 60 * 60 * 24)) // 天
  }
}

// 计算百分比数组 precision:保留小数位数
export const calculatePercentage = (numberArray, precision) => {
  const total = numberArray.reduce((prev, curr) => prev + curr)
  let sumAgeRatio = 0
  const ratioArray = numberArray.map((value, index, array) => {
    let currentRatio = 0
    if (value === 0) {
      currentRatio = 0
    } else {
      currentRatio = parseFloat(((value * 100) / total).toFixed(precision))
    }
    if (index < array.length - 1) {
      sumAgeRatio = parseFloat((sumAgeRatio + currentRatio).toFixed(precision))
    } else {
      // 将剩余的百分比赋值给最后一个元素，以保证百分比和为100%
      currentRatio = parseFloat((100 - sumAgeRatio).toFixed(precision))
    }
    return currentRatio
  })
  // 当数组最后一个元素为0时,将剩余百分比加到最后一个不为0的元素上
  const reversedNumberArray = [...numberArray].reverse()
  if (reversedNumberArray[0] === 0) {
    ratioArray[ratioArray.length - 1] = 0
    ratioArray[reversedNumberArray.findIndex((item) => item > 0)] = parseFloat(
      (ratioArray[reversedNumberArray.findIndex((item) => item > 0)] + 100 - sumAgeRatio).toFixed(precision)
    )
  }
  return ratioArray
}

export const nativeFormatSeconds = (seconds) => {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const secs = seconds % 60

  let timeString = ''
  if (hours > 0) timeString += `${hours}小时`
  if (minutes > 0) timeString += `${minutes}分钟`
  if (secs > 0) timeString += `${secs}秒`

  return timeString ? timeString : '0秒'
}
