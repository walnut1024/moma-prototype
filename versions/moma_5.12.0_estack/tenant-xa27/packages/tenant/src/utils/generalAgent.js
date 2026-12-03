/*
 * @Author: panyangyang
 * @Date: 2025-09-08 10:16:04
 * @LastEditors: panyangyang
 * @LastEditTime: 2025-09-08 10:16:41
 * @Description:
 */
export const createBlob = (fileContent, fileType) => {
  const mimeTypes = {
    html: 'text/html',
    md: 'text/markdown',
    pdf: 'application/pdf',
    jpg: 'image/jpeg'
  }

  const blob = new Blob([fileContent], {
    type: mimeTypes[fileType] || 'application/octet-stream'
  })

  return blob
}
