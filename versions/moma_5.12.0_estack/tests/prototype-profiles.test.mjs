import assert from 'node:assert/strict';
import test from 'node:test';
import { DEMO_BASE, PLANNING_BASE, profileAllowsTenantPage, prototypeProfile } from '../src/prototype-ui.mjs';
import { adminMenuSections, canAccessPage, pageFromHash } from '../src/admin-v2/navigation.mjs';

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

test('demo navigation and direct admin links use the release scope without changing role checks', () => {
  const visible = profile => adminMenuSections('operations', 'internal', profile)
    .flatMap(group => group.items.map(item => item.children[0][0]));
  assert(visible(planning).includes('projects'));
  assert(!visible(demo).includes('projects'));
  assert.equal(pageFromHash('#/admin-2/projects', admin, demo), 'dashboard');
  assert.equal(pageFromHash('#/admin-2/projects?tenant=zqzh', admin, demo), 'projects');
  assert.equal(pageFromHash('#/admin-2/ops-model-library', admin, demo), 'dashboard');
  assert.equal(pageFromHash('#/admin-2/ops-model-library', admin, planning), 'ops-model-library');
  assert(!canAccessPage('运营人员', 'ops-model-library'));
  for (const profile of [demo, planning]) {
    assert.equal(pageFromHash('#/admin-2/model-operations-requirements', admin, profile), 'dashboard');
  }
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
      assert(!canAccessPage(admin, route, { commercial: false }));
    }
  }
});
