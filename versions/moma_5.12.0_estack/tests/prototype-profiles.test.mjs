import assert from 'node:assert/strict';
import test from 'node:test';
import { PRIVATE_SITE } from '../src/site-config.mjs';
import { adminMenuSections, canAccessPage, pageFromHash, sections } from '../src/admin-v2/navigation.mjs';
import { platformNavigation } from '../src/platform-navigation.mjs';
import { channelEnglish } from '../src/admin-v2/admin-english.mjs';

test('direct workbench routes enforce role and tenant boundaries', () => {
  for (const route of ['announcements', 'admins', 'approval-settings', 'audit-logs', 'global-routing', 'organization-members']) {
    assert.ok(canAccessPage('平台管理员', route), route);
    assert.ok(!canAccessPage('运营人员', route), route);
    assert.ok(!canAccessPage('运维人员', route), route);
  }
  assert.ok(!canAccessPage('运营人员', 'projects'));
  assert.ok(canAccessPage('运营人员', 'projects', undefined, new URLSearchParams('tenant=a')));
  assert.ok(!canAccessPage('运维人员', 'tenants'));
  assert.ok(!canAccessPage('运营人员', 'ops-model-library'));
  assert.ok(canAccessPage('运维人员', 'ops-model-library'));
  for (const role of ['平台管理员', '运营人员', '运维人员']) assert.ok(canAccessPage(role, 'approvals'), role);
  assert.ok(!canAccessPage('普通成员', 'approvals'));
  assert.equal(pageFromHash('#/admin-2/unknown', '运维人员'), 'model-performance');
  assert.equal(pageFromHash('#/admin-2/unknown', '运营人员'), 'dashboard');
});

test('workspace menus and direct access respect commercial and private-site restrictions', () => {
  const routes = mode => adminMenuSections('operations', mode)
    .flatMap(group => group.items.flatMap(item => item.children.map(([page]) => page)));
  const internal = routes('internal'), commercial = routes('commercial');
  for (const page of ['billing-test', 'model-prices', 'package-production', 'customer-analysis']) {
    assert.ok(commercial.includes(page) && !internal.includes(page), page);
    assert.ok(canAccessPage('运营人员', page, { commercial: true }), page);
    assert.ok(!canAccessPage('运营人员', page, { commercial: false }), page);
  }
  assert.ok(internal.includes('enterprise-model-prices') && !commercial.includes('enterprise-model-prices'));
  assert.ok(canAccessPage('运营人员', 'enterprise-model-prices', { commercial: false }));
  assert.ok(!canAccessPage('运营人员', 'organization-analysis', { commercial: true }));
  for (const page of ['site-agreements', 'site-configuration']) {
    assert.equal(canAccessPage('平台管理员', page, { commercial: true }), PRIVATE_SITE, page);
    assert.ok(!canAccessPage('运营人员', page), page);
  }
  assert.ok(!canAccessPage('平台管理员', 'site-agreements', { commercial: false }));
});

test('an authorized backend role opens its own workbench home in planning', () => {
  const options = { canAccessWorkbench: true };
  assert.deepEqual(platformNavigation('home', options).map(item => item.id), ['home', 'market', 'ranking', 'console']);
  assert.equal(platformNavigation('workbench', { ...options, workbenchRole: '平台管理员' }).at(-1).href,
    '/planning/#/admin-2/dashboard');
  assert.equal(platformNavigation('workbench', { ...options, workbenchRole: '运维人员' }).at(-1).href,
    '/planning/#/admin-2/model-performance');
  assert.equal(platformNavigation('console', { ...options, workbenchRole: '租户管理员' }).some(item => item.id === 'workbench'), false);
});

test('all navigation groups, items and tabs have English labels', () => {
  for (const group of sections) {
    const labels = [group.title, ...group.items.flatMap(item => [item.label, ...item.children.map(([, label]) => label)])];
    for (const label of labels) assert.doesNotMatch(channelEnglish(label), /\p{Script=Han}/u, label);
  }
});
