import test from 'node:test';
import assert from 'node:assert/strict';
import { adminBreadcrumbs } from '../src/admin-v2/breadcrumbs.mjs';
import { defaultTenantHref, tenantHref, tenantListHref } from '../src/admin-v2/access-control.mjs';
import { classificationHref } from '../src/admin-v2/model-classification.js';
import { adminSections, canAccessPage, commercialPage, isInfrastructurePage, pageFromHash, pageWorkspace, sections } from '../src/admin-v2/navigation.mjs';
const build = (page, query = '', names = {}) => adminBreadcrumbs(page, new URLSearchParams(query), names);
const labels = crumbs => crumbs.map(c => c.label);
const params = crumb => new URLSearchParams(crumb.href.split('?')[1]);

test('sidebar follows the operations and maintenance groups in order', () => {
  const menu = workspace => adminSections.filter(group => group.workspace === workspace)
    .map(group => group.direct ? group.items[0].label : [group.title, ...group.items.map(item => item.label)]);
  assert.deepEqual(menu('operations'), [
    '首页',
    ['运营分析', '用量数据', '用户数据'],
    ['模型运营', '模型接入', '模型服务', '模型链路', '模型广场', '基础资料'],
    ['商业运营', '模型售卖', '计费测试', '套餐管理', '套餐数据', '客户数据', '协议管理'],
    ['流量运营', '限流配置'],
    ['企业运营', '组织管理', '模型价格'],
    ['平台管理', '站点配置', '公告管理', '授权管理', '后台账号', '审计日志'],
    ['研发须知', '平台术语'],
  ]);
  assert.deepEqual(menu('maintenance'), [
    ['运行分析', '模型性能', '调用日志'],
    ['模型推理', '集群管理', '模型库', '模型部署', '基准测试', '推理后端', 'KV缓存', '模型文件'],
    ['网关管理', '模型路由', '路由设置（全局）'],
  ]);
  assert.equal(pageWorkspace('license'), 'operations');
  assert.equal(pageWorkspace('global-routing'), 'maintenance');
  assert.equal(canAccessPage('平台管理员', 'global-routing'), true);
  assert.equal(canAccessPage('运营人员', 'global-routing'), false);
  assert.equal(canAccessPage('运维人员', 'global-routing'), false);
});

test('platform announcement, account and audit pages keep their administrator-only routes', () => {
  const platform = sections.find(group => group.id === 'platform');
  for (const [itemId, route, label] of [
    ['announcements', 'announcements', '公告管理'], ['accounts', 'admins', '后台账号'], ['audit-logs', 'audit-logs', '审计日志'],
  ]) {
    assert.deepEqual(platform.items.find(item => item.id === itemId).children, [[route, label]]);
    assert.equal(pageFromHash('#/admin-2/' + route, '平台管理员'), route);
    assert.deepEqual(labels(build(route)), ['平台管理', label]);
    assert.equal(commercialPage(route), false);
    for (const commercial of [true, false]) {
      assert.equal(canAccessPage('平台管理员', route, { commercial }), true);
      assert.equal(canAccessPage('运营人员', route, { commercial }), false);
      assert.equal(canAccessPage('运维人员', route, { commercial }), false);
    }
  }
});

test('enterprise model price details return to the same list with filters and paging', () => {
  const route = 'enterprise-model-prices';
  assert.deepEqual(labels(build(route)), ['企业运营', '模型价格']);
  assert.deepEqual(build(route, 'q=GLM&page=3&size=50&service=example&tab=history'), [
    { label: '企业运营' },
    { label: '模型价格', href: '#/admin-2/enterprise-model-prices?q=GLM&page=3&size=50' },
    { label: '价格详情' },
  ]);
});

test('site agreements have a standalone commercial route unavailable in the public build', () => {
  const page = 'site-agreements';
  assert.equal(pageFromHash('#/admin-2/' + page, '平台管理员'), page);
  assert.deepEqual(labels(build(page)), ['商业运营', '协议管理']);
  assert.equal(commercialPage(page), true);
  assert.equal(canAccessPage('平台管理员', page, { commercial: false }), false);
  assert.equal(canAccessPage('平台管理员', page, { commercial: true }), false);
});

test('removed JSON views use the source page breadcrumbs', () => {
  const query = 'service=s1&tab=history&q=GLM&page=3';
  const suffix = '&resourceJson=1&resourceTarget=' + encodeURIComponent(JSON.stringify({ level: 'module' }));
  const base = build('model-prices', query, { model: 'GLM' });
  const rows = build('model-prices', query + suffix, { model: 'GLM' });
  assert.deepEqual(labels(rows), labels(base));
  const market = 'view=list&q=GLM&status=gray&page=2';
  assert.deepEqual(build('model-market', market + suffix), build('model-market', market));
});

