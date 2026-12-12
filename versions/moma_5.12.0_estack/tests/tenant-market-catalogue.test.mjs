import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { transform } from 'esbuild';

const entry = new URL('../tenant-xa27/tenant-preview/market.js', import.meta.url);
const { code } = await transform(readFileSync(entry, 'utf8'), { format: 'cjs' });
const requireMarket = createRequire(entry);
const marketChange = 'moma5120-market-change';

function setup(marketSamples = []) {
  const selectedProject = { value: { id: 'project-a' } };
  const workspace = {
    identity: { key: 'member-a:tenant-a' }, revision: 21,
    projects: [
      { id: 'project-a', status: '正常', modelPermissions: [{ modelId: 'service-Alpha' }] },
      { id: 'project-b', status: '正常', modelPermissions: [{ modelId: 'service-Beta' }] },
      { id: 'project-paused', status: '停用', modelPermissions: [{ modelId: 'service-Alpha' }] },
    ],
  };
  const requests = [];
  const events = new EventTarget();
  const dependencies = {
    '@/assets/img/agent/agentModelDefault.svg?raw': '',
    './market-samples.mjs': { marketSamples },
    '@workspace/workspaceNavigation.js': {
      currentWorkspace: selectedProject, isEnterprise: { value: true }, isTenantAdmin: { value: false },
    },
    './live.js': {
      MARKET_CHANGE: marketChange,
      tenantSnapshot: () => ({ workspace, catalogue }),
      currentCatalogue(projectId) {
        const deferred = Promise.withResolvers();
        requests.push({ projectId, ...deferred });
        return deferred.promise;
      },
      tenantBase: '/planning/tenant/',
    },
  };
  const module = { exports: {} };
  runInNewContext(code, {
    module, URLSearchParams, window: events,
    require: path => Object.hasOwn(dependencies, path) ? dependencies[path] : requireMarket(path),
  });
  return {
    query: module.exports.marketData,
    browse: (path, params, method) => module.exports.marketData(path, params, method, { globalMarketplace: true }),
    selectedProject, requests, events,
    modelExperienceHref: module.exports.modelExperienceHref,
    modelExperienceProjects: module.exports.modelExperienceProjects,
  };
}

const catalogue = {
  services: ['Alpha', 'Beta'].map((name, i) => ({
    id: 'offer-' + name, modelKey: 'model-' + name, serviceModelId: 'service-' + name, callId: 'moma/' + name, name,
    providerId: 'provider-' + name, providerName: name, classification: { series: name },
    tags: [name],
    profile: { inputModalities: i ? ['文本', '图片'] : ['文本'], outputModalities: ['文本'], tasks: ['对话'] },
    type: 'text', callable: true, heat: i,
  })),
};

test('global model square shares the raw in-flight catalogue while switching projects', async () => {
  const { browse, requests, selectedProject } = setup();
  const listRequest = browse('/model-square/query', { keyword: 'Alpha' }, 'post');
  selectedProject.value = { id: 'project-b' };
  const all = Promise.all([
    listRequest,
    browse('/model-square/query-hot', { pageSize: 1, heatSortOrder: 'DESC' }, 'post'),
    browse('/model-square/model-families', {}, 'get'),
    browse('/model-square/model-providers', {}, 'get'),
    browse('/model-square/model-formats', {}, 'get'),
    browse('/model-square/model-labels', {}, 'get'),
    browse('/model-square/model-Alpha', {}, 'get'),
  ]);
  assert.deepEqual(requests.map(request => request.projectId), [undefined]);
  requests[0].resolve(catalogue);
  const [list, hot, families, providers, formats, labels, detail] = await all;
  assert.equal(list.dataRows[0].modelName, 'Alpha');
  assert.equal(list.dataRows[0].previewRole, 'member');
  assert.equal(list.dataRows[0].previewProjectId, '');
  assert.equal(list.dataRows[0].subscribed, true);
  assert.equal(hot.dataRows[0].modelName, 'Beta');
  assert.equal(families.map(row => row.label).join(','), 'Alpha,Beta');
  assert.equal(providers.map(row => row.providerName).join(','), 'Alpha,Beta');
  assert.equal(formats.inputFormats.join(','), 'TEXT,IMAGE');
  assert.equal(labels.map(row => row.label).join(','), 'Alpha,Beta');
  assert.equal(detail.modelName, 'Alpha');
  assert.equal(detail.previewProjectId, '');
});

const sample = {
  id: 'market-sample-omega', name: 'Omega 3', provider: 'Example AI', logo: 'example-ai',
  source: 'https://models.example.test/releases/omega-3', publishedAt: '2026-12-01',
  type: 'image', description: '公开的图像模型资料。', inputModalities: ['文本'], outputModalities: ['图片'],
  context: 8192,
};

