import { useRouter, useRoute } from 'vue-router'
import { t } from '@/i18n/translate'

/**
 * 模型观测 alert 第3条："资源包 / Token Plan / Coding Plan" 跳转订购模型管理对应 tab
 *
 * 订购模型管理 orderList.vue 外层 tab 由 query.outerTab 控制：
 *   - resourcePackage → 按资源包计费
 *   - tokenPlan       → Token Plan订阅
 *   - codingPlan      → Coding Plan订阅
 *
 * 三个 list 组件（default/video/voice）共用此 composable，保证文案与跳转逻辑一致。
 */
export default function useOrderManageLinks() {
  const router = useRouter()
  const route = useRoute()

  // 跳转订购模型管理对应 tab：query 约定见上方注释
  const goOrderManage = (outerTab) => {
    router.push({
      name: 'orderManageList',
      query: { outerTab, poolId: route.query.poolId, estackProjectId: route.query.estackProjectId }
    })
  }

  // 第3条文案结构化片段：仅"请前往"后的三个名称为可点击链接，跳对应 tab 明细
  //   资源包     → outerTab=resourcePackage
  //   Token Plan → outerTab=tokenPlan
  //   Coding Plan → outerTab=codingPlan
  const getOrderLinksSegments = () => [
    { type: 'text', text: t('explore.statisticsCenter.orderLinksTip') },
    { type: 'link', text: 'Token Plan', onClick: () => goOrderManage('modelSubscribe') },
    { type: 'text', text: t('explore.statisticsCenter.orderLinksPageTip') }
  ]

  return {
    getOrderLinksSegments
  }
}
