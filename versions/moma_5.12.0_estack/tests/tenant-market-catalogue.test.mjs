import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { setImmediate } from 'node:timers/promises';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { transform } from 'esbuild';

const entry = new URL('../tenant-xa27/tenant-preview/market.js', import.meta.url);
const { code } = await transform(readFileSync(entry, 'utf8'), { format: 'cjs' });
const requireMarket = createRequire(entry);
const marketChange = 'moma5120-market-change';

function setup() {
  const selectedProject = { value: { id: 'project-a' } };
  const workspace = {
    identity: { key: 'member-a:tenant-a' }, revision: 21,
    projects: ['project-a', 'project-b'].map(id => ({ id, canEdit: true, modelPermissions: [] })),
  };
  const requests = [];
  const writes = [];
  const freshWorkspace = { ...workspace, revision: 22 };
  let workspaceReads = 0;
  const events = new EventTarget();
  const dependencies = {
    '@/assets/img/agent/agentModelDefault.svg?raw': '',
    '@workspace/workspaceNavigation.js': {
      currentWorkspace: selectedProject, isEnterprise: { value: true }, isTenantAdmin: { value: true },
    },
    './live.js': {
      MARKET_CHANGE: marketChange,
      tenantSnapshot: () => ({ workspace }),
      async currentWorkspace() {
        workspaceReads++;
        return freshWorkspace;
      },
      currentCatalogue(projectId) {
        const deferred = Promise.withResolvers();
        requests.push({ projectId, ...deferred });
        return deferred.promise;
      },
      async marketCommand(action, data, options) {
        writes.push({ action, data, revision: options.snapshot.revision });
        events.dispatchEvent(new Event(marketChange));
      },
    },
  };
  const module = { exports: {} };
  runInNewContext(code, {
    module, window: events,
    require: path => Object.hasOwn(dependencies, path) ? dependencies[path] : requireMarket(path),
  });
  return { query: module.exports.marketData, selectedProject, requests, writes, workspaceReads: () => workspaceReads };
}

const catalogue = {
  services: ['Alpha', 'Beta'].map((name, i) => ({
    id: 'offer-' + name, modelKey: 'model-' + name, serviceModelId: 'service-' + name, name,
    providerId: 'provider-' + name, providerName: name, classification: { series: name },
    tags: [name], profile: { inputModalities: [i ? '图片' : '文本'] }, type: 'text', callable: true, heat: i,
  })),
};

test('six concurrent model square queries share only the raw in-flight catalogue', async () => {
  const { query, requests } = setup();
  const all = Promise.all([
    query('/model-square/query', { keyword: 'Alpha' }, 'post'),
    query('/model-square/query-hot', { pageSize: 1, heatSortOrder: 'DESC' }, 'post'),
    query('/model-square/model-families', {}, 'get'),
    query('/model-square/model-providers', {}, 'get'),
    query('/model-square/model-formats', {}, 'get'),
    query('/model-square/model-labels', {}, 'get'),
  ]);
  assert.deepEqual(requests.map(request => request.projectId), ['project-a']);
  requests[0].resolve(catalogue);
  const [list, hot, families, providers, formats, labels] = await all;
  assert.equal(list.dataRows[0].modelName, 'Alpha');
  assert.equal(hot.dataRows[0].modelName, 'Beta');
  assert.equal(families.map(row => row.label).join(','), 'Alpha,Beta');
  assert.equal(providers.map(row => row.providerName).join(','), 'Alpha,Beta');
  assert.equal(formats.inputFormats.join(','), 'TEXT,IMAGE');
  assert.equal(labels.map(row => row.label).join(','), 'Alpha,Beta');
});

test('project changes use separate reads, and completed or failed reads can be retried', async () => {
  const { query, requests, selectedProject } = setup();
  const original = query('/model-square/query', {}, 'post');
  selectedProject.value = { id: 'project-b' };
  const switched = query('/model-square/query', {}, 'post');
  assert.deepEqual(requests.map(request => request.projectId), ['project-a', 'project-b']);
  requests[1].resolve(catalogue);
  requests[0].resolve(catalogue);
  assert.equal((await original).dataRows[0].previewProjectId, 'project-a');
  assert.equal((await switched).dataRows[0].previewProjectId, 'project-b');

  const refreshed = query('/model-square/model-families', {}, 'get');
  const alsoFailed = query('/model-square/model-formats', {}, 'get');
  assert.equal(requests.length, 3);
  const failed = Promise.all([assert.rejects(refreshed, /offline/), assert.rejects(alsoFailed, /offline/)]);
  requests[2].reject(Error('offline'));
  await failed;
  const retried = query('/model-square/model-formats', {}, 'get');
  assert.equal(requests.length, 4);
  requests[3].resolve(catalogue);
  assert.equal((await retried).inputFormats.length, 2);
});

test('model enable bypasses coalescing and invalidates pre-write reads', async () => {
  const { query, requests, writes, workspaceReads } = setup();
  const before = query('/model-square/model-formats', {}, 'get');
  const enabling = query('/model-square/model-enable', { modelName: 'Alpha', enabled: true }, 'post');
  await setImmediate();
  assert.equal(workspaceReads(), 1);
  assert.deepEqual(requests.map(request => request.projectId), ['project-a', 'project-a']);
  requests[1].resolve(catalogue);
  assert.equal((await enabling).enabled, true);
  assert.equal(writes[0].revision, 22);
  assert.equal(writes[0].data.projectId, 'project-a');

  const after = query('/model-square/model-formats', {}, 'get');
  assert.equal(requests.length, 3);
  requests[0].resolve(catalogue);
  await before;
  const joined = query('/model-square/model-providers', {}, 'get');
  assert.equal(requests.length, 3);
  requests[2].resolve(catalogue);
  assert.equal((await after).inputFormats.length, 2);
  assert.equal((await joined).length, 2);
});
