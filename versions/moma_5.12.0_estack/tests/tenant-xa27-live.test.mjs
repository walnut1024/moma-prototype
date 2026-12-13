import assert from 'node:assert/strict';
import test from 'node:test';
import { loadTenant, marketCommand, placeModelOrder } from '../tenant-xa27/tenant-preview/live.js';

test('XA tenant requests keep the existing same-origin session, revision and sale price contract', async () => {
  const workspace = { identity: { tenantId: 'tenant-a' }, revision: 21 };
  const catalogue = { tenant: { id: 'tenant-a' }, services: [{ id:'offer-a', canOrder: true, salePriceId:'price-2' }] };
  const requests = [], updates = [];
  const originalFetch = globalThis.fetch;
  const originalWindow = globalThis.window;
  try {
    globalThis.window = { dispatchEvent: event => updates.push(event.detail) };
    globalThis.fetch = async (path, options) => {
      requests.push({ path, options });
      if (path.endsWith('/workspace')) return Response.json(workspace);
      if (path === '/api/v1/market/catalogue?includeCallExamples=1') return Response.json(catalogue);
      return Response.json({ saved:true });
    };
    assert.deepEqual(await loadTenant(), { workspace, catalogue });
    const data = { projectId:'project-a', type:'models', input:[{modelId:'model-a'}] };
    await marketCommand('projectUpdate', data, { snapshot:workspace, operationId:'op-1' });
    await placeModelOrder(['offer-a'],catalogue);
    await assert.rejects(placeModelOrder(['unknown'],catalogue), /售价已变化/);
    assert.ok(requests.every(row => row.options.credentials==='same-origin' && row.path.startsWith('/api/v1/market/')));
    assert.deepEqual(JSON.parse(requests[2].options.body), {
      tenantId:'tenant-a',expectedRevision:21,operationId:'op-1',action:'projectUpdate',data
    });
    assert.deepEqual(JSON.parse(requests[3].options.body), {
      tenantId:'tenant-a',offerIds:['offer-a'],salePriceIds:{'offer-a':'price-2'}
    });
    assert.equal(requests[2].options.headers['X-MoMA-Request'], '1');
    assert.deepEqual(updates,['projectUpdate','orders']);
    requests.length = 0;
    assert.deepEqual(await loadTenant({ allowGuest:true }), { workspace:null, catalogue });
    assert.deepEqual(requests.map(row => row.path), ['/api/v1/market/catalogue?includeCallExamples=1']);
    catalogue.account = { id:'user-a' };
    assert.deepEqual(await loadTenant({ allowGuest:true }), { workspace, catalogue });
  } finally {
    globalThis.fetch = originalFetch;
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
  }
});
