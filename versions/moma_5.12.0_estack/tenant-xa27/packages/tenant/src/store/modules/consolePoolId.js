import { defineStore } from 'pinia'
import { queryInferencePoolList, queryTrainPoolList } from '@/api/app'
import { EMessage } from '@cmss-bfs/haloe-design'

const useConsolePoolStore = defineStore('consolePoolId', {
  state: () => ({
    currentPoolId: '',
    poolOrderStatus: '0',
    trainingPoolList: [],
    inferencePoolList: []
  }),
  actions: {
    getTrainingPoolList() {
      return new Promise((resolve, reject) => {
        queryTrainPoolList()
          .then((res) => {
            this.trainingPoolList = res
            resolve(res)
          })
          .catch((error) => {
            reject(error)
            EMessage.error({
              content: '获取推理资源池ID失败！',
              duration: 3,
              background: true
            })
          })
      })
    },
    getInferencePoolList() {
      return new Promise((resolve, reject) => {
        queryInferencePoolList()
          .then((res) => {
            this.inferencePoolList = res
            resolve(res)
          })
          .catch((error) => {
            reject(error)
            EMessage.error({
              content: '获取训练资源池ID失败！',
              duration: 3,
              background: true
            })
          })
      })
    }
  }
})
export default useConsolePoolStore
