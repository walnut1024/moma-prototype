import test from 'node:test';
import assert from 'node:assert/strict';
import { marketModels, customerPriceRows, orderPriceRows } from '../src/service-directory.mjs';
import { directorySnapshot } from '../src/demo-service-directory.mjs';
import { modelUsageSummary } from '../src/model-usage.mjs';
import { ADMIN_DATA_KEY } from '../src/service-access.mjs';
import { marketSupplyGroups } from '../src/admin-v2/model-market-supplies.js';
import { readModelDetail, modelDetailLocation } from '../src/model-detail-route.mjs';

function fixture(t, patch = {}) {
  const model = {
    id: 'presentation-model', modelId: 'public-model', name: '已发布名称', description: '卡片短介绍', type: 'text',
    serviceMode: 'standard', listingStatus: '已上架', visibility: '公开', callsEnabled: true, openScope: 'all',
    capabilities: { context: 131072, output: 8192, streaming: false, tools: true },
    profile: { author: '模型作者', logo: 'https://example.invalid/model.png', detailDescription: '详情第一段\n详情第二段',
      family: '模型系列', version: 'v2', releaseDate: '2026-04-24', lifecycle: 'stable', tasks: ['对话'],
      inputModalities: ['文本'], outputModalities: ['文本'], resultTypes: ['结构化数据'], scenarios: ['办公'],
      languages: ['中文', '英文'], documentation: 'https://example.invalid/docs', reasoning: 'unsupported',
      structured: 'supported', parameters: 284, activeParameters: 13, architecture: 'MoE', license: 'MIT',
      inputFormats: 'TXT', supportedParameters: ['temperature'], parameterRules: '按已公布限制使用',
      maxInput: 65536, sourceStatus: 'pending', privateNote: 'internal-only' },
    apiKey: 'must-not-project', procurementPrice: 'must-not-project', ...patch,
  };
  const state = { models: [model], modelTemplates: [], modelSupplies: [], endpoints: [], tenants: [], providers: [{ id: 'moma', name: '移动云 MoMA' }, { id: 'original', name: '原厂' }] };
  const rows = new Map([[ADMIN_DATA_KEY, JSON.stringify(state)]]);
  const storage = { getItem: key => rows.get(key) ?? null, setItem: (key, value) => rows.set(key, value), removeItem: key => rows.delete(key) };
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
  t.after(() => { if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor); else delete globalThis.localStorage; });
  t.mock.method(globalThis, 'fetch', () => assert.fail('presentation must not fetch upstream data'));
  return { model, state, storage, snapshot: () => directorySnapshot(storage) };
}

test('card and detail project one effective model, keep draft text private and expose no supply internals', t => {
  const env = fixture(t);
  env.model.materialDraft = { values: { name: '未发布草稿名称', profile: { detailDescription: '未发布的长介绍' } } };
  env.storage.setItem(ADMIN_DATA_KEY, JSON.stringify(env.state));
  const [row] = env.snapshot().models;
  assert.equal(row.name, '已发布名称');
  assert.equal(row.modelId, 'public-model');
  assert.equal(row.typeLabel, '语言模型');
  assert.equal(row.desc, '卡片短介绍');
  assert.equal(row.detailDescription, '详情第一段\n详情第二段');
  assert.equal(row.logo, 'https://example.invalid/model.png');
  assert.equal(row.releaseDate, '2026-04-24');
  assert.deepEqual(row.outputModalities, ['文本', '结构化数据']);
  const facts = row.detailSections.flatMap(section => section.facts);
  assert.equal(facts.find(item => item.label === '模型架构').value, 'MoE（混合专家）');
  assert.equal(facts.find(item => item.label === '流式响应').value, '暂无');
  assert.equal(facts.find(item => item.label === '工具调用').value, '支持');
  assert.equal(facts.find(item => item.label === '总参数').value, '284 B');
  assert.equal(facts.find(item => item.label === '支持语言').value, '中文、英文');
  assert.equal(new Set(facts.map(item => item.label)).size, facts.length);
  assert.equal(/must-not-project|internal-only|未发布|procurementPrice|apiKey|sourceStatus/.test(JSON.stringify(row)), false);
  assert.equal(row.callable, false, 'displaying metadata does not bypass service access');
});

test('unknown metadata stays absent and unsafe stored logos are not rendered', t => {
  const env = fixture(t, { type: 'image', capabilities: {}, profile: { logo: 'javascript:alert(1)', tasks: [], architecture: 'unknown' } });
  const [row] = env.snapshot().models;
  assert.equal(row.logo, '');
  assert.equal(row.typeLabel, '视觉模型');
  assert.equal(row.releaseDate, '');
  assert.equal(row.detailDescription, '');
  assert.deepEqual(row.detailSections, []);
  assert.equal(row.context, '未填写');
});

