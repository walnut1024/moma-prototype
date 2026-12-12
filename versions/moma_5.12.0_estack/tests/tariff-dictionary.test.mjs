import { withAdminSession } from './admin-session-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createAdminSeed as baseCreateAdminSeed, commitAdminState, parseAdminState as baseParseAdminState } from '../src/admin-v2/store.js';
import { tariffDictionarySeed, tariffDictionaryEntries, tariffOptions, appendCommonTariffScenarios } from '../src/admin-v2/tariff-dictionary.js';
import { pages, pageFromHash, pageWorkspace, canAccessPage } from '../src/admin-v2/navigation.mjs';

test('the price selectors use only built-in entries and retain past custom data on reload', () => {
  const seeded = createAdminSeed();
  const old = structuredClone(seeded);
  old.tariffDictionary.push(
    { id: 'saved-unit', kind: 'unit', name: '自定义单位', status: '已启用', builtin: false },
    { id: 'saved-item', kind: 'scenario', name: '自定义计费项', builtin: false },
    { id: 'saved-currency', kind: 'currency', name: '自定义货币', code: 'XUA', status: '已启用', builtin: false },
  );
  const restored = parseAdminState(JSON.stringify(old));
  assert.deepEqual(tariffDictionaryEntries(restored), tariffDictionarySeed());
  for (const kind of ['scenario', 'unit', 'currency']) assert.deepEqual(tariffOptions(restored, kind), tariffOptions(seeded, kind));
  assert.deepEqual(restored.tariffDictionary, old.tariffDictionary);
  assert.deepEqual(restored.modelSalePrices, old.modelSalePrices);
});

test('dictionary mutations are rejected without changing saved dictionaries', () => {
  const state = createAdminSeed(), before = JSON.stringify(state);
  for (const kind of ['scenario', 'unit', 'currency']) {
    for (const operation of ['save', 'delete', 'status']) {
      assert.throws(() => commitAdminState(state, { type: 'modelOperations', operation: 'tariffDictionary',
        data: { operation, kind, id: operation === 'save' ? undefined : state.tariffDictionary.find(item => item.kind === kind).id } }), /仅提供内置项/);
    }
  }
  assert.throws(() => commitAdminState(state, { type: 'add', collection: 'tariffDictionary', record: { id: 'fake', builtin: true } }), /仅提供内置项/);
  assert.equal(JSON.stringify(state), before);
});

function createAdminSeed(...args) { return withAdminSession(baseCreateAdminSeed(...args)); }

function parseAdminState(...args) { return withAdminSession(baseParseAdminState(...args)); }
const unit = '百万 Token', currency = 'CNY', state = { tariffDictionary: tariffDictionarySeed() };
const blank = { name: '', unit: '', currency, listPrice: '' };

test('batch addition skips existing names and preserves their prices and all partially entered drafts', () => {
  const rows = [{ name: '输入 Token', unit, listPrice: '0' }, { name: '', unit, currency, listPrice: '2' }, { name: '', unit: '张', listPrice: '' }, { ...blank, currency: 'USD' }];
  const before = structuredClone(rows);
  const next = appendCommonTariffScenarios(rows, ['输入 Token', '输出 Token'], state, currency);
  assert.deepEqual(next.slice(0, before.length), before);
  assert.deepEqual(next[before.length], { name: '输出 Token', unit, currency, listPrice: '' });
  assert.deepEqual(rows, before);
  assert.equal(appendCommonTariffScenarios([{ ...blank, name: ' INPUT ' }], ['input', '输出 Token'], { tariffDictionary: state.tariffDictionary.map(item => item.name === '输入 Token' ? { ...item, name: 'input' } : item) }, currency).length, 2);
});

test('empty, unavailable, duplicate-only and over-capacity selections never partially change drafts', () => {
  const rows = [{ ...blank, name: '输入 Token' }], before = structuredClone(rows);
  assert.throws(() => appendCommonTariffScenarios(rows, [], state, currency), /至少选择/);
  assert.throws(() => appendCommonTariffScenarios(rows, ['已停用'], state, currency), /已变化/);
  assert.throws(() => appendCommonTariffScenarios(rows, ['输入 Token'], state, currency), /均已添加/);
  assert.deepEqual(rows, before);
  const full = Array.from({ length: 100 }, (_, i) => ({ ...blank, name: `已有${i}` })), snapshot = structuredClone(full);
  assert.throws(() => appendCommonTariffScenarios(full, ['输入 Token'], state, currency), /最多配置 100/);
  assert.deepEqual(full, snapshot);
});

test('model links and material tabs support direct links for operations roles only', () => {
  for (const [route, query] of [
    ['model-links', ''], ['model-templates', '?view=template'],
    ['provider-materials', '?provider=provider-moma'], ['tariff-dictionary', '?tab=scenario'],
  ]) {
    assert.equal(pageWorkspace(route), 'operations');
    assert.equal(pageFromHash('#/admin-2/' + route + query, '运营人员'), route);
    for (const role of ['平台管理员', '运营人员']) assert.equal(canAccessPage(role, route), true, route);
    for (const role of ['运维人员', '只读观察员', '财务人员']) assert.equal(canAccessPage(role, route), false, route);
  }
  for (const tab of ['scenario', 'unit', 'currency', 'invalid']) assert.equal(pageFromHash(`#/admin-2/tariff-dictionary?tab=${tab}`, '平台管理员'), 'tariff-dictionary');
  assert.equal(pages['tariff-dictionary'].label, '计费项');
  assert.equal(pages['model-templates'].area,'materials');
  assert.equal(pages['tariff-dictionary'].area,'materials');
  assert.equal(pages['tariff-dictionary'].areaLabel,'基础资料');
});

test('batch rows use each scene unit and leave absent or disabled unit links pending', () => {
  const rows = appendCommonTariffScenarios([blank], ['输入 Token', '图像输出（按张）', '视频输出时长'], state, currency);
  assert.deepEqual(rows.map(item => [item.name, item.unit]), [['输入 Token', '百万 Token'], ['图像输出（按张）', '张'], ['视频输出时长', '秒']]);
  const changed = { tariffDictionary: state.tariffDictionary.map(item => item.id === 'tariff-unit-2' ? { ...item, status: '已停用' } : item.name === '输入 Token' ? { ...item, unitId: undefined } : item) };
  assert.deepEqual(appendCommonTariffScenarios([blank], ['输入 Token', '图像输出（按张）'], changed, currency).map(item => item.unit), ['', '']);
});
