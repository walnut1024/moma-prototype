import test from 'node:test';
import assert from 'node:assert/strict';
import { parseAdminState } from '../src/admin-v2/store.js';
import { initialModelWorkspace } from '../server/model-repository.js';
import { connectionDirectoryRows } from '../src/admin-v2/channel-connection-directory.js';
import { supplierDirectory } from '../src/admin-v2/moma-provider.js';
import { priceRecords, operationsReturn, filterPricingRecords } from '../src/admin-v2/model-pricing-workspace.js';
import { activeModelSalePrice, activeProviderPrice } from '../src/admin-v2/service-workspace.js';
import { adminMenuSections, canAccessPage } from '../src/admin-v2/navigation.mjs';
import { retailItems, serviceScope } from '../src/admin-v2/service-commercial.js';
import { platformPriceVersions } from '../src/admin-v2/platform-service-client.js';

test('model sales opens from the commercial menu for operations roles only', () => {
  const commerce = adminMenuSections('operations', 'commercial').find(group => group.id === 'commerce');
  assert.deepEqual(commerce.items[0].children, [['model-prices', '模型售卖']]);
  const license = { commercial: true };
  for (const role of ['平台管理员', '运营人员']) assert(canAccessPage(role, 'model-prices', license));
  assert(!canAccessPage('运维人员', 'model-prices', license));
});

test('cost and sale projections retain their stable owners without changing stored data',()=>{
  const state = initialModelWorkspace(), before = structuredClone(state);
  const connections = connectionDirectoryRows(state, supplierDirectory(state));
  const costs = connections.flatMap(row => row.models);
  const prices = priceRecords(state);
  assert.ok(costs.length);
  assert.equal(new Set(costs.map(row => row.key)).size, costs.length);
  for (const connection of connections) {
    for (const row of connection.models) {
      assert.equal(row.association.endpointId, connection.id);
      assert.equal(row.association.endpoint.providerId, connection.provider.id);
      assert.equal(row.provider.id, connection.provider.id);
      assert.ok(row.association.id);
    }
  }
  for(const row of prices)if(row.providerId)assert.ok(row.model.serviceProviders.some(entry=>entry.providerId===row.providerId));
  assert.deepEqual(state,before);
});

test('expired latest sale never revives an older price for either service mode',()=>{
  const at=Date.parse('2026-11-06T00:00:00Z'),model={id:'m',serviceModeRevision:1};
  for(const scope of ['model','provider']){
    const state={models:[model],modelSalePrices:[{id:'old',modelId:'m',providerId:'p',scope,serviceModeRevision:1,status:'已发布',effectiveAt:'2026-01-01',version:1},{id:'expired',modelId:'m',providerId:'p',scope,serviceModeRevision:1,status:'已发布',effectiveAt:'2026-11-01',expiresAt:'2026-11-05',version:2}]};
    const price=scope==='model'?activeModelSalePrice(state,'m',at):activeProviderPrice(state,'m','p',at);assert.equal(price,undefined);
  }
});

test('cross-page return accepts only supported local management destinations',()=>{
  for(const path of ['#/admin-2/providers-reference?connection=c1&tab=model-costs','#/admin-2/model-prices?service=provider%3Am%3Ap','#/admin-2/listing-new?service=s1','#/admin-2/model-market?model=m&listing=gray'])assert.equal(operationsReturn(path),path);
  const enterprisePrice = '#/admin-2/enterprise-model-prices?service=ms_1&tab=pricing';
  assert.equal(operationsReturn(enterprisePrice), enterprisePrice);
  for(const path of ['#/admin-2/listing','#/admin-2/providers','#/admin-2/providers-new','https://example.com','#/admin-2/admins','#/admin-2/listing\nhttps://example.com',null])assert.equal(operationsReturn(path),null);
});

test('service price filters keep stable IDs and respect the disabled supplier and status selectors', () => {
  const rows = [
    {key:'a', modelKey:'m1', supplierId:'p1', status:'已配置', items:[{amount:0}]},
    {key:'b', modelKey:'m2', supplierId:'p2', status:'已配置'},
    {key:'c', modelKey:'m1', supplierId:'p1', status:'待配置'},
    {key:'d', modelKey:'m1', supplierId:'p2', status:'已失效'},
  ];
  const before = structuredClone(rows);
  const params = new URLSearchParams({filterModel:'m1',filterSupplier:'p1',filterStatus:'已配置',page:'3'});
  const keys = options => filterPricingRecords(rows, params, options).map(row => row.key);
  assert.deepEqual(keys({ supplier:false }), ['a']);
  assert.deepEqual(keys({ supplier:false, status:false }), ['a', 'c', 'd']);
  assert.equal(params.get('page'), '3');
  assert.deepEqual(rows, before);
  for (const key of ['filterModel','filterSupplier','filterStatus']) {
    assert.deepEqual(filterPricingRecords(rows, new URLSearchParams({ [key]:'deleted-or-unknown' })), [], key);
  }
});

