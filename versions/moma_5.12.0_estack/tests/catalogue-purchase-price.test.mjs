import { withAdminSession } from './admin-session-fixture.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { createAdminSeed as baseCreateAdminSeed, commitAdminState, persistModelAction } from '../src/admin-v2/store.js';
import { cataloguePriceDraft, cataloguePurchasePrice, normalizeCataloguePrice, catalogueMoneyDisplay } from '../src/admin-v2/provider-catalogue-pricing.js';
import { providerCataloguePrice } from '../src/admin-v2/moma-catalogue-prices.js';
import { canonicalMomaScenarios } from '../src/admin-v2/moma-billing-items.js';

const modelId = 'Purchase-Editable';
const row = { name: '输入 Token', unit: '百万 Token', currency: 'CNY', listPrice: '4' };
const draft = { protocol: 'OpenAI', apiUrl: 'https://catalogue.example.invalid/v1/chat/completions', modelId, modelType: 'text', channelName: '国内连接', modelName: '模型显示名称', discountFactor: '0.8', scenarios: [row, { ...row, name: '输出 Token', purchasePrice: '2.9' }, { ...row, name: '缓存读取 Token', purchasePrice: '0' }] };
const action = (operation, values) => ({ type: 'modelOperations', operation: 'provider', data: { operation, objectId: 'provider-moma', values } });
const quote = state => providerCataloguePrice(state.providers.find(item => item.id === 'provider-moma'), modelId);
const effective = entry => entry.scenarios.map(item => cataloguePurchasePrice(item.listPrice, entry.discountFactor, item.purchasePrice));

test('platform cost maintenance changes only cost overrides and retains supplier prices, discount, identity and history', () => {
  const state = commitAdminState(createAdminSeed(), action('catalogueAdd', draft)), before = structuredClone(state), current = quote(state);
  const scenarios = cataloguePriceDraft(current).scenarios.map(item => ({ ...item, listPrice: '999', purchasePrice: '1.234567' }));
  const next = commitAdminState(state, action('catalogueCost', { modelId, discountFactor: '0.1', scenarios }));
  assert.equal(quote(next).discountFactor, current.discountFactor);
  assert.deepEqual(quote(next).scenarios, current.scenarios.map(item => ({ ...item, purchasePrice: 1234567 })));
  assert.deepEqual(effective(quote(next)), [1234567, 1234567, 1234567]);
  assert.equal(next.audits[0].action, '修改采购价');
  for (const key of ['models', 'modelSupplies', 'supplyPrices', 'modelSalePrices', 'endpoints', 'routes', 'serviceRoutes']) assert.deepEqual(next[key], state[key]);
  assert.deepEqual(state, before);
});

test('clearing a platform-cost override restores calculation while zero remains an explicit manual value', () => {
  const state = commitAdminState(createAdminSeed(), action('catalogueAdd', draft));
  const scenarios = cataloguePriceDraft(quote(state)).scenarios.map((item, index) => ({ ...item, purchasePrice: index ? '0' : '' }));
  const next = commitAdminState(state, action('catalogueCost', { modelId, scenarios }));
  assert.deepEqual(effective(quote(next)), [3200000, 0, 0]);
  assert.equal(Object.hasOwn(quote(next).scenarios[0], 'purchasePrice'), false);
  const discounted = commitAdminState(next, action('catalogueDiscount', { modelId, discountFactor: '0.5' }));
  assert.deepEqual(effective(quote(discounted)), [2000000, 0, 0]);
});

test('stale or malformed platform cost rows reject atomically without changing the supplier directory', () => {
  const state = commitAdminState(createAdminSeed(), action('catalogueAdd', draft)), before = structuredClone(state);
  const rows = cataloguePriceDraft(quote(state)).scenarios;
  for (const scenarios of [null, rows.slice(1), [rows[0], rows[0], rows[2]], [null, ...rows.slice(1)], rows.map((item, index) => index ? item : { ...item, unit: '千次' }), rows.map(item => ({ ...item, purchasePrice: '-1' }))]) assert.throws(() => commitAdminState(state, action('catalogueCost', { modelId, scenarios })));
  assert.deepEqual(state, before);
});

test('platform-cost edits keep operator permissions, concurrent revision and failed-storage protection', () => {
  const state = commitAdminState(createAdminSeed(), action('catalogueAdd', draft));
  const edit = action('catalogueCost', { modelId, scenarios: cataloguePriceDraft(quote(state)).scenarios.map(item => ({ ...item, purchasePrice: '2' })) });
  const before = JSON.stringify(state);
  assert.throws(() => commitAdminState({ ...state, currentRole: '运维人员' }, edit), /无权/);
  assert.throws(() => persistModelAction(state, edit, { getItem: () => JSON.stringify({ ...state, revision: state.revision + 1 }), setItem: () => assert.fail('must not write') }), /数据已变化/);
  assert.throws(() => persistModelAction(state, edit, { getItem: () => before, setItem: () => { throw new Error('quota'); } }), /quota/);
  assert.equal(JSON.stringify(state), before);
});

