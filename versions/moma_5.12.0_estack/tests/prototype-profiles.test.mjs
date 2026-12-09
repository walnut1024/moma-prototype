import assert from 'node:assert/strict';
import test from 'node:test';
import { DEMO_BASE, PLANNING_BASE, profileAllowsTenantPage, prototypeProfile } from '../src/prototype-ui.mjs';
import { adminMenuSections, canAccessPage, pageFromHash } from '../src/admin-v2/navigation.mjs';
import { adminProjectRouteRedirect } from '../src/admin-v2/access-control.mjs';

const demo = prototypeProfile(DEMO_BASE);
const planning = prototypeProfile(PLANNING_BASE);
const admin = '平台管理员';

test('both editions share model sales and retain separate browser storage', () => {
  assert.equal(demo.base, '/ui-modified/');
  assert.equal(planning.base, '/planning/');
  assert.equal(demo.storagePrefix, 'moma-5120-workspace-v2:ui-modified:');
  assert.notEqual(planning.storagePrefix, demo.storagePrefix);
  assert.equal(demo.features.graySales, false);
  assert.equal(planning.features.graySales, true);
  for (const profile of [demo, planning]) {
    const pages = adminMenuSections('operations', 'commercial', profile)
      .flatMap(group => group.items.flatMap(item => item.children.map(([id]) => id)));
    assert(pages.includes('model-prices'));
    assert(profileAllowsTenantPage(profile, 'experience'));
  }
  assert(!profileAllowsTenantPage(demo, 'unreleased-tenant-page'));
});

test('both editions offer enterprise model prices in the internal menu with operations access', () => {
  const route = 'enterprise-model-prices';
  const hash = '#/admin-2/' + route + '?service=example';
  const license = { commercial: false };
  for (const profile of [demo, planning]) {
    const internal = adminMenuSections('operations', 'internal', profile);
    const enterprise = internal.find(group => group.id === 'customers');
    assert.deepEqual(enterprise.items.find(item => item.id === route)?.children, [[route, '模型价格']]);
    const commercial = adminMenuSections('operations', 'commercial', profile);
    assert(!commercial.some(group => group.items.some(item => item.id === route)));
    assert.equal(pageFromHash(hash, '运营人员', profile), route);
  }
  assert(canAccessPage(admin, route, license));
  assert(canAccessPage('运营人员', route, license));
  assert(!canAccessPage('运维人员', route, license));
  assert(!canAccessPage('运营人员', 'model-prices', license));
});

test('demo retires enterprise project routes and planning and personal projects stay available', () => {
  const enterprise = { id: 'zqzh', type: '企业' };
  const personal = { id: 'personal-space', type: '个人', ownerId: 'user-1' };
  const redirect = (profile, path, search, tenant) => adminProjectRouteRedirect(
    '#/admin-2/' + path, new URLSearchParams(search), profile.features.enterpriseProjects, () => tenant,
  );

  assert.equal(demo.features.enterpriseProjects, false);
  assert.equal(planning.features.enterpriseProjects, true);
  assert(profileAllowsTenantPage(demo, 'projects'));
  assert.equal(redirect(demo, 'tenants', 'enterprise=zqzh&tab=projects&projectQuery=abc&projectPage=2&projectSize=20&q=中信', enterprise),
    '#/admin-2/tenants?enterprise=zqzh&q=%E4%B8%AD%E4%BF%A1');
  assert.equal(redirect(demo, 'tenants', 'tab=projects'), '#/admin-2/tenants?view=list');
  assert.equal(redirect(demo, 'tenants', 'enterprise=zqzh&tab=models', enterprise), null);
  assert.equal(redirect(demo, 'projects', '', enterprise), '#/admin-2/tenants?enterprise=zqzh');
  assert.equal(redirect(demo, 'projects', 'tenant=zqzh', enterprise), '#/admin-2/tenants?enterprise=zqzh');
  assert.equal(redirect(demo, 'projects', 'tenant=zqzh&project=p1&tab=keys', enterprise), '#/admin-2/tenants?enterprise=zqzh');
  assert.equal(redirect(demo, 'projects/details', 'tenant=zqzh&project=p1', enterprise), '#/admin-2/tenants?enterprise=zqzh');
  assert.equal(redirect(demo, 'projects', 'tenant=unknown&project=p1'), '#/admin-2/tenants?view=list');
  assert.equal(redirect(demo, 'projects', 'tenant=personal-space&project=p2', personal), null);
  assert.equal(redirect(demo, 'projects', 'tenant=personal-space', personal), '#/admin-2/tenants?personal=user-1');
  assert.equal(redirect(planning, 'tenants', 'enterprise=zqzh&tab=projects', enterprise), null);
  assert.equal(redirect(planning, 'projects', 'tenant=zqzh&project=p1', enterprise), null);
  assert.equal(redirect(planning, 'projects', 'tenant=zqzh', enterprise), '#/admin-2/tenants?enterprise=zqzh&tab=projects');
});

