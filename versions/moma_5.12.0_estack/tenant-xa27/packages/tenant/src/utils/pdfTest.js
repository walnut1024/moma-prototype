// 简单的PDF.js测试工具
import { configurePdfWorker, getPdfVersion, pdfjsLib } from './pdfUtils'

export const testPdfJs = () => {
  console.log('=== PDF.js 测试开始 ===')

  try {
    // 配置worker
    configurePdfWorker()
    console.log('✓ Worker配置成功')

    // 检查版本
    const version = getPdfVersion()
    console.log('✓ PDF.js版本:', version)

    // 检查GlobalWorkerOptions
    console.log('✓ Worker源:', pdfjsLib.GlobalWorkerOptions.workerSrc)

    // 测试getDocument方法是否存在
    if (typeof pdfjsLib.getDocument === 'function') {
      console.log('✓ getDocument方法可用')
    } else {
      console.error('✗ getDocument方法不可用')
    }

    console.log('=== PDF.js 测试完成 ===')
    return true
  } catch (error) {
    console.error('=== PDF.js 测试失败 ===', error)
    return false
  }
}