test('channel detail entry preserves the list search and pagination in its breadcrumb', () => {
  const route = 'providers-reference';
  assert.equal(pageFromHash('#/admin-2/' + route, '运营人员'), route);
  assert.equal(canAccessPage('运营人员', route), true);
  assert.equal(canAccessPage('平台管理员', route), true);
  assert.equal(canAccessPage('运维人员', route), false);
  assert.deepEqual(labels(build(route)), ['模型运营', '模型接入', '连接列表']);
  const detail = build(route, 'q=GLM&page=2&size=20&connection=c1&tab=models&modelQ=glm-5', { connection: 'GLM 接入' });
  assert.deepEqual(labels(detail), ['模型运营', '模型接入', '连接列表', 'GLM 接入']);
  assert.equal(detail[2].href, '#/admin-2/' + route + '?q=GLM&page=2&size=20');
  assert.equal(build(route, 'connection=invalid').at(-1).label, '连接不存在');
});

test('supplier material drill-down preserves list filters', () => {
  const rows = build('provider-materials', 'provider=provider-moma&tab=profile&edit=1&q=MoMA&page=2&modelQ=GLM&modelPage=3', { provider: '中国移动 MoMA' });
  assert.deepEqual(labels(rows), ['模型运营', '基础资料', '服务商', '中国移动 MoMA']);
  assert.equal(params(rows[2]).get('q'), 'MoMA');
  assert.equal(params(rows[2]).get('page'), '2');
  for (const key of ['provider', 'tab', 'edit', 'modelQ', 'modelPage']) assert.equal(params(rows[2]).has(key), false);
  assert.deepEqual(labels(build('provider-materials', 'view=relations')), ['模型运营', '基础资料', '服务商', '批量导入供应关系']);
  const importing = build('provider-materials', 'provider=provider-moma&view=modelImport&modelQ=GLM', { provider: '中国移动 MoMA' });
  assert.equal(importing[3].href, '#/admin-2/provider-materials?provider=provider-moma&modelQ=GLM&tab=models');
});



test('author, series and tariff tabs are direct materials-management children in breadcrumbs', () => {
  for (const [kind, label] of [['authors', '模型作者'], ['series', '模型系列']]) {
    const [route, query] = classificationHref(kind).split('?');
    assert.equal(route, '#/admin-2/model-templates');
    assert.deepEqual(build('model-templates', query), [{ label: '模型运营' }, { label: '基础资料', href: route }, { label }]);
  }
  for (const [tab, label] of [['scenario', '计费项'], ['unit', '计费单位'], ['currency', '货币']]) {
    assert.deepEqual(build('tariff-dictionary', `tab=${tab}`), [{ label: '模型运营' }, { label: '基础资料', href: '#/admin-2/model-templates' }, { label }]);
  }
  for (const query of ['', 'tab=invalid', 'tab=constructor', 'tab=__proto__']) assert.deepEqual(labels(build('tariff-dictionary', query)), ['模型运营', '基础资料', '计费项']);
});


test('model library editor shows the current model name and keeps identity out of the list link', () => {
  const query = 'view=template&template=catalog-demo-kimi&returnModel=catalog-demo-kimi&q=Kimi&page=2';
  const rows = build('model-templates', query, { model: 'Kimi K3' });
  assert.deepEqual(labels(rows), ['模型运营', '基础资料', '模型', 'Kimi K3']);
  assert.equal(rows.at(-1).href, undefined);
  assert.equal(params(rows[2]).get('q'), 'Kimi');
  assert.equal(params(rows[2]).get('page'), '2');
  for (const key of ['view', 'template', 'returnModel']) assert.equal(params(rows[2]).has(key), false);
  assert.equal(build('model-templates', query, { model: '更新后的名称' }).at(-1).label, '更新后的名称');
  assert.equal(build('model-templates', query).at(-1).label, '模型资料不存在');
  assert.equal(build('model-templates', 'view=template').at(-1).label, '新建模型资料');
});