test('market groups stable identities, scopes examples without deleting historical offers, and does not merge equal names', () => {
  const rows = [{ modelKey: 'a', id: 'a1', name: '同名', showcase: true, providerId: 'p1', providerName: '甲', callable: false }, { modelKey: 'a', id: 'a2', name: '同名', showcase: true, providerId: 'p2', providerName: '甲', callable: true }, { modelKey: 'b', id: 'b1', name: '同名', defaultCatalogue: false, providerId: 'p1', providerName: '甲', callable: true }];
  assert.equal(marketModels(rows).length, 1);
  assert.equal(marketModels(rows)[0].callable, true);
  assert.deepEqual([...marketModels(rows)[0].providers.keys()], ['p1', 'p2']);
  assert.equal(marketModels(rows, 'all').length, 2);
  assert.equal(rows.length, 3);
  assert.deepEqual(marketModels([]), []);
});

test('customer prices preserve free and missing distinctions and exclude future or expired versions', () => {
  const base = { amount: 3000000, currency: 'CNY', unit: 'million_input_tokens', effectiveAt: '2026-01-01' }, at = Date.parse('2026-11-02');
  assert.deepEqual(customerPriceRows([base, { ...base, amount: 0, unit: 'million_output_tokens' }, { ...base, amount: null }, { ...base, expiresAt: '2026-10-01' }, { ...base, effectiveAt: '2027-01-01' }], at), [{ name: '输入 Token', amount: 3, currency: 'CNY', unit: '百万 Token' }, { name: '输出 Token', amount: 0, currency: 'CNY', unit: '百万 Token' }]);
});

test('order prices use the original billing units and the price active at purchase', () => {
  const item = { name:'输入 Token', unit:'百万 Token', amount:2500000, currency:'CNY' };
  const snapshot = { effectiveAt:'2026-01-01', expiresAt:'2026-02-01', items:[
    item, { ...item, name:'输出 Token', amount:0 }, { ...item, amount:null },
  ] };
  const at = Date.parse('2026-01-10');
  assert.deepEqual(orderPriceRows(snapshot, at), [{ ...item, amount:2.5 }, { ...item, name:'输出 Token', amount:0 }]);
  assert.deepEqual(orderPriceRows(snapshot, Date.parse(snapshot.expiresAt)), []);
  assert.deepEqual(orderPriceRows(null, at), []);
  assert.deepEqual(orderPriceRows([{ ...item, unit:'million_input_tokens', effectiveAt:snapshot.effectiveAt }], at), [{ ...item, amount:2.5 }]);
});

test('hidden provider and unified models stay in the service directory but never appear in either gallery scope', t => {
  const env=fixture(t,{marketVisible:false,serviceMode:'provider',serviceProviders:[{providerId:'moma',callId:'moma/model'},{providerId:'original',callId:'original/model'}]});
  const rows=env.snapshot().models;assert.equal(rows.length,2);assert(rows.every(row=>row.marketVisible===false));
  assert.deepEqual(marketModels(rows),[]);assert.deepEqual(marketModels(rows,'all'),[]);
  env.model.serviceMode='standard';env.storage.setItem(ADMIN_DATA_KEY,JSON.stringify(env.state));
  assert.equal(env.snapshot().models.length,1);assert.deepEqual(marketModels(env.snapshot().models,'all'),[]);
});

test('detail usage follows the saved service ID across renames and isolates sibling services', () => {
  const now = Date.parse('2026-11-22T12:00:00Z');
  const service = { id:'offer-a', modelKey:'model', type:'text', callId:'current-a' };
  const event = (id, fields) => ({ id, requestId:id, modelId:'model', createdAt:new Date(now-1000).toISOString(), httpStatus:200, ...fields });
  const records = [
    event('renamed', {model_service_id:'offer-a', publicModelId:'old-a'}),
    event('legacy', {publicModelId:'current-a'}),
    event('sibling', {model_service_id:'offer-b', publicModelId:'current-a'}),
    event('other-call', {publicModelId:'other'}),
  ];
  assert.equal(modelUsageSummary(records, service, now).count, 2);
});

test('an independent card groups by its linked services’ actual upstreams', () => {
  const provider = { id: 'p1', name: '甲' };
  const channel = { id: 'c1', provider, upstreamModelId: 'upstream-a' };
  const groups = marketSupplyGroups({}, { upstreams: [{ channel }, { channel }] });
  assert.deepEqual(groups, [{ id: provider.id, name: provider.name,
    channels: new Map([[channel.id, channel.upstreamModelId]]) }]);
});

test('detail URL round-trips stable model and provider-service identities without model-name guessing', () => {
  const row = { modelKey: '模型&a', id: 'provider:模型&a:p2' };
  const path = modelDetailLocation('https://local.test/moma_5.12.0_estack/?page=experience&task=text&service=old&keep=1', row);
  const url = new URL(path, 'https://local.test');
  assert.deepEqual(readModelDetail(url.search), row);
  assert.equal(url.searchParams.get('keep'), '1');
  assert.equal(url.searchParams.has('task'), false);
  assert.equal(modelDetailLocation(url.href), '/moma_5.12.0_estack/?keep=1');
});
