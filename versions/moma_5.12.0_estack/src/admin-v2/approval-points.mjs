export const adminApprovalPoints = [
  ['model-operations', '模型运营', '新增或变更连接、上游模型及成本价，维护模型服务、模型别名、广场卡片和基础资料', [
    ['模型接入 · 连接列表', 'providers-reference'], ['模型服务', 'listing-new'],
    ['模型别名', 'listing-new?tab=aliases'], ['模型广场 · 模型卡片', 'model-market'],
    ['基础资料 · 模型', 'model-templates'], ['基础资料 · 服务商', 'provider-materials'], ['基础资料 · 计费项', 'tariff-dictionary'],
  ]],
  ['platform-routing', '路由配置', '变更关联上游模型或故障转移策略、保存智能路由、变更模型路由和全局路由设置', [
    ['模型服务', 'listing-new'], ['智能路由', 'smart-routing'], ['模型路由', 'routes'], ['路由设置（全局）', 'global-routing'],
  ]],
  ['model-sale', '模型售卖', '发布模型刊例价、开售、停售、修改销售对象', [['模型售卖', 'model-prices']]],
  ['package-management', '套餐管理', '发布套餐、上架或重新上架、下架、删除套餐草稿、发布模型抵扣系数', [
    ['套餐管理', 'package-production'], ['模型抵扣系数', 'package-production?tab=factors'],
  ]],
  ['site-agreements', '协议管理', '保存并发布用户协议、隐私政策', [['协议管理', 'site-agreements']]],
  ['organization-permissions', '组织管理 · 组织及成员', '编辑单位资料、添加或移除单位管理员、变更部门与成员', [['组织管理', 'tenants']]],
  ['organization-grant', '组织管理 · 模型授权', '添加模型授权服务、移除授权、批量移除', [['组织管理', 'tenants']]],
  ['enterprise-price', '模型价格', '发布模型价格', [['模型价格', 'enterprise-model-prices']]],
  ['cross-model', '受理租户模型授权申请', '受理从租户控制台提交的组织模型授权申请', []],
  ['traffic-limits', '限流配置', '保存用户限流或模型限流配置', [['限流配置', 'traffic-limits']]],
  ['deployments', '模型部署与集群管理', '部署模型、编辑、停止、重启、扩缩容、回滚、重建实例、导入 YAML、删除及变更集群配置', [
    ['模型部署', 'deployments'], ['集群管理', 'clusters'],
  ]],
  ['site-settings', '站点配置', '保存基础配置、保存门户配置或保存并启用门户', [['站点配置', 'site-configuration']]],
  ['announcements', '公告管理', '确认发布、撤回公告', [['公告管理', 'announcements']]],
  ['admin-accounts', '后台账号', '变更角色、停用或启用账号', [['后台账号', 'admins']]],
  ['software-license', '软件授权', '填写或替换 License', [['软件授权', 'license']]],
  ['finance-adjustment', '订购与账单 · 财务处理', '确认出账、通过并执行调账、处理结算差异或确认结算', [
    ['账单', 'bills'], ['退款与调账', 'adjustments'], ['服务商对账与结算', 'settlement'],
  ]],
];

const businessPagesByPath = {
  '/announcements': 'announcements',
  '/deployment/license': 'license',
  '/site-agreements': 'site-agreements',
  '/site-brand': 'site-configuration',
  '/site-portal': 'site-configuration?tab=portal',
  '/traffic-limits': 'traffic-limits',
};

function withTarget(page, key, value, extra = {}) {
  const search = new URLSearchParams(extra);
  if (value) search.set(key, value);
  return search.size ? page + '?' + search : page;
}

function applicationSource(action) {
  if (!action) return null;
  if (action.type === 'adjustment') return 'adjustments';
  if (action.type === 'adminAccount') return 'admins';
  if (action.type === 'deploymentOperation') return 'deployments';
  if (action.type === 'saveGlobalRoutingParameters') return 'global-routing';
  if (action.type === 'saveComplexityRouting') return 'smart-routing';
  if (action.type === 'setModelAuthorizationScope') return withTarget('enterprise-model-prices', 'service', action.serviceId, { tab: 'scope' });
  if (action.type === 'tenantServiceSettings') return withTarget('tenants', 'enterprise', action.tenantId, { tab: 'models' });
  if (action.type === 'enterprise') return withTarget('tenants', 'enterprise', action.tenantId || action.ids?.tenant);
  const collection = action.type === 'batch' ? action.changes?.[0]?.collection : action.collection;
  const pages = { routes: 'routes', clusters: 'clusters', bills: 'bills', settlements: 'settlement', adjustments: 'adjustments' };
  return Object.hasOwn(pages, collection) ? pages[collection] : null;
}

function modelOperationSource(action, ruleId) {
  const { data = {}, operation = '', type } = action || {};
  const providerOperation = operation === 'provider' ? data.operation : type === 'providerOperation' ? operation : null;
  if (ruleId === 'platform-routing') {
    return withTarget('listing-new', 'service', data.serviceId, data.serviceId ? { tab: 'channels' } : {});
  }
  if (ruleId === 'model-sale') return 'model-prices';
  if (operation.startsWith('marketCard') || operation === 'marketReorder') return 'model-market';
  if (/^(?:tariff|billingItem)/.test(operation)) return 'tariff-dictionary';
  if (/^(?:template|modelTemplate|material)/.test(operation) || operation === 'modelClassificationSave') return 'model-templates';
  if (providerOperation && /^(?:create$|profile|catalogue)/.test(providerOperation)) return 'provider-materials';
  if (providerOperation || /^(?:channel|supplier|keyGroup|credential|publishSupply|unpublishSupply|listSupply|unlistSupply)/.test(operation)) {
    return withTarget('providers-reference', 'connection', data.endpointId || data.data?.endpointId);
  }
  return 'listing-new';
}

export function adminApprovalSource(record) {
  if (record.scope === 'cross') {
    return record.tenantId ? withTarget('tenants', 'enterprise', record.tenantId, { tab: 'models' }) : null;
  }
  const { path, body } = record.payload || {};
  if (!path || path === '/project-space-policy') return null;
  if (path === '/application/commands') return applicationSource(body?.action);
  if (path === '/model-operations/commands') return modelOperationSource(body?.action, record.ruleId);
  if (path === '/model-service-sales' || path === '/model-service-prices') {
    const page = path === '/model-service-sales' ? 'model-prices' : 'enterprise-model-prices';
    return withTarget(page, 'service', body?.serviceId, body?.action === 'scope' ? { tab: 'scope' } : {});
  }
  if (path === '/model-version-aliases') return 'listing-new?tab=aliases';
  if (path === '/model-services-new') {
    const editing = body?.action === 'save' && body.revision > 0;
    const changedFailover = JSON.stringify(record.before?.故障转移) !== JSON.stringify(record.after?.故障转移);
    const tab = record.ruleId === 'platform-routing' ? changedFailover ? 'failover' : 'channels' : null;
    return withTarget('listing-new', 'service', editing && body.id, editing && tab ? { tab } : {});
  }
  if (path === '/package-management/commands') {
    return body?.action?.operation === 'publishFactorRules' ? 'package-production?tab=factors' : 'package-production';
  }
  if (/^\/tenants\/[^/]+\/commands$/.test(path)) {
    return withTarget('tenants', 'enterprise', body?.tenantId, { tab:'organization' });
  }
  if (/^\/services\/[^/]+\/visibility$/.test(path)) return 'model-market';
  return Object.hasOwn(businessPagesByPath, path) ? businessPagesByPath[path] : null;
}
