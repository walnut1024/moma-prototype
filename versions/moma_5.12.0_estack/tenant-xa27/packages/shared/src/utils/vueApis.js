import { getCurrentInstance } from 'vue'

// setup 外取路由/store 实例的兜底助手：经组件实例 proxy 访问，避免两包各自维护同构实现
export const useProxy = () => {
  const vm = getCurrentInstance()
  if (!vm) throw new Error('useProxy must be called in setup')
  return vm.proxy
}

export const useRouter = () => {
  const vm = getCurrentInstance()
  if (!vm) throw new Error('useRouter must be called in setup')
  return vm.proxy.$router
}

export const useRoute = () => {
  const vm = getCurrentInstance()
  if (!vm) throw new Error('useRoute must be called in setup')
  return vm.proxy.$route
}
