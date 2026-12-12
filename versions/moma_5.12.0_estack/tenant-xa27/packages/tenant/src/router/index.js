import { useAppConfig } from '@/utils/appConfig'
import { createRouter, createWebHashHistory, createWebHistory } from 'vue-router'
import useConfigStore from '@/store/modules/config'
import { isTenantGlobalBrowseRoute } from '@prototype/tenant-xa27-navigation.mjs'

export const constantRoutes = [
  {
    path: '/',
    redirect: () => {
      const config = useAppConfig()
      return config.enableWelcome ? '/console/welcome' : '/console/explore/modelSquare/modelSquareList'
    }
  },
  {
    path: '/landing',
    name: 'landing',
    component: () => import('@/views/landing/index.vue')
  },
  {
    // 演示版静态模型市场（免登录，mock 数据），由 config.json 的 features.demo 控制开启
    path: '/modelSquareListDemo',
    name: 'staticModelSquare',
    component: () => import('@/views/static/modelSquare/index.vue'),
    beforeEnter: () => {
      const config = useAppConfig()
      return config?.features?.demo === true ? true : { path: '/landing' }
    }
  },
  {
    path: '/demo/serviceOrder',
    name: 'staticServiceOrder',
    component: () => import('@/views/static/serviceOrder/index.vue'),
    beforeEnter: () => {
      const config = useAppConfig()
      return config?.features?.demo === true ? true : { path: '/landing' }
    }
  },
  {
    path: '/login',
    name: 'login',
    // 登录页随底座构建期选择：duoyun 走产品内登录页（evelynn），estack 走 draco 登录页；
    // import.meta.env 构建期替换后死分支被剔除，产物互不含对方页面
    component: () => (import.meta.env.VITE_PLATFORM === 'duoyun' ? import('@/views/login/loginDuoyun.vue') : import('@/views/login/login.vue'))
  },
  {
    path: '/console',
    redirect: () => {
      const config = useAppConfig()
      return config.enableWelcome ? '/console/welcome' : '/console/explore/modelSquare/modelSquareList'
    },
    name: 'consoleIndex',
    component: () => import('@/views/console/consoleIndex.vue'),
    children: [
      {
        name: 'welcome',
        path: 'welcome',
        component: () => import('@/views/console/welcome/index.vue')
      },
      {
        name: 'explore',
        path: 'explore',
        component: () => import('@/views/console/explore/index.vue'),
        children: [
          {
            name: 'modelSquare',
            path: 'modelSquare',
            redirect: `/console/explore/modelSquare/modelSquareList`,
            component: () => import('@/views/console/explore/modelSquare/squareIndex.vue'),
            children: [
              {
                name: 'modelSquareList',
                path: 'modelSquareList',
                component: () => import('@/views/console/explore/modelSquare/modelSquareList.vue')
              },
              {
                name: 'modelSquareDetails',
                path: 'modelSquareDetails',
                component: () => import('@/views/console/explore/modelSquare/modelSquareDetails.vue')
              },
              {
                name: 'modelRanking',
                path: 'modelRanking',
                component: () => import('@/views/console/explore/modelSquare/modelRanking.vue')
              },
              {
                name: 'modelDetail',
                path: 'modelDetail',
                component: () => import('@/views/console/explore/modelSquare/modelDetail.vue')
              }
            ]
          },
          {
            name: 'statisticsCenter',
            path: 'statisticsCenter',
            redirect: `/console/explore/statisticsCenter/statisticsList`,
            component: () => import('@/views/console/explore/modelMonitor/index.vue'),
            children: [
              {
                path: 'statisticsList',
                name: 'statisticsList',
                component: () => import('@/views/console/explore/modelMonitor/statisticsList.vue')
              },
              {
                path: 'callLogs',
                name: 'callLog',
                component: () => import('@/views/console/explore/modelMonitor/callLogs.vue')
              },
              {
                path: 'statisticsChats',
                name: 'statisticsChats',
                component: () => import('@/views/console/explore/statisticsCenter/statisticsChats.vue')
              },
              {
                path: 'statisticsVoiceCharts',
                name: 'statisticsVoiceCharts',
                component: () => import('@/views/console/explore/statisticsCenter/statisticsVoiceCharts.vue')
              }
            ]
          },
          {
            name: 'toolAccess',
            path: 'toolAccess',
            component: () => import('@/views/console/explore/toolAccess/index.vue')
          }
        ]
      },
      {
        name: 'experienceCenter',
        path: 'experienceCenter',
        component: () => import('@/views/console/explore/newExperienceCenter/index.vue')
      },
      {
        name: 'smartRoute',
        path: 'smartRoute',
        redirect: `/console/smartRoute/smartRouteList`,
        component: () => import('@/views/console/smartRoute/index.vue'),
        children: [
          {
            name: 'smartRouteList',
            path: 'smartRouteList',
            component: () => import('@/views/console/smartRoute/smartRouteList.vue')
          },
          {
            name: 'smartRouteDetail',
            path: 'smartRouteDetail',
            component: () => import('@/views/console/smartRoute/smartRouteDetail.vue')
          }
        ]
      },
      {
        name: 'tokenCalculator',
        path: 'tokenCalculator',
        component: () => import('@/views/console/tokenCalculator/index.vue')
      },
      {
        name: 'apiKeyManage',
        path: 'apiKeyManage',
        component: () => import('@/views/console/apiKeyManage/index.vue')
      },
      {
        name: 'orderManage',
        path: 'orderManage',
        redirect: '/console/orderManage/orderList',
        component: () => import('@/views/console/orderManage/index.vue'),
        children: [
          {
            name: 'orderManageList',
            path: 'orderList',
            component: () => import('@/views/console/orderManage/orderList.vue')
          },
          {
            name: 'resourceDetails',
            path: 'resourceDetails',
            component: () => import('@/views/console/orderManage/components/resourceDetails.vue')
          },
          {
            name: 'voiceCallDetails',
            path: 'voiceCallDetails',
            component: () => import('@/views/console/orderManage/components/voiceCallDetails.vue')
          },
          {
            name: 'tokenPlanApiKey',
            path: 'tokenPlanApiKey',
            component: () => import('@/views/console/orderManage/components/tokenPlanApiKey.vue')
          }
        ]
      },
      {
        name: 'quotaManage',
        path: 'quotaManage',
        redirect: '/console/quotaManage/quotaList',
        component: () => import('@/views/console/quotaManage/index.vue'),
        children: [
          {
            name: 'quotaList',
            path: 'quotaList',
            component: () => import('@/views/console/quotaManage/quotaList.vue')
          },
          {
            name: 'quotaCreate',
            path: 'quotaCreate',
            component: () => import('@/views/console/quotaManage/quotaCreate.vue')
          }
        ]
      },
      {
        name: 'systemSettingsPage',
        path: 'systemSettings',
        component: () => import('@/views/console/systemManage/index.vue')
      }
    ]
  },

  {
    path: '/order/serviceOrder',
    name: 'serviceOrder',
    component: () => import('@/views/static/serviceOrder/index.vue')
  },
  {
    path: '/order',
    name: 'order',
    redirect: '/order/serviceOrder',
    component: () => import('@/views/order/newIndex.vue'),
    children: [
      {
        path: 'studio',
        name: 'studio',
        component: () => import('@/views/order/components/studioOrderComplete.vue')
      },
      {
        path: 'codingPlanReorder',
        name: 'codingPlanReorder',
        component: () => import('@/views/order/components/codingPlanReorder.vue')
      }
    ]
  }
]

