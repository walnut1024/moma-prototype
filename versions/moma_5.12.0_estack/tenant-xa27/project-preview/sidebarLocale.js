import i18n, { getQueryLocale, setLocale } from '@/i18n'

if (window.location.protocol === 'file:' && !getQueryLocale()) {
  const saved = localStorage.getItem('xa25-preview-language')
  if (saved === 'en-US' || saved === 'zh-CN') setLocale(saved, { persist: false })
}

const messages = {
  'zh-CN': {
    globalNav: '全局导航',
    projectNav: '项目空间导航',
    back: '返回控制台',
    allProjects: '全部项目空间',
    selectedProjects: '已选 {count} 个项目',
    filterProjects: '项目空间筛选',
    noFilterProjects: '暂无可访问的项目空间',
    done: '完成',
    globalOverview: '全局概览',
    globalOrders: '全局订购',
    systemManagement: '系统管理',
    organizationMembers: '组织及成员',
    globalKeys: '全局 API Key',
    globalUsage: '全局用量',
    globalLogs: '全局日志',
    globalRoutes: '全局路由',
    globalRanking: '全局排行',
    keys: 'API Key 管理',
    ranking: '模型排行',
    calculator: 'Token 计算器',
    console: '租户控制台',
    switchLanguage: '切换成 English',
    collapse: '收起左侧导航',
    expand: '展开左侧导航',
    projectManagement: '项目空间管理',
    currentProject: '当前项目空间：{name}',
    switchProject: '切换项目空间：{name}',
    noProjects: '暂无可访问项目'
  },
  'zh-HK': {
    globalNav: '全域導覽',
    projectNav: '項目空間導覽',
    back: '返回控制台',
    allProjects: '全部項目空間',
    selectedProjects: '已選 {count} 個項目',
    filterProjects: '項目空間篩選',
    noFilterProjects: '暫無可存取的項目空間',
    done: '完成',
    globalOverview: '全域概覽',
    globalOrders: '全域訂購',
    systemManagement: '系統管理',
    organizationMembers: '組織及成員',
    globalKeys: '全域 API Key',
    globalUsage: '全域用量',
    globalLogs: '全域日誌',
    globalRoutes: '全域路由',
    globalRanking: '全域排行',
    keys: 'API Key 管理',
    ranking: '模型排行',
    calculator: 'Token 計算器',
    console: '租戶控制台',
    switchLanguage: '切換成 English',
    collapse: '收起左側導覽',
    expand: '展開左側導覽',
    projectManagement: '項目空間管理',
    currentProject: '目前項目空間：{name}',
    switchProject: '切換項目空間：{name}',
    noProjects: '暫無可存取的項目'
  },
  'en-US': {
    globalNav: 'Global navigation',
    projectNav: 'Project navigation',
    back: 'Back to console',
    allProjects: 'All project spaces',
    selectedProjects: '{count} projects selected',
    filterProjects: 'Filter project spaces',
    noFilterProjects: 'No accessible project spaces',
    done: 'Done',
    globalOverview: 'Global overview',
    globalOrders: 'Global orders',
    systemManagement: 'System Management',
    organizationMembers: 'Organization and Members',
    globalKeys: 'Global API Keys',
    globalUsage: 'Global usage',
    globalLogs: 'Global logs',
    globalRoutes: 'Global routing',
    globalRanking: 'Global rankings',
    keys: 'API Key Management',
    ranking: 'Model rankings',
    calculator: 'Token calculator',
    console: 'Tenant Console',
    switchLanguage: 'Switch to 中文',
    collapse: 'Collapse navigation',
    expand: 'Expand navigation',
    projectManagement: 'Project Management',
    currentProject: 'Current project: {name}',
    switchProject: 'Switch project: {name}',
    noProjects: 'No accessible projects'
  }
}

for (const [locale, sidebar] of Object.entries(messages)) {
  i18n.global.mergeLocaleMessage(locale, { xaSidebar: sidebar })
}
