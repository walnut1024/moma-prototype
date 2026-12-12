import { withAdminSession } from './admin-session-fixture.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { isResourceId } from '../src/resource-id.mjs';
import { createAdminSeed as baseCreateAdminSeed, commitAdminState, persistModelAction, parseAdminState as baseParseAdminState } from '../src/admin-v2/store.js';
import { providerApiKeysDraft, maskProviderApiKey, providerApiKeyRows, connectionFingerprint } from '../src/admin-v2/provider-management.js';

const first = 'sk-test-only-provider-key-0001', second = 'sk-test-only-provider-key-0002', third = 'sk-test-only-provider-key-0003';
const action = (values, objectId = 'provider-moma') => ({ type: 'modelOperations', operation: 'provider', data: { operation: 'addApiKeys', objectId, values } });

test('batch keys persist atomically in primary/backup order using only masked metadata', async () => {
  const seed = createAdminSeed(), before = JSON.stringify(seed);
  const draft = await providerApiKeysDraft([` ${first} `, '', second]);
  assert.equal(draft.apiKeys[0].maskedKey, 'sk-t••••••••0001');
  assert.equal(maskProviderApiKey('short'), '••••••••');
  assert.deepEqual(await providerApiKeysDraft([first, second]), draft);
  let saved;
  const storage = { getItem: () => saved || before, setItem: (_, value) => { saved = value; } };
  let state = persistModelAction(seed, action(draft), storage);
  const initial = state.providers.find(p => p.id === 'provider-moma').apiKeys;
  assert.equal(initial.length, 2);
  state = persistModelAction(state, action(await providerApiKeysDraft([third])), storage);
  const restored = parseAdminState(saved), keys = restored.providers.find(p => p.id === 'provider-moma').apiKeys;
  assert.equal(keys.length, 3);
  assert.deepEqual(keys.slice(0, 2), initial);
  assert.equal(new Set(keys.map(k => k.id)).size, 3);
  assert.ok(keys.every(key => isResourceId(key.id, 'credential')));
  assert.deepEqual(keys.map(k => k.maskedKey), ['sk-t••••••••0001', 'sk-t••••••••0002', 'sk-t••••••••0003']);
  assert.ok(keys.every(k => /^[a-f0-9]{64}$/.test(k.fingerprint)));
  for (const secret of [first, second, third]) assert.ok(!saved.includes(secret));
  for (const collection of ['endpoints', 'modelSupplies', 'supplyPrices', 'modelSalePrices', 'apiKeys']) assert.deepEqual(state[collection], seed[collection]);
  assert.equal(JSON.stringify(seed), before);
  const provider = restored.providers.find(p => p.id === 'provider-moma');
  const edited = commitAdminState(restored, { type: 'modelOperations', operation: 'provider', data: { operation: 'profile', objectId: provider.id, values: { ...provider, contact: '客户经理' } } });
  assert.deepEqual(edited.providers.find(p => p.id === provider.id).apiKeys, keys);
});

test('duplicates within the batch or supplier reject the entire save; other suppliers stay independent', async () => {
  await assert.rejects(providerApiKeysDraft([first, ` ${first} `]), /相同的 API 密钥/);
  const draft = await providerApiKeysDraft([first]);
  const state = commitAdminState(createAdminSeed(), action(draft)), before = JSON.stringify(state);
  assert.throws(() => commitAdminState(state, action(draft)), /相同的 API 密钥/);
  assert.throws(() => commitAdminState(state, action({ apiKeys: [...draft.apiKeys, ...draft.apiKeys] })), /相同的 API 密钥/);
  assert.throws(() => commitAdminState(state, action(draft, 'missing')), /服务商不存在/);
  const other = state.providers.find(p => p.id !== 'provider-moma');
  const next = commitAdminState(state, action(draft, other.id));
  assert.equal(next.providers.find(p => p.id === other.id).apiKeys.length, 1);
  const mixed = await providerApiKeysDraft([second, first]);
  assert.throws(() => commitAdminState(state, action(mixed)), /相同的 API 密钥/);
  assert.equal(JSON.stringify(state), before);
});

test('invalid input and malformed or unmasked batch payloads never commit', async () => {
  for (const value of ['short', 'sk-key with spaces', 'sk-key\nnew-line', '密钥密钥密钥密钥密钥密钥', 'a'.repeat(513)]) await assert.rejects(providerApiKeysDraft([first, value]), /第 2 条 API 密钥/);
  for (const values of [[], ['', '  ']]) await assert.rejects(providerApiKeysDraft(values), /至少输入/);
  const state = createAdminSeed(), before = JSON.stringify(state), draft = await providerApiKeysDraft([first]);
  for (const values of [{}, { apiKeys: [] }, { apiKeys: [null] }, { apiKeys: [...draft.apiKeys, { ...draft.apiKeys[0], maskedKey: first }] }, { apiKeys: [{ ...draft.apiKeys[0], fingerprint: '' }] }]) assert.throws(() => commitAdminState(state, action(values)), /配置无效/);
  assert.equal(JSON.stringify(state), before);
});

