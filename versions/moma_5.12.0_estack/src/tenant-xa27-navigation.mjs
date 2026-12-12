import { appBase } from './prototype-ui.mjs';

const square = '/console/explore/modelSquare/';
const statistics = '/console/explore/statisticsCenter/';
const tenantRoutes = {
  home: '/console/welcome',
  'space-overview': '/console/welcome',
  projects: '/console/welcome',
  'my-projects': '/console/welcome',
  'model-market': square + 'modelSquareList',
  'model-detail': square + 'modelSquareDetails',
  'model-ranking': square + 'modelRanking',
  'tool-connection': '/console/explore/toolAccess',
  'token-calculator': '/console/tokenCalculator',
  'api-keys': '/console/apiKeyManage',
  'smart-route': '/console/smartRoute/smartRouteList',
  'usage-statistics': statistics + 'statisticsList',
  'call-logs': statistics + 'callLogs',
  'call-observation': statistics + 'callLogs',
  billing: '/console/orderManage/orderList',
  'model-order': '/order/serviceOrder',
  experience: '/console/experienceCenter',
};
const projectViews = {
  'project-overview': 'overview',
  'project-settings': 'settings',
  'project-models': 'settings',
  'project-logs': 'settings',
};
const mediaTasks = new Set(['image', 'video', 'voice']);

export function isTenantMarketplaceRoute(name) {
  return name === 'modelSquareList' || name === 'modelSquareDetails' || name === 'modelDetail';
}

export function isTenantGlobalBrowseRoute(name) {
  return isTenantMarketplaceRoute(name) || name === 'modelRanking';
}

export function tenantXa27MediaHref(task, projectId) {
  if (!mediaTasks.has(task)) return null;
  const params = new URLSearchParams({ page: 'experience', task });
  if (projectId) params.set('project', projectId);
  return appBase + '?' + params;
}

export function tenantXa27Location(search) {
  const params = new URLSearchParams(search);
  const page = params.get('page') || 'home';
  const task = params.get('task');
  if (page === 'experience' && mediaTasks.has(task)) return null;
  if (!Object.hasOwn(tenantRoutes, page) && !Object.hasOwn(projectViews, page)) return null;
  const project = params.get('project');
  const projectView = projectViews[page];
  const projectPath = project && '/console/project/' + encodeURIComponent(project) + '/';
  const path = projectView ? (projectPath ? projectPath + projectView : tenantRoutes.home)
    : page === 'api-keys' && projectPath ? projectPath + 'keys' : tenantRoutes[page];

  params.delete('page');
  params.delete('project');
  params.delete('task');
  if (page === 'model-detail' && params.has('model')) {
    params.set('modelName', params.get('model'));
    params.delete('model');
  }
  if (page === 'experience' && params.has('service')) {
    params.set('inferenceId', params.get('service'));
    params.delete('service');
  }
  if (page === 'project-settings' && params.has('view')) {
    params.set('tab', params.get('view'));
    params.delete('view');
  }
  if (page === 'project-models') params.set('tab', 'models');
  if (page === 'project-logs') params.set('tab', 'logs');
  if (page === 'model-market' || page === 'model-detail' || page === 'model-ranking') {
    params.delete('workspaceId');
    params.delete('projectId');
    params.set('scope', 'space');
  } else if (project) {
    params.set('scope', 'project');
    params.set('workspaceId', project);
  } else if (path.startsWith('/console/') && path !== tenantRoutes.home) {
    params.set('scope', 'space');
  }
  return appBase + 'tenant/#' + path + (params.size ? '?' + params : '');
}
