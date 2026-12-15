import assert from 'node:assert/strict';
import test from 'node:test';
import { loadTenant, marketCommand, placeModelOrder } from '../tenant-xa27/tenant-preview/live.js';

test('XA tenant requests keep the existing same-origin session, revision and sale price contract', async () => {
  const workspace = { identity: { tenantId: 'tenant-a', key:'user-a:tenant-a', userId:'user-a' }, projects:[{id:'project-a',name:'项目 A'}], revision: 21,
    projectServices:[{id:'offer-a',type:'text',callable:true}], logKeys:[], orders:[], routes:[], keys:[], plans:[], requests:[], report:{records:[],bills:[]} };
  const catalogue = { tenant: { id: 'tenant-a' }, services: [{ id:'offer-a', canOrder: true, salePriceId:'price-2' }] };
  const requests = [], updates = [];
  const originalFetch = globalThis.fetch;
  const originalWindow = globalThis.window;
  try {
    globalThis.window = { location:{ href:'https://example.test/planning/tenant/#/console/welcome' }, dispatchEvent: event => updates.push(event.detail) };
    globalThis.fetch = async (path, options) => {
      requests.push({ path, options });
      if (path.endsWith('/workspace')) return Response.json(workspace);
      if (path === '/api/v1/market/catalogue?includeCallExamples=1') return Response.json(catalogue);
      return Response.json({ saved:true });
    };
    const view = await loadTenant();
    assert.deepEqual(view.catalogue, catalogue);
    assert.deepEqual(view.workspace.projectServices,workspace.projectServices);
    assert.equal(view.workspace.sampleExperience,false);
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
    assert.deepEqual((await loadTenant({ allowGuest:true })).workspace.identity,workspace.identity);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
  }
});