test('canonical billing labels preserve conflicting manual prices and distinguish manual from automatic rows', () => {
  const base = { unit: '百万 Token', currency: 'CNY', listPrice: 4000000 };
  const modes = [{ ...base, name: '输出 Token（思考）', purchasePrice: 2 }, { ...base, name: '输出 Token（非思考）', purchasePrice: 3 }];
  assert.deepEqual(canonicalMomaScenarios(modes), modes);
  assert.equal(canonicalMomaScenarios(modes.map(item => ({ ...item, purchasePrice: 2 }))).length, 1);
  const mixed = [{ ...base, name: '输出 Token（思考）' }, { ...base, name: '输出 Token（非思考）', purchasePrice: 4000000 }];
  assert.deepEqual(canonicalMomaScenarios(mixed), mixed);
  const conditions = [{ ...base, name: '输入 Token', condition: '自营按量·移动云；输入tokens', purchasePrice: 1 }, { ...base, name: '输入 Token', condition: '合作按量；输入', purchasePrice: 2 }];
  assert.deepEqual(canonicalMomaScenarios(conditions), conditions);
});

function createAdminSeed(...args) { return withAdminSession(baseCreateAdminSeed(...args)); }

test('different prices, currencies, units and unrecognized custom conditions never disappear during deduplication', () => {
  const sample={name:'自定义',unit:'百万 Token',currency:'CNY',listPrice:1,condition:'上下文自定义'};
  assert.equal(canonicalMomaScenarios([sample,{...sample,currency:'USD'},{...sample,unit:'张'},{...sample,listPrice:2},{...sample,condition:'另一条件'}]).length,5);
});

test('catalogue prices use exact decimal conversion and apply each model discount after six-place rounding', () => {
  const entry = normalizeCataloguePrice({
    modelId, discountFactor: '0.8',
    scenarios: [{ ...row, name: ' 输入 ', listPrice: '1.25' }, { ...row, name: '输出', listPrice: '5' }],
  });
  assert.equal(entry.discountFactor, 800000);
  assert.equal(entry.scenarios[0].name, '输入');
  assert.deepEqual(entry.scenarios.map(item => cataloguePurchasePrice(item.listPrice, entry.discountFactor)), [1000000, 4000000]);
  assert.equal(cataloguePurchasePrice(100000, 200000), 20000);
  assert.equal(cataloguePurchasePrice(1, 500000), 1);
  assert.equal(cataloguePurchasePrice(1, 499999), 0);
  assert.equal(cataloguePurchasePrice(Number.MAX_SAFE_INTEGER, 1000000), Number.MAX_SAFE_INTEGER);
  const large = { ...entry, scenarios: [{ name: '大额', unit: '张', currency: 'CNY', listPrice: Number.MAX_SAFE_INTEGER }] };
  assert.deepEqual(normalizeCataloguePrice({ ...cataloguePriceDraft(large), modelId }), large);
  assert.equal(catalogueMoneyDisplay(Number.MAX_SAFE_INTEGER), '9,007,199,254.740991');
  assert.equal(catalogueMoneyDisplay(0), '0.00');
  assert.equal(catalogueMoneyDisplay(1), '0.000001');
  assert.equal(catalogueMoneyDisplay(null), '—');
});

test('missing discounts default to one, missing prices stay pending, and zero remains configured', () => {
  const missing = normalizeCataloguePrice({ ...draft, discountFactor: '', scenarios: [{ ...draft.scenarios[0], listPrice: '' }] });
  assert.equal(missing.discountFactor, 1000000);
  assert.equal(missing.scenarios[0].listPrice, null);
  assert.equal(cataloguePurchasePrice(0, null), 0);
  assert.equal(cataloguePurchasePrice(1250000), 1250000);
  assert.equal(cataloguePriceDraft().discountFactor, '1');
  assert.equal(cataloguePriceDraft({ discountFactor: null }).discountFactor, '1');
  assert.equal(cataloguePurchasePrice(null, 0), null);
  assert.equal(cataloguePurchasePrice(0, 800000), 0);
  assert.equal(cataloguePurchasePrice(100, 0), 0);
  assert.equal(cataloguePriceDraft({ discountFactor: 0, scenarios: [{ name: '免费', unit: '张', currency: 'CNY', listPrice: 0 }] }).scenarios[0].listPrice, '0');
  assert.deepEqual(normalizeCataloguePrice({ modelId, discountFactor: '', scenarios: [] }), { modelId, discountFactor: 1000000, scenarios: [] });
});
