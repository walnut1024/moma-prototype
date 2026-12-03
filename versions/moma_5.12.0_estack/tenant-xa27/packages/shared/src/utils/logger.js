const logger = {}
// 如此调用，解决IE11 控制台兼容问题
function defaultFunc(type) {
  return function () {
    Function.apply.apply(console[type], [console, arguments])
  }
}

;['error', 'warn', 'info', 'log', 'trace'].forEach(function (item) {
  if (['log', 'trace'].includes(item)) {
    if (process.env.NODE_ENV !== 'production') {
      logger[item] = function () {
        if ('[object Object]' === Object.prototype.toString.call(arguments[0])) {
          const [self, ...info] = arguments
          const name = self && self.$options && self.$options.name
          defaultFunc(item)(`%c${name}:`, 'color:orange', ...info)
        } else {
          defaultFunc(item)(...arguments)
        }
      }
    } else {
      logger[item] = function () {}
    }
  } else {
    logger[item] = defaultFunc(item)
  }
})

export default logger