test('retail dictionaries require enabled selections, preserve saved snapshots and distinguish free from missing',()=>{
  const state=parseAdminState(null),row={name:'输入 Token',unit:'百万 Token',currency:'CNY',condition:'',amount:'0'};
  assert.equal(retailItems(state,[row])[0].amount,0);
  assert.throws(()=>retailItems(state,[{...row,amount:''}]),/必填/);
  for(const patch of [{name:'临时输入'},{unit:'临时单位'},{currency:'EUR'}]) assert.throws(()=>retailItems(state,[{...row,...patch}]),/字典/);
  assert.throws(()=>retailItems(state,[{...row,unit:'分钟'}]),/不适用于/);
  assert.equal(retailItems(state,[{...row,name:'音频输入时长',unit:'秒'}])[0].unit,'秒');
  assert.throws(()=>retailItems(state,[{...row,name:'音频输入时长（按秒）',unit:'分钟'}]),/不适用于/);
  const legacy={...row,name:'手工计量',unit:'手工单位',amount:1200000,billing_item_id:'old-item',unit_id:'old-unit'};
  const before=structuredClone(state);
  const revised = retailItems(state,[{...legacy,amount:'1.3'}],[legacy])[0];
  assert.equal(revised.amount,1300000);
  assert.equal(revised.billing_item_id,legacy.billing_item_id);
  assert.equal(revised.unit_id,legacy.unit_id);
  assert.throws(()=>retailItems(state,[{...row,name:legacy.name,unit:legacy.unit,amount:'1.3'}]),/字典/);
  assert.deepEqual(state,before);
});

test('scope explicitly selects active clients and never silently expands invalid or empty selections',()=>{
  const state={tenants:[{id:'active',status:'正常'},{id:'stopped',status:'已停用'},{id:'deleted',status:'已删除'},{id:'unknown'}]};
  assert.deepEqual(serviceScope(state,{openScope:'selected',tenantIds:['active','active']}),{openScope:'selected',tenantIds:['active']});
  for(const tenantIds of [[],['stopped'],['deleted'],['missing'],['unknown'],'active']) assert.throws(()=>serviceScope(state,{openScope:'selected',tenantIds}),/组织/);
  assert.throws(()=>serviceScope(state,{openScope:'unknown',tenantIds:[]}),/组织/);
});
const at = Date.parse('2026-10-31T04:00:00Z'), effectiveAt = '2026-10-30T00:00:00Z';
const tokenItems = (input = 1000000, output = 0) => [{ name: '输入 Token', unit: '百万 Token', currency: 'CNY', amount: input }, { name: '输出 Token', unit: '百万 Token', currency: 'CNY', amount: output }];
const price = (items = tokenItems(), extra = {}) => ({ id: 'sale-v1', effectiveAt, items, ...extra });

test('price conversion preserves zero, micro currency, version and explicit validity', () => {
  const rows = platformPriceVersions(price(), { type: 'text' }, '销售价格', at);
  assert.deepEqual(rows.map(row => [row.unit, row.amount]), [['million_input_tokens', 1000000], ['million_output_tokens', 0]]);
  assert.equal(rows[0].id, 'sale-v1:million_input_tokens'); assert.equal(rows[0].effectiveAt, effectiveAt); assert.equal(rows[0].currency, 'CNY');
  assert.equal(platformPriceVersions(price([{ name: '重排请求数', unit: '千次', currency: 'USD', amount: 1200000 }]), { type: 'rerank' }, '采购价格', at)[0].amount, 1200);
  assert.equal(platformPriceVersions(price([{ name: '音频输入时长', unit: '分钟', currency: 'CNY', amount: 600000 }]), { type: 'audio' }, '采购价格', at)[0].amount, 10000);
});

test('unknown, conditional, incompatible or inexact prices block instead of becoming free or rounded', () => {
  for (const [override, message] of [[{ amount: null }, /免费须明确填写 0/], [{ currency: undefined }, /明确币种/], [{ condition: '仅缓存命中' }, /条件报价/], [{ name: '缓存读取 Token' }, /计量规则/], [{ unit: '张' }, /计量规则/]]) {
    assert.throws(() => platformPriceVersions(price([{ ...tokenItems()[0], ...override }]), { type: 'text' }, '销售价格', at), message);
  }
  assert.throws(() => platformPriceVersions(price([{ name: '音频输入时长', unit: '分钟', currency: 'CNY', amount: 1 }]), { type: 'audio' }, '采购价格', at), /不能舍入/);
  assert.throws(() => platformPriceVersions(price(tokenItems(), { effectiveAt: undefined }), { type: 'text' }, '销售价格', at), /生效时间/);
  assert.throws(() => platformPriceVersions(price(tokenItems(), { expiresAt: '2026-10-31T03:59:59Z' }), { type: 'text' }, '销售价格', at), /已到期/);
});
