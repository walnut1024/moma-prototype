import { ref, computed, onMounted } from 'vue'
import store from '@/store'
import { queryRamUsers } from '@/api/user.js'
import { t } from '@/i18n/translate'
import { hasConsoleMenu } from '@/utils/consoleMenu'

export default function useStatisticsList() {
  const invokeTypeList = computed(() => {
    const baseList = [
      { id: '1', type: '0', label: t('explore.statisticsCenter.all') },
      { id: '2', type: '1', label: t('explore.statisticsCenter.onlineExperience') },
      { id: '3', type: '2', label: t('explore.statisticsCenter.apiCall') }
    ]
    const isInternetCustomerLimited =
      store.userStore?.userInfo?.customerType === t('explore.statisticsCenter.internetCustomer') &&
      !store.configStore?.config?.platform?.allowInternet
    // 无智能体菜单的环境（如纯 moma 模式）不展示"智能体调用"选项
    if (isInternetCustomerLimited || !hasConsoleMenu('agentApp', store.configStore?.config)) {
      return baseList
    }
    return [...baseList, { id: '4', type: '3', label: t('explore.statisticsCenter.agentCall') }]
  })

  const InvokeNameMap = {
    All: '0',
    Online: '1',
    API: '2',
    Agent: '3'
  }

  const ramUserData = ref([])

  const getRamUsers = () => {
    const projectInfo = sessionStorage.getItem('projectInfo')
    const ecscProjectId = projectInfo && JSON.parse(projectInfo)?.ecscProjectId
    const ecscparams = {
      pageNum: 1,
      pageSize: 1000,
      projectId: ecscProjectId,
      organizationIds: []
    }
    queryRamUsers(ecscparams).then((res) => (ramUserData.value = res?.body?.list?.map((item) => ({ id: item.id, label: item.userName })) ?? []))
  }

  onMounted(() => {
    getRamUsers()
  })

  return {
    invokeTypeList,
    InvokeNameMap,
    ramUserData
  }
}
