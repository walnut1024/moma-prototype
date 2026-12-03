import { defineStore } from 'pinia'
import { queryUserInfo, queryIcpUserInfo } from '@/api/user'
import useConfigStore from '@/store/modules/config'

const useUserStore = defineStore('user', {
  state: () => ({
    productType: 'MaaS',
    tenantId: '',
    userInfo: {}
  }),
  actions: {
    getUserInfo() {
      return new Promise((resolveOuter, rejectOuter) => {
        let userInfo = () => {
          return new Promise((resolve, reject) => {
            useConfigStore().config.platform?.liteEnv
              ? queryIcpUserInfo()
              : queryUserInfo()
                  .then((res) => {
                    resolve(res)
                  })
                  .catch((error) => {
                    reject(error)
                  })
          })
        }

        const setUserInfo = async () => {
          Promise.all([userInfo()])
            .then((values) => {
              let userData = values[0]
              this.userInfo = {
                ...userData,
                isCustomer: true
              }
              resolveOuter(userData)
            })
            .catch((error) => {
              rejectOuter(error)
            })
        }
        setUserInfo()
      })
    },
    setProjectId(data) {
      this.projectId = data
    },
    setTenantId(id) {
      this.tenantId = id
    }
  }
})

export default useUserStore
