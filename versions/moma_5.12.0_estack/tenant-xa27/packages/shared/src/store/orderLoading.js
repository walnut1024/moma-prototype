import { defineStore } from 'pinia'

const useLoadingStore = defineStore('loading', {
  state: () => ({
    status: false
  }),
  actions: {
    startLoading() {
      this.status = true
    },
    finishLoading() {
      this.status = false
    }
  }
})
export default useLoadingStore