test('an empty global catalogue can browse sample models without inventing service offers', async () => {
  const { browse, query, requests, modelExperienceHref } = setup([sample]);
  const listRequest = browse('/model-square/query', { keyword: sample.provider, outputFormats: ['IMAGE'] }, 'post');
  const detailsRequest = browse('/model-square/' + sample.id, {}, 'get');
  const formatsRequest = browse('/model-square/model-formats', {}, 'get');
  const providersRequest = browse('/model-detail/model-providers', { modelName: sample.id }, 'get');
  const freeRequest = browse('/model-square/query', { subscribeRequired: false }, 'post');
  const paidRequest = browse('/model-square/query', { subscribeRequired: true }, 'post');
  requests[0].resolve({ cards: [], services: [] });
  const [list, detail, formats, providers] = await Promise.all([listRequest, detailsRequest, formatsRequest, providersRequest]);
  assert.equal(list.totalSize, 1);
  assert.equal(list.dataRows[0].modelId, sample.id);
  assert.equal(detail.sample, true);
  assert.equal(detail.samplePublisher, sample.provider);
  assert.equal(detail.sampleSource, sample.source);
  assert.equal(list.dataRows[0].sampleLogo, sample.logo);
  assert.equal(detail.sampleLogo, sample.logo);
  assert.equal(detail.modelDate, sample.publishedAt);
  assert.equal(detail.domainType, 'VISION');
  assert.equal(detail.providers.length, 0);
  assert.equal(detail.inferenceIds.length, 0);
  assert.equal(detail.callExampleCardId, undefined);
  assert.equal(detail.apiSupported, false);
  assert.equal(detail.expSupported, false);
  assert.equal(detail.subscribed, false);
  assert.equal(modelExperienceHref(detail, { projectId: 'project-a' }), null);
  assert.equal(formats.outputFormats.join(), 'IMAGE');
  assert.equal(providers.dataRows.length, 0);
  assert.equal((await freeRequest).totalSize, 0);
  assert.equal((await paidRequest).totalSize, 0);

  const outsideMarketplace = query('/model-square/' + sample.id, {}, 'get');
  requests[1].resolve({ cards: [], services: [] });
  await assert.rejects(outsideMarketplace, /模型不存在或当前账号无权查看/);
});

test('authorized catalogue rows take precedence over samples with the same identity or name', async () => {
  const { browse, requests } = setup([
    sample,
    { ...sample, id: 'model-Beta', name: 'Another sample' },
    { ...sample, id: 'market-sample-alpha', name: ' Ａｌｐｈａ ' },
  ]);
  const list = browse('/model-square/query', {}, 'post');
  requests[0].resolve(catalogue);
  const rows = (await list).dataRows;
  assert.equal(rows.map(row => row.modelId).join(), 'model-Alpha,model-Beta,market-sample-omega');
  assert.equal(rows[0].sample, undefined);
  assert.equal(rows[0].providers[0].inferenceId, 'moma/Alpha');
  assert.equal(rows[0].subscribed, true);
});

test('experience model lookup stays project-scoped and failed catalogue reads can be retried', async () => {
  const { browse, query, requests, selectedProject } = setup();
  const endpoint = '/inferences/model/by-family/pools';
  const original = browse(endpoint, {}, 'post');
  selectedProject.value = { id: 'project-b' };
  const switched = browse(endpoint, {}, 'post');
  assert.deepEqual(requests.map(request => request.projectId), ['project-a', 'project-b']);
  requests[1].resolve(catalogue);
  requests[0].resolve(catalogue);
  assert.deepEqual(Object.keys(await original), ['Alpha']);
  assert.deepEqual(Object.keys(await switched), ['Beta']);

  const refreshed = browse('/model-square/model-families', {}, 'get');
  const alsoFailed = browse('/model-square/model-formats', {}, 'get');
  assert.equal(requests.length, 3);
  const failed = Promise.all([assert.rejects(refreshed, /offline/), assert.rejects(alsoFailed, /offline/)]);
  requests[2].reject(Error('offline'));
  await failed;
  const retried = browse('/model-square/model-formats', {}, 'get');
  assert.equal(requests.length, 4);
  requests[3].resolve(catalogue);
  assert.equal((await retried).inputFormats.length, 2);

  const offMarket = query('/model-square/model-Alpha', {}, 'get');
  assert.equal(requests[4].projectId, 'project-b');
  requests[4].resolve(catalogue);
  assert.equal((await offMarket).previewProjectId, 'project-b');
});

test('marketplace never changes project model permissions and can reload after a business change', async () => {
  const { browse, requests, events } = setup();
  const before = browse('/model-square/model-formats', {}, 'get');
  const enabling = await browse('/model-square/model-enable', { modelName: 'Alpha', enabled: true }, 'post');
  assert.equal(enabling, undefined);
  assert.equal(requests.length, 1);
  events.dispatchEvent(new Event(marketChange));
  const after = browse('/model-square/model-formats', {}, 'get');
  assert.equal(requests.length, 2);
  requests[0].resolve(catalogue);
  await before;
  const joined = browse('/model-square/model-providers', {}, 'get');
  assert.equal(requests.length, 2);
  requests[1].resolve(catalogue);
  assert.equal((await after).inputFormats.length, 2);
  assert.equal((await joined).length, 2);
});

test('model trial links use an explicitly selected eligible active project', () => {
  const { modelExperienceProjects, modelExperienceHref } = setup();
  const alpha = { id: 'offer-Alpha' };
  const beta = { id: 'offer-Beta' };
  assert.equal(modelExperienceProjects(alpha).map(project => project.id).join(), 'project-a');
  assert.equal(modelExperienceProjects(beta).map(project => project.id).join(), 'project-b');
  assert.equal(modelExperienceHref(beta), null);
  assert.equal(modelExperienceHref(beta, { projectId: 'project-outside' }), null);
  assert.equal(modelExperienceHref(alpha, { projectId: 'project-paused' }), null);
  assert.equal(modelExperienceHref(beta, { projectId: 'project-b', enableSearch: true }),
    '/planning/tenant/#/console/experienceCenter?inferenceId=moma%2FBeta&scope=project&workspaceId=project-b&enableSearch=true');
});