test('deployment list, detail and editor have explicit hierarchy and preserve filters', () => {
  const rows = build('deployments', 'deployment=d1&view=edit&tab=events&cluster=gpu&page=2', { deployment: '生产服务' });
  assert.deepEqual(labels(rows), ['模型推理', '模型部署', '生产服务', '更新部署配置']);
  assert.equal(params(rows[1]).get('cluster'), 'gpu');
  assert.equal(params(rows[1]).has('deployment'), false);
  assert.equal(params(rows[2]).get('deployment'), 'd1');
  assert.equal(params(rows[2]).has('view'), false);
  const create = build('deployments', 'view=create&catalogModel=example&from=catalog&catalogQuery=q%3Dtest');
  assert.deepEqual(labels(create), ['模型推理', '模型部署', '部署模型']);
  assert.equal(params(create[1]).size, 0);
  const playground = build('deployments', 'deployment=d1&view=playground&playgroundRoute=r1', { deployment: '生产服务' });
  assert.deepEqual(labels(playground), ['模型推理', '模型部署', '生产服务', 'Playground']);
  assert.equal(params(playground[2]).get('tab'), 'overview');
  assert.equal(params(playground[2]).has('playgroundRoute'), false);
  assert.equal(params(playground[1]).has('playgroundRoute'), false);
});

test('user and analytics detail breadcrumbs preserve their original list scope', () => {
  const enterprise = build('tenants', 'enterprise=t1&scenario=private&tab=members&q=企业', { enterprise: '某企业' });
  assert.equal(params(enterprise[1]).get('scenario'), 'private');
  assert.equal(params(enterprise[1]).has('enterprise'), false);
  assert.equal(params(enterprise[1]).get('view'), 'list');
  assert.deepEqual(labels(enterprise), ['企业运营', '组织管理']);
  const individual = build('tenants', 'personal=u1&status=active', { personal: '某用户' });
  assert.equal(params(individual[1]).get('status'), 'active');
  assert.equal(individual.at(-1).label, '某用户');
  const customer = build('customer-usage-detail', 'customer=t1&start=2026-10-01&end=2026-10-18', { customer: '某客户' });
  assert.ok(customer[1].href.startsWith('#/admin-2/user-analysis?'));
  assert.equal(params(customer[1]).get('customer'), null);
  assert.equal(params(customer[1]).get('start'), '2026-10-01');
});

test('section breadcrumbs open a real landing page and current pages remain plain text', () => {
  assert.deepEqual(build('dashboard'), [{ label: '首页' }]);
  assert.deepEqual(build('listing-new'), [{ label: '模型运营' }, { label: '模型服务' }]);
  assert.deepEqual(build('model-links'), [{ label: '模型运营' }, { label: '模型链路' }]);
  assert.equal(pageFromHash('#/admin-2/model-links', '运营人员'), 'model-links');
  assert.equal(canAccessPage('平台管理员', 'model-links'), true);
  assert.equal(canAccessPage('运营人员', 'model-links'), true);
  assert.equal(canAccessPage('运维人员', 'model-links'), false);
  assert.deepEqual(labels(build('logs')), ['运行分析', '调用日志']);
  assert.equal(build('logs')[0].href, '#/admin-2/model-performance');
  assert.deepEqual(labels(build('global-routing')), ['网关管理', '路由设置（全局）']);
  assert.deepEqual(build('license'), [{ label: '平台管理' }, { label: '授权管理' }]);
  assert.deepEqual(labels(build('model-prices', 'service=example')), ['商业运营', '模型售卖', '售卖详情']);
  assert.equal(build('tenants')[0].href, undefined);
  assert.deepEqual(labels(build('tenants')), ['企业运营', '组织管理']);
  assert.deepEqual(labels(build('tenants', 'scope=organization', { internal: true })), ['企业运营', '组织管理']);
  const organization = build('tenants','enterprise=test&tab=projects&q=bank&projectPage=2&projectQuery=help',{enterprise:'测试组织'});
  assert.equal(organization[1].href, '#/admin-2/tenants?q=bank&view=list');
  assert.deepEqual(labels(organization), ['企业运营', '组织管理']);
  assert.deepEqual(labels(build('tenants', 'enterprise=test&create=enterprise', { enterprise: '测试组织' })),
    ['企业运营', '组织管理', '测试组织', '新建组织']);
  assert.deepEqual(labels(build('tenants', 'enterprise=missing')), ['企业运营', '组织管理', '组织不存在']);
  assert.equal(build('deployments')[0].href, '#/admin-2/clusters');
  assert.deepEqual(labels(build('providers-health')), ['模型运营', '模型接入', '连接健康']);
  assert.deepEqual(labels(build('routes')), ['网关管理', '模型路由']);
});

