import test from 'node:test';
import assert from 'node:assert/strict';
import { accountTraffic, effectiveTraffic, trafficAccounts, trafficProjects } from '../src/admin-v2/traffic-limits.js';
import { parseTrafficRate, trafficRateText } from '../src/admin-v2/traffic-rates.js';

const pair = rpm => ({ rpm, tpm: rpm * 1000 });

test('members of one tenant have independent limits and a user in two tenants appears once', () => {
  const state = {
    users: [{ id: 'alice' }, { id: 'bob' }],
    tenants: [{ id: 'company', type: '企业', ownerId: 'alice' }, { id: 'personal', type: '个人', ownerId: 'alice' }],
    memberships: [
      { id: 'member-a', userId: 'alice', tenantId: 'company', status: '正常' },
      { id: 'member-b', userId: 'bob', tenantId: 'company', status: '正常' },
    ],
    projects: [
      { id: 'private', tenantId: 'personal', ownerId: 'alice' },
      { id: 'shared', tenantId: 'company', memberRoles: { 'member-b': '项目成员' } },
      { id: 'other', tenantId: 'company', memberRoles: {} },
    ],
  };
  const [alice, bob] = trafficAccounts(state);
  assert.deepEqual(alice.tenants.map(row => row.id), ['company', 'personal']);
  assert.deepEqual(bob.tenants.map(row => row.id), ['company']);
  assert.deepEqual(trafficProjects(state, bob).map(row => row.id), ['shared']);
  const settings = { rules: [{ scope: 'account', objectId: alice.id, ...pair(10) }] };
  assert.equal(accountTraffic(settings, alice.id).limit.rpm, 10);
  assert.equal(accountTraffic(settings, bob.id).limit, null);
});

test('unread model limits do not imply an effective per-model limit', () => {
  const policy = { limit: pair(10), exceptions: [] };
  assert.equal(effectiveTraffic(undefined, policy, 'model-id').finalLimit, undefined);
  assert.deepEqual(effectiveTraffic(undefined, policy).finalLimit, policy.limit);
});

test('TPM uses millions in the form and stores exact positive whole tokens', () => {
  for (const [value, million] of [[1, '0.000001'], [200, '0.0002'], [3_000_000, '3'], [Number.MAX_SAFE_INTEGER, '9007199254.740991']]) {
    assert.equal(trafficRateText(value, 'tpm'), million);
    assert.equal(parseTrafficRate(million, 'tpm'), value);
  }
  assert.equal(trafficRateText(3_000_000_000, 'tpm', true), '3,000');
  assert.equal(trafficRateText(null, 'tpm', true), '—');
  for (const value of ['0', '-1', '0.0000001', '1e6', '9007199254.740992', '']) assert.equal(parseTrafficRate(value, 'tpm'), null);
  assert.equal(parseTrafficRate('3.5', 'rpm'), null);
});
