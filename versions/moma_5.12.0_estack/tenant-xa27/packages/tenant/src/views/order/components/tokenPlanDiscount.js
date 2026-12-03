import { getArrayPayload } from '@/utils/momaContext'
import { queryTokenPlanDiscountList } from '@/api/newOrder'

/**
 * Token Plan 支持模型及折扣系数共享数据层
 * 接口返回 [{ model, tokenFactor }]：estack 为裸数组，ECSC(litellm) 后端包 {result:[...]} 信封
 * （同 token-plan 用量三接口，见 1aa2db5），getArrayPayload 兼容两种形态；
 * 多个 tooltip 组件共用一份数据，模块级缓存 + 并发去重
 */
let discountListPromise = null

export function getModelDiscountList() {
  if (!discountListPromise) {
    discountListPromise = queryTokenPlanDiscountList()
      .then((res) => getArrayPayload(res))
      .catch(() => {
        // 请求失败允许下次重新拉取
        discountListPromise = null
        return []
      })
  }
  return discountListPromise
}