test('enterprise project breadcrumbs link to the organization and its filtered project tab', () => {
  const projectNames = { project: '热线项目', projectTenant: { id: 'test', type: '企业', name: '测试组织' } };
  const query = 'tenant=test&project=p1&tab=members&projectQuery=help&projectPage=2&projectSize=40';
  const scopedProject = build('projects', query, projectNames);
  assert.deepEqual(scopedProject, [
    { label: '企业运营' },
    { label: '组织管理', href: '#/admin-2/tenants?view=list' },
    { label: '测试组织', href: '#/admin-2/tenants?enterprise=test' },
    { label: '项目', href: '#/admin-2/tenants?enterprise=test&tab=projects&projectQuery=help&projectPage=2&projectSize=40' },
    { label: '热线项目' },
  ]);
  const internal = build('projects', query, { ...projectNames, internal: true });
  assert.deepEqual(internal[1], { label: '组织管理' });
  assert.deepEqual(internal.slice(2), scopedProject.slice(2));
  const oldProjectLink = build('projects', 'tenant=test&project=p1&fromList=all&tab=keys&page=2', projectNames);
  assert.equal(oldProjectLink[3].href, '#/admin-2/tenants?enterprise=test&tab=projects&projectPage=2');
});

test('personal default and missing projects link only to available organization pages', () => {
  const personal = build('projects', 'tenant=person&project=p1', {
    project: '默认项目', projectTenant: { id: 'person', ownerId: 'account', type: '个人', name: '示例账号' },
  });
  assert.deepEqual(personal, [
    { label: '企业运营' },
    { label: '组织管理', href: '#/admin-2/tenants?view=list' },
    { label: '示例账号', href: '#/admin-2/tenants?personal=account' },
    { label: '默认项目' },
  ]);
  const missing = build('projects', 'tenant=missing&project=missing');
  assert.deepEqual(missing, [
    { label: '企业运营' },
    { label: '组织管理', href: '#/admin-2/tenants?view=list' },
    { label: '项目不存在' },
  ]);
});

test('organization management opens a default detail and honors explicit list and detail routes', () => {
  const enterprise = { id:'citic', type:'企业' };
  const other = { id:'broker', type:'企业' };
  const personal = { id:'person', ownerId:'account', type:'个人' };
  const entry = (organizations, query = '', preferredId) =>
    defaultTenantHref(organizations, new URLSearchParams(query), preferredId);
  assert.equal(entry([]), null);
  assert.equal(entry([enterprise]), '#/admin-2/tenants?enterprise=citic');
  assert.equal(entry([personal]), '#/admin-2/tenants?personal=account');
  assert.equal(entry([personal, enterprise, other]), '#/admin-2/tenants?enterprise=citic');
  assert.equal(entry([personal, enterprise, other], '', other.id), '#/admin-2/tenants?enterprise=broker');
  for (const query of ['view=list', 'q=bank', 'enterprise=broker&tab=projects', 'personal=account', 'create=enterprise']) {
    assert.equal(entry([enterprise], query), null);
  }
  const list = tenantListHref(new URLSearchParams('enterprise=citic&organizationView=audit&q=bank&page=2&projectQuery=project'));
  assert.equal(list, '#/admin-2/tenants?q=bank&page=2&view=list');
  assert.equal(tenantHref(personal, {}, new URLSearchParams(list.split('?')[1])), '#/admin-2/tenants?q=bank&page=2&personal=account');
});

test('retired model operations addresses resolve to the role workspace home', () => {
  for (const page of ['listing', 'providers', 'providers-new', 'model-costs', 'getting-started']) {
    assert.equal(pageFromHash('#/admin-2/' + page + '?q=GLM', '运营人员'), 'dashboard');
    assert.equal(pageFromHash('#/admin-2/' + page, '运维人员'), 'model-performance');
    assert.equal(canAccessPage('平台管理员', page), false);
  }
});

test('model performance is the maintenance home', () => {
  const page = 'model-performance';
  assert.deepEqual(labels(build(page)), ['运行分析', '模型性能']);
  assert.equal(build(page)[0].href, undefined);
  assert.equal(pageFromHash('#/admin-2/' + page, '运维人员'), page);
  assert.equal(canAccessPage('运维人员', page), true);
  assert.equal(canAccessPage('平台管理员', page), true);
  assert.equal(canAccessPage('运营人员', page), false);
});

