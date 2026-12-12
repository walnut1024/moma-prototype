import assert from 'node:assert/strict';
import { test } from 'node:test';
import { customerSpecificationUsage } from '../src/admin-v2/customer-specification-usage.js';

const end = '2026-11-18';
const now = Date.parse('2026-11-18T18:00:00+08:00');
const deployed = {
  id:'order-a', tenantId:'org-a', orderNo:'OA', resourceId:'resource-a', billingType:'plan',
  product:{ name:'基础版' }, modelIds:['model'], createdAt:'2026-11-01T10:00:00+08:00',
  expiresAt:'2026-11-30T10:00:00+08:00', quotaUnit:'Token', entitlement:1000, used:350, status:'生效中',
};
const fact = (id, tenantId, subscriptionId, usage) => ({
  id, requestId:id, tenantId, subscriptionId, modelId:'model', httpStatus:200, usage,
  createdAt:'2026-11-18T13:00:00+08:00',
});
const workspace = {
  tenants:[{ id:'org-a', name:'同名组织' }, { id:'org-b', name:'同名组织' }],
  models:[{ id:'model', name:'文本模型', type:'text' }], endpoints:[], providers:[], products:[],
  orders:[deployed, { ...deployed, id:'order-b', tenantId:'org-b' }],
  requests:[
    fact('a1','org-a','order-a',{ input:100, output:20 }),
    fact('unconfirmed','org-a','order-a',{ input:5 }),
    fact('foreign','org-b','order-a',{ input:500, output:500 }),
    fact('unattributed','org-a',null,{ input:300, output:500 }),
  ],
};

test('specification usage requires exact organization and order links', () => {
  assert.deepEqual(customerSpecificationUsage(workspace, '同名组织', end, now).rows, []);
  const { labels, rows } = customerSpecificationUsage(workspace, 'org-a', end, now);
  assert.equal(labels.length, 30);
  assert.deepEqual(rows.map(row => row.id), ['order-a']);
  assert.equal(rows[0].monthly, 120);
  assert.equal(rows[0].daily.at(-1), 120);
  assert.equal(rows[0].daily[0], null);
  assert.equal(rows[0].used, 350);
  assert.equal(rows[0].utilization, 0.35);
  assert.equal(customerSpecificationUsage(workspace, 'org-b', end, now).rows[0].monthly, null);
});

test('historical specification usage preserves missing and unobserved values', () => {
  const { rows } = customerSpecificationUsage(workspace, 'org-a', '2026-11-17', now);
  assert.equal(rows[0].monthly, null);
  assert.equal(rows[0].used, null);
  assert.equal(rows[0].utilization, null);
  assert.match(rows[0].validity, /^— ~ /);
});
