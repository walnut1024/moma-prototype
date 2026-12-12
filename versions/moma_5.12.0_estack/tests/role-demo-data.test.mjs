import assert from 'node:assert/strict';
import test from 'node:test';
import { ROLE_DEMOS, roleDemoWorkspace } from '../src/role-demo-data.mjs';
import { roleDemoPage } from '../src/role-demo-navigation.mjs';

const fixtureTime = Date.parse('2026-11-26T16:30:00Z');

test.beforeEach(t => {
  t.mock.method(Date, 'now', () => fixtureTime);
});

test('a member sees only their own project records and masked keys', () => {
  const workspace = roleDemoWorkspace('member');
  assert.equal(roleDemoPage(workspace, 'model-order'), 'home');
  assert.equal(roleDemoPage(workspace, 'projects'), 'home');
  for (const project of workspace.projects) {
    const tenant = roleDemoWorkspace('tenantAdmin', project.id);
    const admin = roleDemoWorkspace('projectAdmin', project.id);
    const member = roleDemoWorkspace('member', project.id);
    const name = ROLE_DEMOS.member.name;
    assert.deepEqual(admin.records, tenant.records);
    assert.deepEqual(admin.keys, tenant.keys);
    assert(tenant.records.some(row => row.user !== name));
    assert.deepEqual(member.records, tenant.records.filter(row => row.user === name));
    assert.deepEqual(member.keys, tenant.keys.filter(row => row.user === name));
    assert.deepEqual(member.people.map(row => row.name), [name]);
    assert(member.records.every(row => row.projectId === project.id));
    assert(member.keys.every(row => row.projectId === project.id && /^sk-demo-\*{5}.{4}$/.test(row.masked)));
  }
});
