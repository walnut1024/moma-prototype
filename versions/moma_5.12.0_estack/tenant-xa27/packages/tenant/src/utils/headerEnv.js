export default function getHeaderEnv() {
  let currentEnv = ''
  switch (window.location.host) {
    case 'ecloud.10086.cn:31015':
    case 'console.ecloud.10086.cn:31015':
      currentEnv = 'test'
      break
    case 'ecloud.10086.cn':
    case 'console.ecloud.10086.cn':
      currentEnv = 'prod'
      break
    default:
      currentEnv = 'test'
      break
  }
  return currentEnv
}
