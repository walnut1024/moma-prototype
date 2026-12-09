import test from 'node:test';
import assert from 'node:assert/strict';
import { LOGIN_BASE, loginLocation, loginReturn, loginDestination } from '../src/login-navigation.mjs';
import { cloudAdminRequest } from '../src/admin-v2/admin-client.mjs';
import { WORKBENCH_REQUIREMENTS_PATH } from '../src/workbench-requirements.mjs';
import { tenantXa27Location, tenantXa27MediaHref } from '../src/tenant-xa27-navigation.mjs';

test('only authorized workbench roles can return to the exact document URL', () => {
  for (const path of [WORKBENCH_REQUIREMENTS_PATH, WORKBENCH_REQUIREMENTS_PATH + '/2026-12-06']) {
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

test('one login entry preserves a complete local return address, including order and detail parameters', () => {
  for (const source of [LOGIN_BASE + '?page=experience&project=p', LOGIN_BASE + '#/admin-2/listing-new?model=a', LOGIN_BASE + 'order/serviceOrder/?model=a',
    LOGIN_BASE + 'tenant/#/console/experienceCenter?scope=project&workspaceId=p']) {
    const url = new URL(loginLocation(source), 'https://moma.invalid');
    assert.equal(url.pathname, LOGIN_BASE);
    assert.equal(new URLSearchParams(url.hash.split('?')[1]).get('returnTo'), source);
  }
});

test('XA tenant routing preserves supported original destinations and the media host routes', () => {
  assert.equal(tenantXa27Location(''), LOGIN_BASE + 'tenant/#/console/welcome');
  const details = new URL(tenantXa27Location('?page=model-detail&model=model-a&project=project-b'), 'https://moma.invalid');
  assert.equal(details.pathname, LOGIN_BASE + 'tenant/');
  assert.equal(details.hash, '#/console/explore/modelSquare/modelSquareDetails?modelName=model-a&scope=project&workspaceId=project-b');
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

test('unified login preserves a valid XA tenant destination', () => {
  const target = LOGIN_BASE + 'tenant/#/console/experienceCenter?scope=project&workspaceId=p';
  assert.equal(loginDestination(target), target);
  assert.equal(loginDestination(target, {role:'平台管理员'}), LOGIN_BASE + '#/admin-2/dashboard');
  assert.equal(loginReturn(LOGIN_BASE + 'tenant/#/admin-2/dashboard'), '');
  assert.equal(loginReturn(LOGIN_BASE + 'tenant/../other'), '');
  const login = new URL(loginLocation(target), 'https://moma.invalid');
  assert.equal(new URLSearchParams(login.hash.split('?')[1]).get('returnTo'), target);
});

test('login rejects external, other-version, normalized traversal and recursive return addresses', () => {
  for (const value of ['https://other.test/', '//other.test/', LOGIN_BASE + '../other/', LOGIN_BASE + '\\evil', LOGIN_BASE + '#/auth/login', '/moma_5.11.0/', '/ui-modified/#/admin-2/dashboard']) {
    assert.equal(loginReturn(value), '');
    assert.equal(loginLocation(value), LOGIN_BASE + '#/auth/login');
  }
});

test('customers return to their source, and customer logins cannot enter an admin destination', () => {
  const source = LOGIN_BASE + '?page=model-detail&model=a';
  assert.equal(loginDestination(source), source);
  assert.equal(loginDestination(LOGIN_BASE + '#/admin-2/admins'), LOGIN_BASE + '?page=home');
  assert.equal(loginDestination(null), LOGIN_BASE + '?page=home');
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
