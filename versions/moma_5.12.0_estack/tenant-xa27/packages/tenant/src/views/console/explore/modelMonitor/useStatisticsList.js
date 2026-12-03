import { ref, computed, onMounted } from 'vue'
import store from '@/store'
import { queryTenants } from '@/api/user.js'
import { t } from '@/i18n/translate'
import { hasConsoleMenu } from '@/utils/consoleMenu'

export default function useStatisticsList() {
  const invokeTypeList = computed(() => {
    const baseList = [
      { id: '1', type: '0', label: t('explore.statisticsCenter.all') },
      { id: '2', type: '1', label: t('explore.statisticsCenter.onlineExperience') },
      { id: '3', type: '2', label: t('explore.statisticsCenter.apiCall') }
      // { id: '5', type: '51', label: '批量推理' }
    ]
    const isInternetCustomerLimited = store.userStore?.userInfo?.customerType === '互联网客户' && !store.configStore?.config?.platform?.allowInternet
    // MOMA 模式或互联网客户受限环境不展示"智能体调用"选项
    if (isInternetCustomerLimited || !hasConsoleMenu('agentApp', store.configStore?.config)) {
      return baseList
    }
    return [...baseList, { id: '4', type: '3', label: t('explore.statisticsCenter.agentCall') }]
  })

  const aiccInvokeTypeList = [
    { id: '1', type: '0', label: t('explore.statisticsCenter.all') },
    { id: '2', type: '1', label: t('explore.statisticsCenter.onlineExperience') },
    { id: '3', type: '2', label: t('explore.statisticsCenter.apiCall') }
  ]

  const InvokeNameMap = {
    All: '0',
    Online: '1',
    API: '2',
    Agent: '3'
  }

  // RAM 子账号调用类型锁定为 API 调用，不可切换
  const isInvokeTypeLocked = computed(() => !!store.userStore?.userInfo?.isRamUser)
  const lockedInvokeType = InvokeNameMap.API

  const ramUserData = ref([])

  // RAM 子账号只看自身数据，不需要 RAM 用户筛选下拉
  const showRamUserSelect = computed(() => !store.userStore?.userInfo?.isRamUser)

  const getRamUsers = () => {
    queryTenants().then((res) => {
      ramUserData.value = res.map((item) => ({ id: item.id, label: item.username })) ?? []
    })
  }

  onMounted(() => {
    getRamUsers()
  })

  return {
    aiccInvokeTypeList,
    invokeTypeList,
    InvokeNameMap,
    ramUserData,
    showRamUserSelect,
    isInvokeTypeLocked,
    lockedInvokeType
  }
}
