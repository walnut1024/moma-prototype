import { defineStore } from 'pinia'

const useConfigStore = defineStore('config', {
  state: () => ({
    config: {}
  }),
  actions: {
    setConfig(data) {
      this.config = data
    }
  }
})
export default useConfigStore