//创建路由实例
//单文件内联演示以 hash 模式运行（file:// 直接打开可用），生产构建默认行为不变
const singleFile = import.meta.env.VITE_SINGLE_FILE === 'true'
const router = createRouter({
  history: import.meta.env.VITE_MOMA_XA27 ? createWebHashHistory(import.meta.env.BASE_URL)
    : singleFile ? createWebHashHistory() : createWebHistory(import.meta.env.BASE_URL),
  routes: constantRoutes
})

router.beforeEach((to, from, next) => {
  // 根路径在部分底座会重定向至模型广场，租户演示统一从全局首页进入。
  if (router.hasRoute('workspace') && to.redirectedFrom?.path === '/' && to.name !== 'welcome') {
    return next({ name: 'welcome' })
  }
  if (import.meta.env.VITE_MOMA_XA27 && isTenantGlobalBrowseRoute(to.name)) {
    const { scope, workspaceId, projectId, project, ...query } = to.query
    if (scope !== 'space' || workspaceId !== undefined || projectId !== undefined || project !== undefined) {
      return next({ path: to.path, query: { ...query, scope: 'space' }, hash: to.hash })
    }
    return next()
  }
  if (to.query.projectId) {
    next()
    return
  }
  if (from.query.projectId) {
    next({
      ...to,
      query: { ...to.query, projectId: from.query.projectId, poolId: from.query.poolId }
    })
  } else {
    next()
  }
})

export { router }
