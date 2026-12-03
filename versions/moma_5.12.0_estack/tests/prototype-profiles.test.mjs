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
