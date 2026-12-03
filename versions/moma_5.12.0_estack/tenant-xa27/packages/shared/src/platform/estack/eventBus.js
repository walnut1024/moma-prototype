/**
 * 【父平台通信·estack 实现】与底座控制台 iframe 的 eventBus 双向事件封装。
 * 订购页（/order/）嵌入底座控制台时，向父平台上报浮动入口/产品信息并监听弹窗事件。
 * 组件内的 window.eventBus 直接使用属于历史集成点，新代码建议经由此模块。
 */
export function setupOrderEventBus({ opUrl = '', help = '', productName = '', eisEnv = false } = {}) {
  if (!window.eventBus || eisEnv) return
  window.eventBus.$emit('env', '')
  setTimeout(() => {
    window.eventBus.$emit('showFloating', true)
    window.eventBus.$emit('iframeUrl', `${opUrl}${help}?accessType=helpWindow`)
    window.eventBus.$emit('productObj', {
      productName,
      productType: 'MaaS'
    })
    window.eventBus.$emit('floatRight', '0')
    window.eventBus.$emit('floatBottom', '90px')
    window.eventBus.$emit('showDialog', false)
    window.eventBus.$on('change', (e) => {
      window.eventBus.$emit('showDialog', e.showDialog)
    })
  }, 1000)
}
