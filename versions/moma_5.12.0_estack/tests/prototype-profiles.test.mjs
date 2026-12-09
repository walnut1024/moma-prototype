import assert from 'node:assert/strict';
import test from 'node:test';
import { appBase } from '../src/prototype-ui.mjs';
import { workspaceStoragePrefix, infrastructureStoragePrefix } from '../src/workspace-storage.mjs';
import { PRIVATE_SITE } from '../src/site-config.mjs';
import { adminMenuSections, canAccessPage, pageFromHash } from '../src/admin-v2/navigation.mjs';
import { adminProjectRouteRedirect } from '../src/admin-v2/access-control.mjs';

const admin = '平台管理员';

test('planning keeps its entry and existing browser storage keys', () => {
  assert.equal(appBase, '/planning/');
  assert.equal(workspaceStoragePrefix, 'moma-5120-workspace-v2:');
  assert.equal(infrastructureStoragePrefix, 'moma-5.12.0-estack:');
});

test('enterprise model prices appear in the internal menu with operations access', () => {
  const route = 'enterprise-model-prices';
  const hash = '#/admin-2/' + route + '?service=example';
  const license = { commercial: false };
  const internal = adminMenuSections('operations', 'internal');
  const enterprise = internal.find(group => group.id === 'customers');
  assert.deepEqual(enterprise.items.find(item => item.id === route)?.children, [[route, '模型价格']]);
  const commercial = adminMenuSections('operations', 'commercial');
  assert(!commercial.some(group => group.items.some(item => item.id === route)));
  assert.equal(pageFromHash(hash, '运营人员'), route);
  assert(canAccessPage(admin, route, license));
  assert(canAccessPage('运营人员', route, license));
  assert(!canAccessPage('运维人员', route, license));
  assert(!canAccessPage('运营人员', 'model-prices', license));
});

test('enterprise project routes retain tenant detail and project scope', () => {
  const enterprise = { id: 'zqzh', type: '企业' };
  const redirect = (path, search) => adminProjectRouteRedirect(
    '#/admin-2/' + path, new URLSearchParams(search), () => enterprise,
 );
  assert.equal(redirect('tenants', 'enterprise=zqzh&tab=projects'), null);
  assert.equal(redirect('projects', 'tenant=zqzh&project=p1'), null);
  assert.equal(redirect('projects', 'tenant=zqzh'), '#/admin-2/tenants?enterprise=zqzh&tab=projects');
});

test('planning navigation and direct admin links enforce role checks', () => {
  const visible = () => adminMenuSections('operations', 'internal')
    .flatMap(group => group.items.map(item => item.children[0][0]));
  assert.equal(pageFromHash('#/admin-2/ops-model-library', admin), 'ops-model-library');
  assert(!canAccessPage('运营人员', 'ops-model-library'));
  assert(!visible().includes('projects'));
  assert(visible().includes('smart-routing'));
  assert.equal(pageFromHash('#/admin-2/smart-routing', admin), 'smart-routing');
  assert.equal(pageFromHash('#/admin-2/projects?tenant=zqzh&project=p1', admin), 'projects');
  assert.equal(pageFromHash('#/admin-2/model-operations-requirements', admin), 'dashboard');
});

test('billing test is a standalone commercial page', () => {
  const commerce = () => adminMenuSections('operations', 'commercial').find(group => group.id === 'commerce');
  assert.deepEqual(commerce().items[1].children, [['billing-test', '计费测试']]);
  assert(!adminMenuSections('operations', 'internal').some(group => group.id === 'commerce'));
  assert.equal(pageFromHash('#/admin-2/billing-test', admin), 'billing-test');
  assert(canAccessPage('运营人员', 'billing-test', { commercial: true }));
  assert(!canAccessPage(admin, 'billing-test', { commercial: false }));
  assert(!canAccessPage('运维人员', 'billing-test', { commercial: true }));
});

test('model call examples use the market route and leave materials navigation', () => {
  const hash = '#/admin-2/model-market?tab=api-call-examples';
  const materials = (mode) => adminMenuSections('operations', mode)
    .find(group => group.id === 'models').items.find(item => item.id === 'materials').children;
  for (const mode of ['internal', 'commercial']) {
    assert.deepEqual(materials(mode).at(-1), ['tariff-dictionary', '计费项']);
    assert(!materials(mode).some(([page]) => page === 'model-call-examples'));
  }
  for (const role of [admin, '运营人员']) {
    assert.equal(pageFromHash(hash, role), 'model-market');
    assert.equal(pageFromHash('#/admin-2/model-call-examples', role), 'dashboard');
  }
  assert(canAccessPage(admin, 'model-market'));
  assert(canAccessPage('运营人员', 'model-market'));
  assert(!canAccessPage('运维人员', 'model-market'));
});

test('customer data appears only in the commercial menu', () => {
  const navigation = adminMenuSections('operations', 'commercial');
  const groups = navigation.filter(group => group.items.some(item => item.id === 'customers-analysis'));
  assert.deepEqual(groups.map(group => group.id), ['commerce']);
  assert.deepEqual(groups[0].items.find(item => item.id === 'customers-analysis').children, [['customer-analysis', '客户数据']]);
  const internal = adminMenuSections('operations', 'internal');
  assert(!internal.some(group => group.items.some(item => item.id === 'customers-analysis')));
  for (const route of ['customer-analysis', 'customer-analysis-detail']) {
    assert.equal(pageFromHash(`#/admin-2/${route}`, admin), route);
    assert(canAccessPage('运营人员', route, { commercial: true }));
    assert(!canAccessPage('运营人员', route, { commercial: false }));
  }
});

test('site configuration is a planning page reserved for private-site platform administrators', () => {
  for (const mode of ['commercial', 'internal']) {
    const platform = adminMenuSections('operations', mode).find(group => group.id === 'platform');
    assert.deepEqual(platform.items[0].children, [['site-configuration', '站点配置']]);
  }
  assert.equal(pageFromHash('#/admin-2/site-configuration', admin), 'site-configuration');
  assert.equal(canAccessPage(admin, 'site-configuration'), PRIVATE_SITE);
  assert(!canAccessPage('运营人员', 'site-configuration'));
  assert(!canAccessPage('运维人员', 'site-configuration'));
});
