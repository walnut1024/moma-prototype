import { t } from '@/i18n/translate'
import { orderBy } from 'lodash-es'
import { useAppConfig } from '@/utils/appConfig'

// Token Plan 各档位 chaGroupId 从运行时 config 读取（config.json tokenPlan.chaGroupId，项目可按需覆盖）
export const getTokenPlanTeamSpecList = (list, specAvailableRes) => {
  const chaGroupIds = useAppConfig()?.tokenPlan?.chaGroupId || {}
  let newList = list?.filter((item) => item.chaGroupName.includes('Token Plan')) || []
  // 免费套餐资格（JIUTIAN-16195）：认证类型 / OPC 标签 / 三类免费套餐订购状态
  const { authStatus, opcTag, opcOrdered, personalTrialOrdered, enterpriseTrialOrdered, trialQuota } = specAvailableRes || {}
  const { exhausted } = trialQuota || {}
  // 10亿档互斥：OPC 套餐（团队版-Free）与企业试用（团队版-体验版）双向互斥
  // 团队版 OPC 卡：带 OPC 标签才展示
  const opcCardShow = opcTag
  // 个人试用卡：个人认证即展示（与10亿档不互斥，带 OPC 标签的个人认证用户仍可领）
  const personalTrialShow = authStatus === 'PERSONAL-USER'
  // 企业试用卡：无 OPC 标签且企业认证才展示
  const enterpriseTrialShow = !opcTag && authStatus === 'ENTERPRISE-USER'
  newList.forEach((item) => {
    switch (item.chaGroupId) {
      case chaGroupIds.personalLite: // 个人版-Lite
        item.displayedChaGroupName = t('orderManage.order.codingPlanSpec.personalLite')
        item.scenes[0]['tokenNum'] = t('orderManage.order.codingPlanSpec.tenMillion')
        item.desc = t('orderManage.order.codingPlanSpec.personalLiteDesc')
        item.show = true
        item.disabled = false
        item.isTrial = false
        item.packageType = 'personal'
        item.displayOrder = 1
        break
      case chaGroupIds.personalPro: // 个人版-Pro
        item.displayedChaGroupName = t('orderManage.order.codingPlanSpec.personalPro')
        item.scenes[0]['tokenNum'] = t('orderManage.order.codingPlanSpec.fortyMillion')
        item.desc = t('orderManage.order.codingPlanSpec.personalProDesc')
        item.show = true
        item.disabled = false
        item.isTrial = false
        item.packageType = 'personal'
        item.displayOrder = 2
        break
      case chaGroupIds.personalMax: // 个人版-Max
        item.displayedChaGroupName = t('orderManage.order.codingPlanSpec.personalMax')
        item.scenes[0]['tokenNum'] = t('orderManage.order.codingPlanSpec.oneHundredMillion')
        item.desc = t('orderManage.order.codingPlanSpec.personalMaxDesc')
        item.show = true
        item.disabled = false
        item.isTrial = false
        item.packageType = 'personal'
        item.displayOrder = 3
        break
      case chaGroupIds.personalFree: // 个人版-Free
        item.displayedChaGroupName = t('orderManage.order.codingPlanSpec.personalTrial')
        item.scenes[0]['tokenNum'] = t('orderManage.order.codingPlanSpec.oneHundredMillion')
        item.desc = t('orderManage.order.codingPlanSpec.personalTrialDesc')
        // 个人认证即展示（与10亿档不互斥）；已订个人试用则置灰
        item.show = personalTrialShow
        item.disabled = personalTrialOrdered || exhausted
        item.disabledTip = personalTrialOrdered
          ? t('orderManage.order.codingPlanSpec.orderOnceTip')
          : exhausted
            ? t('orderManage.order.codingPlanSpec.orderCountTip')
            : ''
        item.isTrial = true
        item.trialMonth = 1
        item.orderNum = 1
        item.orderDuration = 1
        item.packageType = 'personal'
        item.displayOrder = 4
        break
      case chaGroupIds.teamOpcFree: // 团队版-OPC-Free
        item.displayedChaGroupName = t('orderManage.order.codingPlanSpec.teamOpcFree')
        item.scenes[0]['tokenNum'] = t('orderManage.order.codingPlanSpec.oneBillion')
        item.desc = t('orderManage.order.codingPlanSpec.teamOpcFreeDesc')
        // 带 OPC 标签才展示；已订10亿档（OPC/企业试用）则置灰
        item.show = opcCardShow
        item.disabled = opcOrdered || enterpriseTrialOrdered
        item.disabledTip = opcOrdered
          ? t('orderManage.order.codingPlanSpec.orderOnceTip')
          : enterpriseTrialOrdered
            ? t('orderManage.order.codingPlanSpec.opcFreeExclusiveTip')
            : ''
        item.isTrial = true
        item.trialMonth = 1
        item.orderNum = 1
        item.orderDuration = 1
        item.packageType = 'team'
        item.displayOrder = 5
        break
      case chaGroupIds.teamLite: // 团队版-Lite
        item.displayedChaGroupName = t('orderManage.order.codingPlanSpec.teamLite')
        item.scenes[0]['tokenNum'] = t('orderManage.order.codingPlanSpec.twoHundredMillion')
        item.desc = t('orderManage.order.codingPlanSpec.teamLiteDesc')
        item.show = true
        item.disabled = false
        item.isTrial = false
        item.packageType = 'team'
        item.displayOrder = 6
        break
      case chaGroupIds.teamPro: // 团队版-Pro
        item.displayedChaGroupName = t('orderManage.order.codingPlanSpec.teamPro')
        item.scenes[0]['tokenNum'] = t('orderManage.order.codingPlanSpec.oneBillion')
        item.desc = t('orderManage.order.codingPlanSpec.teamProDesc')
        item.show = true
        item.disabled = false
        item.isTrial = false
        item.packageType = 'team'
        item.displayOrder = 7
        break
      case chaGroupIds.teamMax: // 团队版-Max
        item.displayedChaGroupName = t('orderManage.order.codingPlanSpec.teamMax')
        item.scenes[0]['tokenNum'] = t('orderManage.order.codingPlanSpec.fiveBillion')
        item.desc = t('orderManage.order.codingPlanSpec.teamMaxDesc')
        item.show = true
        item.disabled = false
        item.isTrial = false
        item.packageType = 'team'
        item.displayOrder = 8
        break
      case chaGroupIds.teamNoOpcFree: // 团队版-非OPC-Free
        item.displayedChaGroupName = t('orderManage.order.codingPlanSpec.teamNoOpcFree')
        item.scenes[0]['tokenNum'] = t('orderManage.order.codingPlanSpec.oneBillion')
        item.desc = t('orderManage.order.codingPlanSpec.teamNoOpcFreeDesc')
        // 无 OPC 标签且企业认证才展示；已订10亿档（OPC/企业试用）则置灰
        item.show = enterpriseTrialShow
        item.disabled = enterpriseTrialOrdered || opcOrdered || exhausted
        item.disabledTip = enterpriseTrialOrdered
          ? t('orderManage.order.codingPlanSpec.orderOnceTip')
          : opcOrdered
            ? t('orderManage.order.codingPlanSpec.opcFreeExclusiveTip')
            : exhausted
              ? t('orderManage.order.codingPlanSpec.orderCountTip')
              : ''
        item.isTrial = true
        item.trialMonth = 1
        item.orderNum = 1
        item.orderDuration = 1
        item.packageType = 'team'
        item.displayOrder = 9
        break
      default:
        break
    }
  })
  newList = newList.filter((item) => item.show)
  return orderBy(newList, ['displayOrder'], ['asc'])
}
