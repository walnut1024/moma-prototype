import useConfigStore from './modules/config.js'
import useConsolePoolStore from './modules/consolePoolId.js'
import useUserStore from './modules/user.js'
import useLoadingStore from './modules/orderLoading'
import useOrderUserStore from './modules/orderUser'

const store = {
  configStore: useConfigStore(),
  consolePoolStore: useConsolePoolStore(),
  userStore: useUserStore(),
  loadingStore: useLoadingStore(),
  orderUser: useOrderUserStore()
}

export default store
