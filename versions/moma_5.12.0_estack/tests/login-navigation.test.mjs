import test from 'node:test';
import assert from 'node:assert/strict';
import { LOGIN_BASE, loginLocation, loginReturn, loginDestination } from '../src/login-navigation.mjs';
import { cloudAdminRequest } from '../src/admin-v2/admin-client.mjs';
import { WORKBENCH_REQUIREMENTS_PATH } from '../src/workbench-requirements.mjs';
import { isTenantGlobalBrowseRoute, showTenantSidebar, tenantXa27Location, tenantXa27MediaHref } from '../src/tenant-xa27-navigation.mjs';

test('the public catalogue and rankings stay full width after sign-in while project pages keep their navigation', () => {
  const tenant = { key: 'enterprise' };
  for (const name of ['modelSquareList', 'modelRanking']) {
    assert.equal(isTenantGlobalBrowseRoute(name), true, name);
    assert.equal(showTenantSidebar(name, null), false, name);
    assert.equal(showTenantSidebar(name, tenant), false, name);
  }
  assert.equal(isTenantGlobalBrowseRoute('welcome'), false);
  assert.equal(showTenantSidebar('tenantApprovals', tenant), false);
  for (const name of ['modelDetail', 'modelSquareDetails', 'welcome', 'workspace', 'tenantApprovalSettings']) {
    assert.equal(showTenantSidebar(name, null), false, name);
    assert.equal(showTenantSidebar(name, tenant), true, name);
  }
});

test('only authorized workbench roles can return to the exact document URL', () => {
  for (const suffix of ['', '/2026-12-06', '/v5.11.1', '/v5.11.2']) {
    const path = WORKBENCH_REQUIREMENTS_PATH + suffix;
    const hash = '#/auth/login?returnTo=' + encodeURIComponent(path);
    assert.equal(loginReturn(path), path);
    assert.equal(loginLocation(path), LOGIN_BASE + hash);
    for (const role of ['平台管理员', '运营人员']) assert.equal(loginDestination(path, { role }), path);
    assert.equal(loginDestination(path, { role: '运维人员' }), LOGIN_BASE + '#/admin-2/model-performance');
    assert.equal(loginDestination(path), LOGIN_BASE + '?page=home');
    for (const invalid of [path + '/extra', path + '?returnTo=/admin', path + '#模型接入', '//example.test' + path, '/api/v1/docs/model-operations']) {
      assert.equal(loginReturn(invalid), '');
    }
  }
});

test('XA tenant routing preserves supported project and media destinations', () => {
  const catalogue = tenantXa27Location('?page=model-ranking&project=p&period=week&scope=project');
  assert.equal(catalogue, LOGIN_BASE + 'tenant/#/console/explore/modelSquare/modelRanking?period=week&scope=project&workspaceId=p');
  assert.match(tenantXa27Location('?page=model-market'), /modelSquareList\?scope=space$/);
  assert.match(tenantXa27Location('?page=model-detail&model=abc&project=p'), /modelSquareDetails\?modelName=abc&scope=project&workspaceId=p$/);
  assert.equal(loginDestination(catalogue), catalogue);
  assert.equal(loginDestination(LOGIN_BASE + '#/admin-2/admins'), LOGIN_BASE + '?page=home');
  assert.equal(tenantXa27Location('?page=project-models&project=project-b'),
    LOGIN_BASE + 'tenant/#/console/project/project-b/settings?tab=models&scope=project&workspaceId=project-b');
  for (const task of ['image','video','voice']) {
    const media = new URL(tenantXa27MediaHref(task, 'project-b'), 'https://moma.invalid');
    assert.equal(media.pathname, LOGIN_BASE);
    assert.equal(media.searchParams.get('project'), 'project-b');
    assert.equal(tenantXa27Location(media.searchParams), null);
  }
  assert.equal(tenantXa27MediaHref('text', 'project-b'), null);
});

test('login rejects external, other-version, normalized traversal and recursive return addresses', () => {
  for (const value of ['https://other.test/', '//other.test/', LOGIN_BASE + '../other/', LOGIN_BASE + 'tenant/../other', LOGIN_BASE + 'tenant/#/admin-2/dashboard', LOGIN_BASE + '\\evil', LOGIN_BASE + '#/auth/login', '/moma_5.11.0/', '/ui-modified/#/admin-2/dashboard']) {
    assert.equal(loginReturn(value), '');
    assert.equal(loginLocation(value), LOGIN_BASE + '#/auth/login');
  }
});

test('backend identities land on an allowed home and only resume pages permitted by their role', () => {
  assert.equal(loginDestination('', {role:'平台管理员'}), LOGIN_BASE + '#/admin-2/dashboard');
  assert.equal(loginDestination('', {role:'运营人员'}), LOGIN_BASE + '#/admin-2/dashboard');
  assert.equal(loginDestination('', {role:'运维人员'}), LOGIN_BASE + '#/admin-2/model-performance');
  const source = LOGIN_BASE + '#/admin-2/listing-new?model=a';
  assert.equal(loginDestination(source, {role:'运营人员'}), source);
  assert.equal(loginDestination(source, {role:'运维人员'}), LOGIN_BASE + '#/admin-2/model-performance');
  assert.equal(loginDestination(LOGIN_BASE + '#/admin-2/call-analysis', {role:'运维人员'}), LOGIN_BASE + '#/admin-2/model-performance');
  assert.throws(() => loginDestination(source, {role:'普通成员'}), /没有可访问/);
});

test('expired module requests return to unified login while forbidden and login requests stay in place', async () => {
  const fetch = globalThis.fetch, location = globalThis.location;
  try {
    for (const [path,status,redirect] of [['/traffic-limits',401,true],['/audit-logs',401,true],['/package-management',401,true],['/model-operations',403,false],['/auth/sign-in',401,false]]) {
      const source = '#/admin-2/traffic-limits';
      globalThis.location = {pathname:LOGIN_BASE,search:'',hash:source};
      globalThis.fetch = async () => Response.json({error:{message:'denied'}},{status});
      await assert.rejects(cloudAdminRequest(path), error => error.status === status);
      assert.equal(globalThis.location.hash.startsWith('#/auth/login'),redirect,path + ':' + status);
      if (redirect) assert.equal(new URLSearchParams(globalThis.location.hash.split('?')[1]).get('returnTo'),LOGIN_BASE + source);
    }
  } finally {
    globalThis.fetch=fetch;
    if (location === undefined) delete globalThis.location; else globalThis.location=location;
  }
});
