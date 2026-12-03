import { defineStore } from 'pinia'
import { queryUserInfo } from '@/api/newOrder'

const useOrderUserStore = defineStore('orderUser', {
  state: () => ({
    userInfo: {}
  }),
  actions: {
    setUserInfo(userData) {
      this.userInfo = userData
    },
    getUserInfo() {
      return queryUserInfo()
    }
  }
})

export default useOrderUserStore