test('cluster management is the first model inference entry and shares a navigation item across three tabs', () => {
  const group = sections.find(group => group.id === 'ops-model-service');
  assert.deepEqual(labels(build('ops-model-library')), ['模型推理', '模型库']);
  assert.deepEqual(group.items[0].children, [['clusters', '集群'], ['ops-nodes', '节点'], ['ops-gpus', 'GPU']]);
  for (const [id, label] of group.items[0].children) {
    const crumbs = build(id);
    assert.deepEqual(labels(crumbs), ['模型推理', '集群管理', label]);
    assert.equal(crumbs[1].href, id === 'clusters' ? undefined : '#/admin-2/clusters');
  }
  assert.equal(isInfrastructurePage('clusters'), false);
  assert.equal(isInfrastructurePage('ops-nodes'), true);
  assert.equal(isInfrastructurePage('ops-gpus'), true);
  assert.equal(sections.some(group => ['gpu-service', 'ops-resources'].includes(group.id)), false);
  for (const { children } of group.items) {
    for (const [id] of children) {
      assert.equal(pageFromHash('#/admin-2/' + id, '运维人员'), id);
      assert.equal(canAccessPage('运维人员', id), true);
      assert.equal(canAccessPage('平台管理员', id), true);
      assert.equal(canAccessPage('运营人员', id), false);
    }
  }
});

test('retired maintenance pages have neither navigation entries nor direct access', () => {
  for (const id of ['call-analysis', 'monitoring', 'alerts', 'incidents', 'sla',
    'limits', 'fallback', 'cache', 'releases',
    'ops-model-routes', 'ops-model-providers', 'gpu-ssh-keys', 'ops-cloud-credentials', 'artifacts', 'model-observability',
    'gpu-instances', 'gpu-instance-types', 'gpu-instance-templates', 'gpu-storage', 'gpu-storage-types']) {
    assert.equal(canAccessPage('平台管理员', id), false);
    assert.equal(pageFromHash('#/admin-2/' + id, '运维人员'), 'model-performance');
    assert.equal(pageFromHash('#/admin-2/' + id, '平台管理员'), 'dashboard');
  }
});

test('model operations is a navigation group, not a link to a sibling model-service page', () => {
  for (const page of ['providers-reference', 'listing-new', 'model-market', 'model-templates', 'tariff-dictionary', 'provider-materials']) {
    for (const query of ['', 'perspective=models', 'provider=p1&listQ=MoMA&listPage=2']) {
      assert.deepEqual(build(page, query)[0], { label: '模型运营' });
    }
  }
});




test('cost editing stays on the list and sale detail returns to its filtered list',()=>{
  const params=new URLSearchParams({q:'GLM',filterModel:'master-1',filterSupplier:'provider-1',filterStatus:'在售',page:'2',model:'service-context',service:'detail-service',edit:'1',tab:'sales'});
  const link=adminBreadcrumbs('model-prices',params).find(row=>row.href?.startsWith('#/admin-2/model-prices'));
  assert.ok(link);const back=new URLSearchParams(link.href.split('?')[1]);
  for(const key of ['q','filterModel','filterSupplier','filterStatus','page','model'])assert.equal(back.get(key),params.get(key));
  for(const key of ['service','edit','tab'])assert.equal(back.has(key),false);
});

test('customer data drill-down returns to the customer analysis date range', () => {
  const crumbs = build('customer-analysis-detail', 'customer=demo-7&source=history&mode=range&start=2026-11-15&end=2026-11-18');
  assert.deepEqual(labels(crumbs), ['商业运营', '客户数据', '客户详情']);
  assert.equal(crumbs[1].href, '#/admin-2/customer-analysis?mode=range&start=2026-11-15&end=2026-11-18');
});

test('channel detail entry preserves the list search and pagination in its breadcrumb', () => {
  const route = 'providers-reference';
  assert.equal(pageFromHash('#/admin-2/' + route, '运营人员'), route);
  assert.equal(canAccessPage('运营人员', route), true);
  assert.equal(canAccessPage('平台管理员', route), true);
  assert.equal(canAccessPage('运维人员', route), false);
  assert.deepEqual(labels(build(route)), ['模型运营', '模型接入', '连接列表']);
  const detail = build(route, 'q=GLM&page=2&size=20&connection=c1&tab=api-keys&keyGroup=example-group&modelQ=glm-5', { connection: 'GLM 接入' });
  assert.deepEqual(labels(detail), ['模型运营', '模型接入', '连接列表', 'GLM 接入']);
  assert.equal(detail[2].href, '#/admin-2/' + route + '?q=GLM&page=2&size=20');
  const costs = build(route, 'q=GLM&page=2&size=20&connection=c1&tab=model-costs', { connection: 'GLM 接入' });
  assert.deepEqual(costs, detail);
  assert.equal(build(route, 'connection=invalid').at(-1).label, '连接不存在');
});
