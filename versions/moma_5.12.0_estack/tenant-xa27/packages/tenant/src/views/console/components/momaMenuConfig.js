import { MOMA_PRODUCT_NAME } from '@moma/shared'

// 控制台标题与品牌名同源，统一引用 @moma/shared 品牌常量单一源头
export const MOMA_CONSOLE_TITLE = MOMA_PRODUCT_NAME

export const MOMA_CONSOLE_MENU = [
  {
    name: 'modelSquare',
    title: '模型广场',
    icon: 'model-square',
    i18nKey: 'menu.modelSquare'
  },
  {
    name: 'smartRoute',
    title: '智能路由',
    icon: 'smart-route',
    featureKey: 'smartRoute',
    i18nKey: 'menu.smartRoute'
  },
  {
    name: 'modelRanking',
    title: '模型排行榜',
    icon: 'rank',
    i18nKey: 'menu.modelRanking'
  },
  {
    name: 'modelExperience',
    title: '模型体验',
    type: 'title',
    featureKey: 'openModelExperience',
    featureDefault: true,
    i18nKey: 'menu.modelExperience'
  },
  {
    name: 'experienceCenter',
    title: '文本模型',
    icon: 'text-model',
    featureKey: 'openModelExperience',
    featureDefault: true,
    i18nKey: 'menu.experienceCenter'
  },
  // {
  //   name: 'speechModel',
  //   title: '语音模型',
  //   icon: 'voice-model'
  // },
  // {
  //   name: 'visualModel',
  //   title: '视觉模型',
  //   icon: 'vision-model'
  // },
  // {
  //   name: 'workbench',
  //   title: '工作台',
  //   type: 'title',
  //   i18nKey: 'menu.workbench'
  // },

  {
    name: 'systemManage',
    title: '订购服务',
    type: 'title',
    i18nKey: 'menu.systemManage'
  },
  {
    name: 'orderManage',
    title: '模型订购',
    icon: 'cart',
    i18nKey: 'menu.orderModelManage'
  },

  {
    name: 'apiKeyManage',
    title: 'API Key 管理',
    icon: 'key',
    i18nKey: 'menu.apiKeyManage'
  },
  {
    name: 'usage',
    title: '用量计费',
    type: 'title',
    i18nKey: 'menu.usage'
  },
  {
    name: 'statisticsCenter',
    title: '用量统计',
    icon: 'chart',
    i18nKey: 'menu.statisticsCenter'
  },
  {
    name: 'tools',
    title: '辅助工具',
    type: 'title',
    i18nKey: 'menu.tools'
  },
  {
    name: 'tokenCalculator',
    title: 'Token计算器',
    icon: 'voice-model',
    i18nKey: 'menu.tokenCalculator'
  },
  {
    name: 'quotaManage',
    title: '配额管理',
    icon: 'vision-model',
    i18nKey: 'menu.quotaManage'
  },
  {
    name: 'systemSettings',
    title: '系统管理',
    type: 'title',
    i18nKey: 'menu.systemSettings'
  },
  {
    name: 'systemSettingsPage',
    title: '系统管理',
    icon: 'settings',
    i18nKey: 'menu.systemSettingsPage'
  }
]