test('demo navigation and direct admin links use the release scope without changing role checks', () => {
  const visible = profile => adminMenuSections('operations', 'internal', profile)
    .flatMap(group => group.items.map(item => item.children[0][0]));
  assert.equal(pageFromHash('#/admin-2/projects', admin, demo), 'dashboard');
  assert.equal(pageFromHash('#/admin-2/ops-model-library', admin, demo), 'dashboard');
  assert.equal(pageFromHash('#/admin-2/ops-model-library', admin, planning), 'ops-model-library');
  assert(!canAccessPage('运营人员', 'ops-model-library'));
  for (const profile of [demo, planning]) {
    assert(!visible(profile).includes('projects'));
    assert(visible(profile).includes('smart-routing'));
    assert.equal(pageFromHash('#/admin-2/smart-routing', admin, profile), 'smart-routing');
    assert.equal(pageFromHash('#/admin-2/projects?tenant=zqzh&project=p1', admin, profile), 'projects');
    assert.equal(pageFromHash('#/admin-2/model-operations-requirements', admin, profile), 'dashboard');
  }
});

test('billing test is a standalone commercial page in planning only', () => {
  const commerce = profile => adminMenuSections('operations', 'commercial', profile).find(group => group.id === 'commerce');
  assert.deepEqual(commerce(planning).items[1].children, [['billing-test', '计费测试']]);
  assert(!commerce(demo).items.some(item => item.id === 'billing-test'));
  assert(!adminMenuSections('operations', 'internal', planning).some(group => group.id === 'commerce'));
  const hash = '#/admin-2/billing-test';
  assert.equal(pageFromHash(hash, admin, planning), 'billing-test');
  assert.equal(pageFromHash(hash, admin, demo), 'dashboard');
  assert(canAccessPage('运营人员', 'billing-test', { commercial: true }));
  assert(!canAccessPage(admin, 'billing-test', { commercial: false }));
  assert(!canAccessPage('运维人员', 'billing-test', { commercial: true }));
});

test('model call examples use the market route and leave materials navigation', () => {
  const hash = '#/admin-2/model-market?tab=api-call-examples';
  const materials = (profile, mode) => adminMenuSections('operations', mode, profile)
    .find(group => group.id === 'models').items.find(item => item.id === 'materials').children;
  for (const profile of [planning, demo]) {
    for (const mode of ['internal', 'commercial']) {
      assert.deepEqual(materials(profile, mode).at(-1), ['tariff-dictionary', '计费项']);
      assert(!materials(profile, mode).some(([page]) => page === 'model-call-examples'));
    }
    for (const role of [admin, '运营人员']) {
      assert.equal(pageFromHash(hash, role, profile), 'model-market');
      assert.equal(pageFromHash('#/admin-2/model-call-examples', role, profile), 'dashboard');
    }
  }
  assert(canAccessPage(admin, 'model-market'));
  assert(canAccessPage('运营人员', 'model-market'));
  assert(!canAccessPage('运维人员', 'model-market'));
});

test('both editions show customer data only in the commercial menu', () => {
  for (const profile of [demo, planning]) {
    const navigation = adminMenuSections('operations', 'commercial', profile);
    const groups = navigation.filter(group => group.items.some(item => item.id === 'customers-analysis'));
    assert.deepEqual(groups.map(group => group.id), ['commerce']);
    assert.deepEqual(groups[0].items.find(item => item.id === 'customers-analysis').children, [['customer-analysis', '客户数据']]);
    const internal = adminMenuSections('operations', 'internal', profile);
    assert(!internal.some(group => group.items.some(item => item.id === 'customers-analysis')));
    for (const route of ['customer-analysis', 'customer-analysis-detail']) {
      assert.equal(pageFromHash(`#/admin-2/${route}`, admin, profile), route);
      assert(canAccessPage('运营人员', route, { commercial: true }));
      assert(!canAccessPage('运营人员', route, { commercial: false }));
    }
  }
});

test('site settings are under platform management in demo and unavailable in planning', () => {
  const siteSettings = (profile, mode) => adminMenuSections('operations', mode, profile)
    .find(group => group.id === 'platform')?.items.find(item => item.id === 'site-configuration');
  for (const mode of ['commercial', 'internal']) {
    assert.deepEqual(siteSettings(demo, mode)?.children, [['site-configuration', '站点配置']]);
    assert.equal(siteSettings(planning, mode), undefined);
  }
  const hash = '#/admin-2/site-configuration';
  assert.equal(pageFromHash(hash, admin, demo), 'site-configuration');
  assert.equal(pageFromHash(hash, admin, planning), 'dashboard');
});
