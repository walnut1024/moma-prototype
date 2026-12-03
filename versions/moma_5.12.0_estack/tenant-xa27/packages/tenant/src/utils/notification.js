// utils/notification.js
export const useNotification = () => {
  // 检查浏览器支持
  const isSupported = 'Notification' in window

  // 请求通知权限
  const requestPermission = async () => {
    if (!isSupported) return false

    const permission = await Notification.requestPermission()
    return permission === 'granted'
  }

  // 显示通知
  const showNotification = (title, options = {}) => {
    if (!isSupported || Notification.permission !== 'granted') {
      return false
    }

    // 创建通知实例
    const notification = new Notification(title, {
      body: options.body || '',
      icon: options.icon || '',
      silent: options.silent || false
    })

    // 点击通知时的回调
    notification.onclick = () => {
      window.focus()
      options.onClick?.()
    }

    return true
  }

  return {
    isSupported,
    requestPermission,
    showNotification
  }
}