test('legacy pools above the limit keep their keys and allow deleting one', async () => {
  const state = createAdminSeed();
  const provider = state.providers.find(row => row.id === 'provider-moma');
  const inputs = Array.from({length:6}, (_, index) => `sk-test-only-legacy-limit-${index}`);
  const {apiKeys} = await providerApiKeysDraft(inputs);
  provider.apiKeys = apiKeys.map((key, index) => ({...key, id:`legacy-key-${index}`, name:`历史密钥 ${index}`}));
  const extra = await providerApiKeysDraft([first]);
  assert.throws(() => commitAdminState(state, action(extra)), /最多配置 5 把/);
  const [remove, ...keep] = provider.apiKeys;
  const saved = commitAdminState(state, {
    type:'modelOperations', operation:'provider', data:{operation:'deleteApiKey', objectId:provider.id,
      values:{keyId:remove.id, expectedFingerprint:remove.fingerprint, confirmed:true}},
  });
  assert.deepEqual(saved.providers.find(row => row.id === provider.id).apiKeys, keep);
  assert.equal(provider.apiKeys.length, 6);
});

test('batch saves retain role, revision and failed-storage protections', async () => {
  const state = createAdminSeed(), before = JSON.stringify(state), add = action(await providerApiKeysDraft([first, second]));
  assert.throws(() => commitAdminState({ ...state, currentRole: '运维人员' }, add), /无权/);
  assert.throws(() => persistModelAction(state, add, { getItem: () => JSON.stringify({ ...state, revision: state.revision + 1 }), setItem: () => assert.fail('must not write') }), /数据已变化/);
  assert.throws(() => persistModelAction(state, add, { getItem: () => before, setItem: () => { throw new Error('quota'); } }), /quota/);
  assert.equal(JSON.stringify(state), before);
});

function createAdminSeed(...args) { return withAdminSession(baseCreateAdminSeed(...args)); }
function parseAdminState(...args) { return withAdminSession(baseParseAdminState(...args)); }

const secrets = ['local-prototype-key-alpha-0001', 'local-prototype-key-beta-0002'];
const op = (state, operation, values, providerId = 'provider-moma') => commitAdminState(state, { type: 'modelOperations', operation: 'provider', data: { operation, objectId: providerId, values } });
const providerOf = state => state.providers.find(item => item.id === 'provider-moma');
async function fixture() {
  const state = op(createAdminSeed(), 'addApiKeys', await providerApiKeysDraft(secrets));
  const provider = providerOf(state), key = provider.apiKeys[0];
  const endpoint = state.endpoints.find(item => item.providerId === provider.id);
  endpoint.apiKeys = [{ ...key }]; endpoint.status = '运行中'; endpoint.credentialRef = 'env:EXISTING_KEY';
  endpoint.connectionTest = { result: '通过', fingerprint: connectionFingerprint(endpoint) };
  const second = { ...structuredClone(endpoint), id: 'second-key-endpoint', apiKeys: [{ ...key, id: 'second-key-record' }] };
  state.endpoints.push(second);
  for (const ep of [endpoint, second]) state.modelSupplies.push({ ...structuredClone(state.modelSupplies[0]), id: 'key-supply-' + ep.id, endpointId: ep.id, status: '已启用', validationStatus: '通过' });
  return { state, provider, key, endpoints: [endpoint, second], input: { keyId: key.id, expectedFingerprint: key.fingerprint } };
}

test('shared key deletion requires confirmation and clears only the listed references', async () => {
  const { state, provider, key, endpoints, input } = await fixture();
  const before = structuredClone(state);
  const rows = providerApiKeyRows(state, provider);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].endpoints.length, 2);
  assert.equal(rows[0].apiKey.id, key.id);
  assert.notEqual(rows[0].apiKey.id, rows[1].apiKey.id);
  assert.ok(rows.every(row => !Object.hasOwn(row.apiKey, 'name')));
  assert.throws(() => op(state, 'deleteApiKey', input), /确认/);
  assert.throws(() => op(state, 'deleteApiKey', { ...input, confirmed: true, expectedFingerprint: 'stale' }), /已变化/);
  assert.throws(() => op(state, 'deleteApiKey', { ...input, confirmed: true }, 'provider-self'), /已变化|不存在/);
  assert.deepEqual(state, before);
  const next = op(state, 'deleteApiKey', { ...input, confirmed: true });
  assert.deepEqual(providerOf(next).apiKeys, [provider.apiKeys[1]]);
  assert.equal(providerApiKeyRows(next, providerOf(next)).length, 1);
  for (const endpoint of endpoints) {
    const changed = next.endpoints.find(item => item.id === endpoint.id);
    assert.deepEqual(changed.apiKeys, []);
    assert.equal(changed.credentialRef, endpoint.credentialRef);
    assert.equal(changed.id, endpoint.id);
  }
  assert.equal(next.endpoints.length, state.endpoints.length);
  assert.equal(next.modelSupplies.length, state.modelSupplies.length);
});
