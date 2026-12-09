import test from 'node:test';
import assert from 'node:assert/strict';
import { LOGIN_BASE, editionSwitchLocation, loginLocation, loginReturn, loginDestination } from '../src/login-navigation.mjs';
import { cloudAdminRequest } from '../src/admin-v2/admin-client.mjs';
import { DEMO_BASE, PLANNING_BASE } from '../src/prototype-ui.mjs';
import { WORKBENCH_REQUIREMENTS_PATH } from '../src/workbench-requirements.mjs';
import { tenantXa27EditionBase, tenantXa27Location, tenantXa27MediaHref } from '../src/tenant-xa27-navigation.mjs';

test('both edition links preserve console views and rebase a validated login return address', () => {
  const tenant = '?page=experience&project=p&task=image';
  const admin = '#/admin-2/model-prices?service=s';
  assert.equal(editionSwitchLocation({search:tenant, hash:''}, PLANNING_BASE), DEMO_BASE + tenant);
  assert.equal(editionSwitchLocation({search:'', hash:admin}, DEMO_BASE), PLANNING_BASE + admin);
  assert.equal(editionSwitchLocation({search:'?page=unreleased&project=p', hash:''}, PLANNING_BASE), DEMO_BASE + '?page=home');
  const returnTo = encodeURIComponent(PLANNING_BASE + admin);
  const href = editionSwitchLocation({search:'', hash:'#/auth/login?returnTo=' + returnTo}, PLANNING_BASE);
  assert.equal(href, DEMO_BASE + '#/auth/login?returnTo=' + encodeURIComponent(DEMO_BASE + admin));
  assert.equal(editionSwitchLocation({search:'', hash:'#/auth/login?returnTo=https%3A%2F%2Felsewhere.test'}, DEMO_BASE),
    PLANNING_BASE + '#/auth/login');
});

test('only authorized workbench roles can return to the exact document URL', () => {
  for (const path of [WORKBENCH_REQUIREMENTS_PATH, WORKBENCH_REQUIREMENTS_PATH + '/2026-12-06']) {
    const hash = '#/auth/login?returnTo=' + encodeURIComponent(path);
    assert.equal(loginReturn(path), path);
    assert.equal(loginLocation(path), LOGIN_BASE + hash);
    assert.equal(editionSwitchLocation({ search: '', hash }, DEMO_BASE), PLANNING_BASE + hash);
    assert.equal(editionSwitchLocation({ search: '', hash }, PLANNING_BASE), DEMO_BASE + hash);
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
  for (const base of [PLANNING_BASE, DEMO_BASE]) {
    assert.equal(tenantXa27EditionBase(base + 'tenant/'), base);
    assert.equal(tenantXa27Location(base, ''), base + 'tenant/#/console/welcome');
    const details = new URL(tenantXa27Location(base, '?page=model-detail&model=model-a&project=project-b'), 'https://moma.invalid');
    assert.equal(details.pathname, base + 'tenant/');
    assert.equal(details.hash, '#/console/explore/modelSquare/modelSquareDetails?modelName=model-a&scope=project&workspaceId=project-b');
    assert.equal(tenantXa27Location(base, '?page=project-models&project=project-b'),
      base + 'tenant/#/console/project/project-b/settings?tab=models&scope=project&workspaceId=project-b');
    for (const task of ['image','video','voice']) {
      const media = new URL(tenantXa27MediaHref(base, task, 'project-b'), 'https://moma.invalid');
      assert.equal(media.pathname, base);
      assert.equal(media.searchParams.get('project'), 'project-b');
      assert.equal(tenantXa27Location(base, media.searchParams), null);
    }
    assert.equal(tenantXa27MediaHref(base, 'text', 'project-b'), null);
  }
});

test('unified login and edition switching preserve a valid XA tenant destination', () => {
  const target = LOGIN_BASE + 'tenant/#/console/experienceCenter?scope=project&workspaceId=p';
  assert.equal(loginDestination(target), target);
  assert.equal(loginDestination(target, {role:'平台管理员'}), LOGIN_BASE + '#/admin-2/dashboard');
  assert.equal(loginReturn(LOGIN_BASE + 'tenant/#/admin-2/dashboard'), '');
  assert.equal(loginReturn(LOGIN_BASE + 'tenant/../other'), '');
  const login = new URL(loginLocation(target), 'https://moma.invalid');
  const otherLogin = new URL(editionSwitchLocation(login), 'https://moma.invalid');
  assert.equal(new URLSearchParams(otherLogin.hash.split('?')[1]).get('returnTo'),
    PLANNING_BASE + 'tenant/#/console/experienceCenter?scope=project&workspaceId=p');
});

test('login rejects external, other-version, normalized traversal and recursive return addresses', () => {
  for (const value of ['https://other.test/', '//other.test/', LOGIN_BASE + '../other/', LOGIN_BASE + '\\evil', LOGIN_BASE + '#/auth/login', '/moma_5.11.0/']) {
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
