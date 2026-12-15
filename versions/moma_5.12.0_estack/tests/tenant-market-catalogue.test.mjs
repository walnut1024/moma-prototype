import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { contextLabel, facets, matchesFilters, scenarios } from '../tenant-xa27/packages/tenant/src/views/console/explore/modelSquare/discovery.js';
import { marketAccess } from '../tenant-xa27/tenant-preview/market-access.mjs';
import { marketSamples } from '../tenant-xa27/tenant-preview/market-samples.mjs';
import { buildSampleTenant } from '../tenant-xa27/tenant-preview/sample-workspace.mjs';
import { transform } from 'esbuild';

const entry = new URL('../tenant-xa27/tenant-preview/market.js', import.meta.url);
const { code } = await transform(readFileSync(entry, 'utf8'), { format: 'cjs' });
const requireMarket = createRequire(entry);
const marketChange = 'moma5120-market-change';

function setup(marketSamples = [], experience) {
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
      ...(experience && { tenantSamples: () => experience }),
      tenantSnapshot: () => ({ workspace, catalogue }),
      currentCatalogue(projectId) {
        const deferred = Promise.withResolvers();
        requests.push({ projectId, ...deferred });
        return deferred.promise;
      },
      tenantHref: hash => '/planning/tenant/#' + hash,
    },
  };
  const module = { exports: {} };
  runInNewContext(code, {
    module, URL, URLSearchParams, window: events,
    require: path => Object.hasOwn(dependencies, path) ? dependencies[path] : requireMarket(path),
  });
  return {
    query: module.exports.marketData,
    browse: (path, params, method) => module.exports.marketData(path, params, method, { globalMarketplace: true }),
    selectedProject, requests, events, workspace, textModels: module.exports.textModels,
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
  const { name, type, classification, profile, tags, heat } = catalogue.services[0];
  const card = {
    model_id:'model-Alpha', card_id:'card-a', name, type, classification, tags, heat,
    profile: { ...profile, parameters:'35B', reasoning:'supported', cache:'unsupported',
      supportedParameters:['temperature'], defaultParameters:{ temperature:0 },
      detailDescription:'模型详细介绍', documentation:'https://models.example.test/alpha' },
    capabilities: { output:4096, streaming:true },
  };
  requests[0].resolve({ ...catalogue, cards:[card] });
  const [list, hot, families, providers, formats, labels, detail] = await all;
  assert.equal(list.totalSize, 1);
  assert.equal(list.dataRows[0].approvalCardId, 'card-a');
  assert.equal(detail.providers[0].chaGroupId, 'offer-Alpha');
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
  assert.equal(list.dataRows[0].parameterBillions, 35);
  assert.equal(detail.reasoningSupported, true);
  assert.equal(detail.cacheSupported, false);
  assert.equal(detail.structuredSupported, undefined);
  assert.equal(detail.detailDescription, card.profile.detailDescription);
  assert.equal(detail.documentation, card.profile.documentation);
  const facts = detail.detailSections.flatMap(section => section.facts);
  assert.ok(facts.some(fact => fact.value === '4096 Token'));
  assert.ok(facts.some(fact => fact.value === '{"temperature":0}'));
  assert.equal(detail.relatedModels.map(row => row.modelId).join(), 'model-Beta');
  assert.equal(Object.hasOwn(detail.relatedModels[0], 'providers'), false);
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
  assert.deepEqual(scenarios(detail), ['picture']);
  assert.ok(matchesFilters(facets(detail), { ability:['图像生成'] }));
  assert.deepEqual(facets(detail).publisher, [sample.provider]);
  assert.deepEqual(facets(detail).context, [8]);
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

test('a real catalogue never mixes in unrelated models, including after a search or a filter', async () => {
  const { browse, requests } = setup([sample]);
  const list = browse('/model-square/query', {}, 'post');
  const search = browse('/model-square/query', { keyword: sample.name }, 'post');
  const filtered = browse('/model-square/query', { outputFormats: ['IMAGE'] }, 'post');
  const missing = assert.rejects(browse('/model-square/' + sample.id, {}, 'get'), /模型不存在或当前账号无权查看/);
  requests[0].resolve(catalogue);
  const rows = (await list).dataRows;
  assert.equal(rows.map(row => row.modelId).join(), 'model-Alpha,model-Beta');
  assert.equal(rows[0].sample, undefined);
  assert.equal(rows[0].providers[0].inferenceId, 'moma/Alpha');
  assert.equal(rows[0].subscribed, true);
  assert.equal((await search).totalSize, 0);
  assert.equal((await filtered).totalSize, 0);
  await missing;
});

test('a preview card or hidden service prevents a fallback even without public offers', async () => {
  const { browse, requests } = setup([sample]);
  const list = browse('/model-square/query', {}, 'post');
  requests[0].resolve({ cards: [{ card_id: 'preview', name: 'Coming soon', type: 'text', preview: true }], services: [] });
  const result = await list;
  assert.equal(result.totalSize, 1);
  assert.equal(result.dataRows[0].preview, true);
  const hidden = browse('/model-square/query', {}, 'post');
  requests[1].resolve({ cards: [], services: [{ ...catalogue.services[0], marketVisible: false }] });
  assert.equal((await hidden).totalSize, 0);
});

test('isolated marketplace cards keep their linked services, prices and API examples without duplicates', async () => {
  const service = { ...catalogue.services[0], ordered: true, sampleLogo: 'glm',
    salePrices: [{ unit: 'million_input_tokens', amount: 2_000_000, currency: 'CNY', effectiveAt: '2020-01-01' }] };
  const { browse, requests } = setup([{ ...sample, id: service.modelKey }, sample]);
  const list = browse('/model-square/query', {}, 'post');
  const detail = browse('/model-square/' + service.modelKey, {}, 'get');
  const filtered = browse('/model-square/query', { keyword: 'no-such-model' }, 'post');
  requests[0].resolve({ sample: true, services: [service], callExampleCardIds: [service.modelKey] });
  assert.equal((await list).totalSize, 2);
  assert.equal((await filtered).totalSize, 0);
  const card = await detail;
  assert.equal(card.callExampleCardId, service.modelKey);
  assert.equal(card.providers[0].prices[0].amount, 2);
  const access = marketAccess(card, { identity: { spaceId: 'personal' } });
  assert.ok(access.api && access.experience);
});

test('sample offers replace the matching reference cards and keep local examples and routes isolated', async () => {
  const samples = buildSampleTenant({
    identity: { tenantId:'tenant-a', userId:'user-a', spaceId:'personal' },
    projects: [{ id:'project-a', name:'研发', status:'正常', isDefault:true }],
  });
  const { browse, requests, textModels, workspace } = setup(marketSamples, samples);
  const list = browse('/model-square/query', { pageSize:100 }, 'post');
  requests[0].resolve(samples.catalogue);
  const { dataRows } = await list;
  assert.equal(dataRows.length, marketSamples.length);
  for (const service of samples.catalogue.services) {
    const matches = dataRows.filter(row => row.modelName === service.name);
    assert.equal(matches.length, 1);
    assert.equal(matches[0].callExampleCardId, service.card_id);
    assert.equal(matches[0].providers[0].chaGroupId, service.id);
  }

  workspace.routes = samples.workspace.routes;
  workspace.sampleRoutes = true;
  assert.deepEqual(Object.keys(textModels(catalogue, workspace)), ['Alpha']);
  workspace.sampleExperience = true;
  assert.deepEqual(Object.keys(textModels(catalogue, workspace)), ['Alpha']);
  assert.ok(textModels({ services:[] }, workspace)['智能路由']);
  assert.ok(textModels(samples.catalogue, workspace)['智能路由']);
  const choices = textModels(samples.catalogue, workspace, {}, samples.workspace.projects[0]);
  assert.ok(choices['智能路由']);
  const models = Object.values(choices).flatMap(family => Object.values(family).flat()).filter(row => row.chaGroupId);
  assert.ok(models.length > 1 && models.every(row => row.customConfig.maxTokensToSample > 0));
});

test('a public-only catalogue can show isolated text experience choices without granting access to real models', async () => {
  const demo = { ...catalogue.services[0], id: 'sample-service', name: 'Sample', callId: 'sample/text',
    modelKey: 'sample-card', serviceModelId: 'sample-service', classification: { series: 'Demo' } };
  const experience = { workspace: { projects: [{ id:'sample-project', isDefault:true, status:'正常' }] },
    catalogue: { sample:true, services:[demo] } };
  const { workspace, textModels, browse, requests } = setup([sample], experience);
  const publicOnly = { services: [{ ...catalogue.services[0], callable:false, canOrder:true }] };
  assert.deepEqual(Object.keys(textModels(publicOnly, workspace)), []);
  workspace.sampleExperience = true;
  assert.deepEqual(Object.keys(textModels(publicOnly, workspace)), ['Demo']);
  assert.deepEqual(Object.keys(textModels(publicOnly, workspace, { keyword:'Alpha' })), []);
  assert.deepEqual(Object.keys(textModels(publicOnly, workspace, {}, workspace.projects[2])), []);
  assert.deepEqual(Object.keys(textModels({ services: [catalogue.services[1]] }, workspace)), []);
  assert.deepEqual(Object.keys(textModels(catalogue, workspace)), ['Alpha']);
  const options = browse('/inferences/model/by-family/pools', {}, 'post');
  const list = browse('/model-square/query', {}, 'post');
  requests[0].resolve(publicOnly);
  requests[1].resolve(publicOnly);
  assert.equal((await options).Demo.Sample[0].inferenceId, demo.callId);
  const result = await list;
  assert.equal(result.totalSize, 1);
  assert.equal(result.dataRows[0].modelName, 'Alpha');
  assert.equal(result.dataRows[0].subscribed, false);
  assert.equal(result.dataRows[0].providers[0].orderable, true);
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

test('market cards distinguish public discovery, tenant entitlements and project permissions', () => {
  const sale = { publicSale:true, orderable:true, expSupported:true };
  const model = { providers:[sale], approvalCardId:'a' };
  const member = { identity:{spaceId:'company'}, projects:[{status:'正常',role:'member'}] };
  const admin = { ...member, isTenantAdmin:true };
  assert.deepEqual(marketAccess(model,{}), {status:null,login:true});
  assert.deepEqual(marketAccess({...model,preview:true},admin), {status:'upcoming'});
  assert.equal(marketAccess(model,{identity:{spaceId:'personal'}}).order,sale);
  assert.equal(marketAccess(model,admin).order,sale);
  assert.deepEqual(marketAccess(model,member), {status:'notOrdered',notice:'contactAdmin'});
  const approvals = {canRequestModel:true, requestableModels:[{cardId:'a'}]};
  assert.equal(marketAccess(model,{...admin,internal:true},approvals).request,true);
  assert.equal(marketAccess(model,{...member,internal:true},approvals).notice,'contactAdmin');
  const active = {...sale, isOrdered:true, callable:true, paused:true};
  model.providers = [active];
  assert.equal(marketAccess(model,member).notice,'contactProject');
  assert.deepEqual(marketAccess(model,admin).projects,admin.projects);
  active.apiEnable = true;
  assert.deepEqual(marketAccess(model,member), {status:'ordered',paused:true,api:true,experience:true});
  model.providers.push(sale);
  assert.equal(marketAccess(model,admin).status,'partial');
});

test('market filters combine alternatives, keep missing specifications unknown and distinguish month-only release dates', () => {
  const now=Date.parse('2026-12-13')
  const model={ kind:'text', publisher:'Example', inputFormats:['TEXT'], outputFormats:['TEXT'], modelLabels:[], tasks:[], providers:[] }
  const row=facets({ ...model, parameterBillions:35, contextSize:1000000, modelDate:'2026-12-08' },now)
  assert.equal(contextLabel(1000000),'1M')
  assert.equal(contextLabel(131072),'128K')
  assert.ok(matchesFilters(row,{ kind:['audio','text'], context:[1024], parameters:[10], release:[7] }))
  assert.ok(!matchesFilters(row,{ kind:['audio','text'], publisher:['Other'] }))
  const month=facets({ ...model, modelDate:'2026-12' },now)
  assert.deepEqual(month.release,['2026-12'])
  assert.deepEqual(month.parameters,[])
  assert.deepEqual(month.context,[])
})
