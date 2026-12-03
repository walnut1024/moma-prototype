import * as pdfjsLib from 'pdfjs-dist'

// 配置PDF.js worker
let isWorkerConfigured = false

export const configurePdfWorker = () => {
  if (isWorkerConfigured) return

  try {
    // PDF.js 3.x版本的worker配置
    if (import.meta.env.MODE === 'development') {
      // 开发环境使用CDN
      pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.worker.min.mjs'
    } else {
      // 生产环境使用CDN，避免打包问题
      pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.worker.min.mjs'
    }

    isWorkerConfigured = true
    console.log('PDF.js worker配置成功:', pdfjsLib.GlobalWorkerOptions.workerSrc)
  } catch (error) {
    console.error('PDF.js worker配置失败:', error)
    // fallback到本地worker
    try {
      pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.js', import.meta.url).toString()
      isWorkerConfigured = true
    } catch (fallbackError) {
      console.error('本地worker也配置失败:', fallbackError)
      // 最后的fallback
      pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.worker.min.mjs'
      isWorkerConfigured = true
    }
  }
}

// 加载PDF文档
export const loadPdfDocument = async (url) => {
  configurePdfWorker()

  try {
    const loadingTask = pdfjsLib.getDocument({
      url,
      // PDF.js 3.x版本的配置
      cMapUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/cmaps/',
      cMapPacked: true,
      standardFontDataUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/standard_fonts/',
      // 其他配置选项
      disableAutoFetch: false,
      disableStream: false,
      disableRange: false,
      // 增加超时时间
      timeout: 30000
    })

    return await loadingTask.promise
  } catch (error) {
    console.error('加载PDF文档失败:', error)
    throw error
  }
}

// 检查PDF.js是否可用
export const checkPdfSupport = () => {
  try {
    configurePdfWorker()
    return true
  } catch (error) {
    console.error('PDF.js不可用:', error)
    return false
  }
}

// 获取PDF.js版本信息
export const getPdfVersion = () => {
  return pdfjsLib.version || '未知版本'
}

export { pdfjsLib }
