import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import test from 'node:test';
import { startLocalBackend } from '../database/local-runtime.js';
import { callExampleTemplateDefinitions, chatCompletionSnippets, optionalCallExampleLanguages } from '../src/admin-v2/call-example-snippets.mjs';
import { resourceId } from '../src/resource-id.mjs';
import { savePublishedSiteSetting } from '../server/site-settings.js';
import { readPublicCallExampleScenarios, saveCallExampleSnippet } from '../server/call-example-templates.js';

const origin = 'https://example.test';
const baseUrl = 'https://model-gateway.example.test/api/v3';
const adminPath = '/call-example-templates';
const tenantPath = '/market/call-example-templates';
const builtIn = 'openai-chat';
const streaming = 'openai-chat-stream';
const anthropic = 'anthropic-messages';
const defaults = chatCompletionSnippets.map(snippet => ({ ...snippet, revision: 0 }));
const chatExample = templates => ({ baseUrl, scenarios: [{ protocol: 'OpenAI Chat', mode: '普通对话', custom: false, templates }] });
const optionalDefaults = optionalCallExampleLanguages.map(language => ({ language, code: '', revision: 0 }));
const initialTemplates = callExampleTemplateDefinitions.map(({ id, protocol, mode, snippets }) => ({
  id, protocol, mode, snippets: [...snippets.map(snippet => ({ ...snippet, revision: 0 })), ...optionalDefaults],
}));

test('call templates are role-gated, saved per language, and shared with the signed tenant', { timeout: 30_000 }, async t => {
  const accessCode = randomUUID();
  const digest = createHash('sha256').update(accessCode).digest('hex');
  const loginHashes = Object.fromEntries(['admin-001', 'call-template-operator', 'call-template-ops', 'zqzh'].map(id => [id, digest]));
  const local = await startLocalBackend({ presets: true, loginHashes, gatewayBaseUrl: baseUrl + '/' });
  t.after(() => local.runtime.dispose());
  await local.db.batch([
    local.db.prepare('INSERT INTO admin_accounts(id,name,role) VALUES(?,?,?)').bind('call-template-operator', '运营测试', '运营人员'),
    local.db.prepare('INSERT INTO admin_accounts(id,name,role) VALUES(?,?,?)').bind('call-template-ops', '运维测试', '运维人员'),
  ]);

  async function request(path, { body, cookie, requestOrigin = origin } = {}) {
    return local.runtime.dispatchFetch(origin + '/api/v1' + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { ...(cookie && { cookie }), ...(body !== undefined && {
        origin: requestOrigin, 'x-moma-request': '1', 'content-type': 'application/json',
      }) },
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });
  }

  async function login(path, identity, cookieName) {
    const response = await request(path, { body: { ...identity, accessCode } });
    assert.equal(response.status, 200);
    const session = response.headers.getSetCookie().find(value => value.startsWith(cookieName + '=') && !value.includes('Max-Age=0'));
    assert(session);
    return session.split(';')[0];
  }

  const administrator = await login('/auth/login', { accountId: 'admin-001' }, 'moma5120_v2_session');
  const operator = await login('/auth/login', { accountId: 'call-template-operator' }, 'moma5120_v2_session');
  const ops = await login('/auth/login', { accountId: 'call-template-ops' }, 'moma5120_v2_session');
  const tenant = await login('/market/login', { username: 'zqzh', accountType: 'enterprise' }, 'moma5120_v2_market');

  assert.equal((await request(adminPath)).status, 401);
  assert.equal((await request(adminPath, { cookie: tenant })).status, 401);
  assert.equal((await request(adminPath, { cookie: ops })).status, 403);
  assert.equal((await request(tenantPath)).status, 401);
  assert.equal((await request(tenantPath, { cookie: administrator })).status, 401);
  const initial = await request(adminPath, { cookie: operator });
  assert.equal(initial.headers.get('cache-control'), 'no-store');
  assert.deepEqual(initialTemplates.map(({ id }) => id).sort(), [
    anthropic, 'anthropic-messages-stream', 'cohere-rerank-v1', 'cohere-rerank-v2', 'gemini', 'images',
    builtIn, streaming, 'openai-embeddings', 'openai-responses', 'openai-responses-stream', 'openai-video', 'speech', 'transcription',
  ]);
  assert.deepEqual(await initial.json(), { baseUrl, canEdit: true, templates: initialTemplates });
  const scoped = (ids, protocols, languages) => readPublicCallExampleScenarios(local.db, ids, languages, { protocols, skipUpstream: true });
  const linkedExamples = [builtIn, 'cohere-rerank-v2', 'cohere-rerank-v1'];
  assert.deepEqual((await scoped(linkedExamples, ['cohere-rerank-v1'])).map(row => row.protocol), ['Cohere Rerank v1']);
  const onlyV2 = await scoped(linkedExamples, ['cohere-rerank-v2'], { 'cohere-rerank-v2': ['Python'] });
  assert.deepEqual(onlyV2.map(row => row.protocol), ['Cohere Rerank v2']);
  assert.deepEqual(onlyV2[0].templates.map(row => row.language), ['Python']);
  assert.deepEqual(await scoped(linkedExamples, ['openai-embeddings']), []);
  assert.deepEqual((await scoped([], ['openai-embeddings'])).map(row => row.protocol), ['OpenAI Embeddings']);
  assert.deepEqual(await scoped([], []), []);
  assert.equal((await request(tenantPath + '?service=abc', { cookie: tenant })).status, 400);
  const services = await request('/model-services-new', { cookie: administrator });
  assert.equal((await services.json()).baseUrl, baseUrl);
  assert.deepEqual(await (await request(tenantPath, { cookie: tenant })).json(), chatExample(defaults));
  const builtInCreation = await request(adminPath, { cookie: operator,
    body: { action: 'create', protocol: ' ａｎｔｈｒｏｐｉｃ   MESSAGES ', mode: ' 普通对话 ' } });
  assert.equal(builtInCreation.status, 409);
  assert.equal((await builtInCreation.json()).error.code, 'TEMPLATE_EXISTS');

  const [anthropicCurl, ...otherAnthropicDefaults] = initialTemplates.find(({ id }) => id === anthropic).snippets;
  const legacyCode = anthropicCurl.code + '\n# Previous local example';
  await savePublishedSiteSetting(local.db, `call-template:${anthropic}`, { revision: 1 });
  const legacySnippetKey = `call-template:${anthropic}:${anthropicCurl.language}`;
  await savePublishedSiteSetting(local.db, legacySnippetKey, { code: anthropicCurl.code, revision: 1 });
  await savePublishedSiteSetting(local.db, legacySnippetKey, { code: legacyCode, revision: 2 });
  const { templates: upgradedTemplates } = await (await request(adminPath, { cookie: operator })).json();
  assert.deepEqual(upgradedTemplates.find(({ id }) => id === anthropic)?.snippets, [
    { language: anthropicCurl.language, code: legacyCode, revision: 2 }, ...otherAnthropicDefaults,
  ]);
  const anthropicDraft = { templateId: anthropic, language: anthropicCurl.language, code: anthropicCurl.code, expectedRevision: 0 };
  const staleAnthropic = await request(adminPath, { cookie: operator, body: anthropicDraft });
  assert.equal(staleAnthropic.status, 409);
  assert.equal((await staleAnthropic.json()).error.code, 'REVISION_CONFLICT');
  const updatedAnthropic = await request(adminPath, { cookie: operator, body: { ...anthropicDraft, expectedRevision: 2 } });
  assert.equal(updatedAnthropic.status, 200);
  assert.deepEqual(await updatedAnthropic.json(), { template: { ...anthropicCurl, revision: 3 } });

  const draft = (index, label = 'edited') => ({
    templateId: builtIn, language: defaults[index].language, code: defaults[index].code.replace('Hello!', label), expectedRevision: 0,
  });
  const curl = draft(0);
  assert.equal((await request(adminPath, { cookie: ops, body: curl })).status, 403);
  assert.equal((await request(adminPath, { cookie: tenant, body: curl })).status, 401);
  assert.equal((await request(tenantPath, { cookie: tenant, body: curl })).status, 405);
  assert.equal((await request(adminPath, { cookie: administrator, requestOrigin: 'https://other.test', body: curl })).status, 403);
  const fakeCredential = 'sk-' + '0'.repeat(32);
  for (const body of [
    { ...curl, templateId: 'constructor' },
    { ...curl, language: '__proto__' },
    { ...curl, expectedRevision: -1 },
    { ...curl, code: curl.code.replace('{{BASE_URL}}', 'https://example.test') },
    { ...curl, code: curl.code + '\n# ' + fakeCredential },
    { ...curl, code: curl.code + ' '.repeat(24_000) },
  ]) {
    const denied = await request(adminPath, { cookie: administrator, body });
    assert.equal(denied.status, 400);
    const error = await denied.json();
    assert.equal(error.error.code, 'INVALID_INPUT');
    assert(!JSON.stringify(error).includes(fakeCredential));
  }

  const competingBodies = [curl, draft(0, 'competing')];
  const competing = await Promise.all(competingBodies.map(body => request(adminPath, { cookie: operator, body })));
  assert.deepEqual(competing.map(response => response.status).sort(), [200, 409]);
  const winner = competing.findIndex(response => response.status === 200);
  const savedCurl = { language: curl.language, code: competingBodies[winner].code, revision: 1 };
  assert.deepEqual(await competing[winner].json(), { template: savedCurl });
  assert.equal((await competing[1 - winner].json()).error.code, 'REVISION_CONFLICT');
  const retry = await request(adminPath, { cookie: operator, body: competingBodies[winner] });
  assert.deepEqual(await retry.json(), { template: savedCurl });
  const python = draft(1);
  const savedPython = { language: python.language, code: python.code, revision: 1 };
  assert.deepEqual(await (await request(adminPath, { cookie: operator, body: python })).json(), { template: savedPython });
  const shared = [savedCurl, savedPython, ...defaults.slice(2)];
  assert.deepEqual(await (await request(tenantPath, { cookie: tenant })).json(), chatExample(shared));

  const [streamCurl, ...otherStreamDefaults] = initialTemplates.find(({ id }) => id === streaming).snippets;
  const legacyStreamCode = streamCurl.code + '\n# Previous operator example';
  await savePublishedSiteSetting(local.db, `call-template:${streaming}`, { revision: 1 });
  await savePublishedSiteSetting(local.db, `call-template:${streaming}:${streamCurl.language}`, { code: legacyStreamCode, revision: 1 });
  const streamDraft = { templateId: streaming, language: streamCurl.language, code: streamCurl.code, expectedRevision: 0 };
  const staleStream = await request(adminPath, { cookie: operator, body: streamDraft });
  assert.equal(staleStream.status, 409);
  assert.equal((await staleStream.json()).error.code, 'REVISION_CONFLICT');
  const { canEdit, templates } = await (await request(adminPath, { cookie: administrator })).json();
  assert.equal(canEdit, true);
  assert.deepEqual(templates.find(template => template.id === builtIn)?.snippets, [...shared, ...optionalDefaults]);
  assert.deepEqual(templates.find(template => template.id === streaming)?.snippets, [
    { ...streamCurl, code: legacyStreamCode, revision: 1 }, ...otherStreamDefaults,
  ]);
  const updatedStream = await request(adminPath, { cookie: operator, body: { ...streamDraft, expectedRevision: 1 } });
  assert.equal(updatedStream.status, 200);
  assert.deepEqual(await updatedStream.json(), { template: { ...streamCurl, revision: 2 } });
  assert.deepEqual(await (await request(tenantPath, { cookie: tenant })).json(), chatExample(shared));

  const nodeDraft = draft(defaults.findIndex(({ language }) => language === 'Node.js'), 'Hello from Node.js!');
  const savedNode = { language: 'Node.js', code: nodeDraft.code, revision: 1 };
  const updatedNode = await request(adminPath, { cookie: operator, body: nodeDraft });
  assert.equal(updatedNode.status, 200);
  assert.deepEqual(await updatedNode.json(), { template: savedNode });
  const tenantTemplates = await (await request(tenantPath, { cookie: tenant })).json();
  assert.deepEqual(tenantTemplates, chatExample([...shared.slice(0, -1), savedNode]));

  const optionalLanguage = 'C#（.NET）';
  const optionalCode = [
    'var endpoint = "{{BASE_URL}}/chat/completions";',
    'var model = "{{MODEL_ID}}";',
    '// Set MOMA_API_KEY to YOUR_API_KEY locally.',
    'var apiKey = Environment.GetEnvironmentVariable("MOMA_API_KEY");',
  ].join('\n');
  const optionalDraft = { templateId: builtIn, language: optionalLanguage, code: optionalCode, expectedRevision: 0 };
  assert.equal((await request(adminPath, { cookie: ops, body: optionalDraft })).status, 403);
  assert.equal((await request(tenantPath, { cookie: tenant, body: optionalDraft })).status, 405);
  const storedOptional = await request(adminPath, { cookie: operator, body: optionalDraft });
  const savedOptional = { language: optionalLanguage, code: optionalCode, revision: 1 };
  assert.equal(storedOptional.status, 200);
  assert.deepEqual(await storedOptional.json(), { template: savedOptional });
  assert.deepEqual(
    await (await request(tenantPath, { cookie: tenant })).json(),
    chatExample([...tenantTemplates.scenarios[0].templates, savedOptional]),
  );

  const readOptional = async templateId => {
    const { templates: current } = await (await request(adminPath, { cookie: administrator })).json();
    return current.find(template => template.id === templateId).snippets.find(snippet => snippet.language === optionalLanguage);
  };
  assert.deepEqual(await readOptional(builtIn), savedOptional);
  assert.deepEqual(await readOptional(streaming), { language: optionalLanguage, code: '', revision: 0 });
  const staleClear = await request(adminPath, { cookie: operator, body: { ...optionalDraft, code: '' } });
  assert.equal(staleClear.status, 409);
  assert.equal((await staleClear.json()).error.code, 'REVISION_CONFLICT');
  const clear = { ...optionalDraft, code: '', expectedRevision: 1 };
  for (const editor of [operator, administrator]) {
    const cleared = await request(adminPath, { cookie: editor, body: clear });
    assert.equal(cleared.status, 200);
    assert.deepEqual(await cleared.json(), { template: { language: optionalLanguage, code: '', revision: 2 } });
  }
  assert.deepEqual(await readOptional(builtIn), { language: optionalLanguage, code: '', revision: 2 });
  assert.deepEqual(await (await request(tenantPath, { cookie: tenant })).json(), tenantTemplates);

  const create = (protocol, mode) => ({ action: 'create', protocol, mode });
  for (const protocol of ['Ark Video', 'DashScope Rerank', 'MiniMax Video v2']) {
    assert.equal((await request(adminPath, { cookie: operator, body: create(protocol, '自定义场景') })).status, 400);
  }
  for (const body of [create('', '向量化'), create('Test API', '   '), create('X'.repeat(81), '向量化'),
    create('Test\u202e API', '向量化'), create('Test API', '换\n行'), { action: 'create', templateId: 'custom' }]) {
    assert.equal((await request(adminPath, { cookie: operator, body })).status, 400);
  }
  const customDraft = create('Partner API', '图片描述');
  assert.equal((await request(adminPath, { cookie: ops, body: customDraft })).status, 403);
  assert.equal((await request(adminPath, { cookie: tenant, body: customDraft })).status, 401);
  assert.equal((await request(adminPath, { cookie: administrator, requestOrigin: 'https://other.test', body: customDraft })).status, 403);

  const newTemplates = await Promise.all([customDraft, create(' partner  api ', ' 图片描述 ')]
    .map(body => request(adminPath, { cookie: operator, body })));
  assert.deepEqual(newTemplates.map(response => response.status).sort(), [201, 409]);
  const { template: added } = await newTemplates.find(response => response.status === 201).json();
  assert.match(added.id, /^custom-[0-9a-f]{64}$/);
  assert.equal(added.custom, true);
  assert.equal(added.referenceCount, 0);
  assert.equal(added.mode, '图片描述');
  const blankSnippets = [...defaults, ...optionalDefaults].map(({ language }) => ({ language, code: '', revision: 0 }));
  assert.deepEqual(added.snippets, blankSnippets);
  assert.equal((await newTemplates.find(response => response.status === 409).json()).error.code, 'TEMPLATE_EXISTS');

  const readTemplate = async id => {
    const { templates: current } = await (await request(adminPath, { cookie: administrator })).json();
    return current.find(template => template.id === id);
  };
  const remove = ({ id, snippets }) => ({
    action: 'delete', templateId: id, confirmed: true,
    expectedRevisions: Object.fromEntries(snippets.map(({ language, revision }) => [language, revision])),
  });
  const rejectDelete = async (body, status, code) => {
    const response = await request(adminPath, { cookie: operator, body });
    assert.equal(response.status, status);
    assert.equal((await response.json()).error.code, code);
  };
  const deletion = remove(added);
  assert.equal((await request(adminPath, { cookie: tenant, body: deletion })).status, 401);
  assert.equal((await request(adminPath, { cookie: ops, body: deletion })).status, 403);
  assert.equal((await request(adminPath, { cookie: operator, requestOrigin: 'https://other.test', body: deletion })).status, 403);
  await rejectDelete({ ...deletion, confirmed: false }, 400, 'INVALID_INPUT');
  await rejectDelete({ ...deletion, expectedRevisions: { cURL: 0 } }, 400, 'INVALID_INPUT');
  await rejectDelete({ ...deletion, templateId: builtIn }, 409, 'BUILTIN_TEMPLATE');
  await rejectDelete({ ...deletion, templateId: 'openai-embeddings' }, 409, 'BUILTIN_TEMPLATE');
  assert.deepEqual(await readTemplate(added.id), added);
  const reusedProtocol = await request(adminPath, { cookie: administrator, body: create(' OPENAI CHAT ', '工具调用') });
  assert.equal(reusedProtocol.status, 201);
  assert.equal((await reusedProtocol.json()).template.protocol, 'OpenAI Chat');
  const reusedCustomProtocol = await request(adminPath, { cookie: administrator, body: create('PARTNER API', '向量化') });
  assert.equal(reusedCustomProtocol.status, 201);
  assert.equal((await reusedCustomProtocol.json()).template.protocol, added.protocol);

  const addedCurl = { ...curl, templateId: added.id, expectedRevision: 0 };
  const savedCustom = { language: 'cURL', code: curl.code, revision: 1 };
  const savedCustomResult = await request(adminPath, { cookie: operator, body: addedCurl });
  assert.equal(savedCustomResult.status, 200);
  assert.deepEqual(await savedCustomResult.json(), { template: savedCustom });
  await rejectDelete(deletion, 409, 'REVISION_CONFLICT');
  assert.deepEqual((await readTemplate(added.id)).snippets[0], savedCustom);
  assert.deepEqual(await (await request(tenantPath, { cookie: tenant })).json(), tenantTemplates);

  const linkedCardId = resourceId('model-card');
  const hiddenCardId = resourceId('model-card');
  const defaultCardId = resourceId('model-card');
  const cardFixture = { content: { name: 'Model card', type: 'text' }, linked: [], shown: [], status: 'listed', scope: { type: 'all' } };
  const storedMeta = JSON.parse(await local.db.prepare('SELECT meta_json FROM model_workspace WHERE id=1').first('meta_json'));
  storedMeta.modelData.marketCards = { ...storedMeta.modelData.marketCards,
    [linkedCardId]: cardFixture,
    [hiddenCardId]: { ...cardFixture, scope: { type: 'selected', tenantIds: ['other-tenant'] } },
    [defaultCardId]: cardFixture,
  };
  await local.db.prepare('UPDATE model_workspace SET meta_json=? WHERE id=1').bind(JSON.stringify(storedMeta)).run();
  const tenantCatalogue = await (await request('/market/catalogue', { cookie: tenant })).text();
  storedMeta.modelData.marketCallExampleTemplateIds = { [linkedCardId]: added.id, [hiddenCardId]: added.id };
  await local.db.prepare('UPDATE model_workspace SET meta_json=? WHERE id=1').bind(JSON.stringify(storedMeta)).run();
  const linked = await readTemplate(added.id);
  assert.equal(linked.referenceCount, 2);
  await rejectDelete(remove(linked), 409, 'TEMPLATE_IN_USE');
  assert.equal(await (await request('/market/catalogue', { cookie: tenant })).text(), tenantCatalogue);
  const examplesFor = cardId => request(`${tenantPath}?card=${encodeURIComponent(cardId)}`, { cookie: tenant });
  const customScenario = { protocol: added.protocol, mode: added.mode, custom: true, templates: [savedCustom] };
  assert.deepEqual(await (await examplesFor(linkedCardId)).json(), { baseUrl, scenarios: [customScenario] });
  const providerCode = { language: 'cURL', code: curl.code, revision: 1 };
  await savePublishedSiteSetting(local.db, 'call-template:ark-video:cURL', providerCode);
  assert.deepEqual((await readTemplate('ark-video')).snippets[0], providerCode);
  for (const id of ['ark-video', 'dashscope-video', 'minimax-video']) {
    assert.equal(await readPublicCallExampleScenarios(local.db, [id]), null);
  }
  storedMeta.modelData.marketCallExampleTemplateIds[linkedCardId] = 'ark-video';
  await local.db.prepare('UPDATE model_workspace SET meta_json=? WHERE id=1').bind(JSON.stringify(storedMeta)).run();
  assert.deepEqual(await (await examplesFor(linkedCardId)).json(), { baseUrl, scenarios: [] });
  storedMeta.modelData.marketAdditionalCallExampleTemplateIds = { [linkedCardId]: ['openai-video', added.id] };
  await local.db.prepare('UPDATE model_workspace SET meta_json=? WHERE id=1').bind(JSON.stringify(storedMeta)).run();
  const video = initialTemplates.find(row => row.id === 'openai-video');
  assert.deepEqual(await (await examplesFor(linkedCardId)).json(), { baseUrl, scenarios: [
    { protocol: 'OpenAI Videos', mode: '视频生成', custom: false, templates: video.snippets.filter(row => row.code) },
    customScenario,
  ] });
  assert.deepEqual((await readTemplate('ark-video')).snippets[0], providerCode);
  storedMeta.modelData.marketCallExampleTemplateIds[linkedCardId] = added.id;
  storedMeta.modelData.marketAdditionalCallExampleTemplateIds = { [linkedCardId]: [builtIn], [hiddenCardId]: [builtIn] };
  await local.db.prepare('UPDATE model_workspace SET meta_json=? WHERE id=1').bind(JSON.stringify(storedMeta)).run();
  assert.deepEqual(await (await examplesFor(linkedCardId)).json(), { baseUrl, scenarios: [customScenario, ...tenantTemplates.scenarios] });
  storedMeta.modelData.marketCallExampleLanguages = { [linkedCardId]: { [builtIn]: ['Python'] } };
  await local.db.prepare('UPDATE model_workspace SET meta_json=? WHERE id=1').bind(JSON.stringify(storedMeta)).run();
  assert.deepEqual(await (await examplesFor(linkedCardId)).json(), {
    baseUrl, scenarios: [customScenario, ...chatExample([savedPython]).scenarios],
  });
  // A cleared language must not expose other languages or the default scenario.
  storedMeta.modelData.marketCallExampleLanguages[linkedCardId] = { [builtIn]: [optionalLanguage] };
  await local.db.prepare('UPDATE model_workspace SET meta_json=? WHERE id=1').bind(JSON.stringify(storedMeta)).run();
  assert.deepEqual(await (await examplesFor(linkedCardId)).json(), { baseUrl, scenarios: [customScenario] });
  delete storedMeta.modelData.marketCallExampleLanguages[linkedCardId];
  await local.db.prepare('UPDATE model_workspace SET meta_json=? WHERE id=1').bind(JSON.stringify(storedMeta)).run();
  assert.deepEqual(await (await examplesFor(defaultCardId)).json(), tenantTemplates);
  assert.equal((await examplesFor(hiddenCardId)).status, 404);
  assert.equal((await examplesFor(resourceId('model-card'))).status, 404);
  assert.equal((await examplesFor('')).status, 400);
  assert.equal((await request(`${tenantPath}?card=${linkedCardId}&project=another-project`, { cookie: tenant })).status, 403);
  const { cards, callExampleCardIds } = await (await request('/market/catalogue?includeCallExamples=1', { cookie: tenant })).json();
  assert.deepEqual(callExampleCardIds, [linkedCardId]);
  assert(!cards.some(card => card.card_id === hiddenCardId));
  const anonymous = await (await request('/market/catalogue?includeCallExamples=1')).json();
  assert.equal(anonymous.callExampleCardIds, undefined);

  const clearedCustom = await request(adminPath, { cookie: operator, body: { ...addedCurl, code: '', expectedRevision: 1 } });
  assert.equal(clearedCustom.status, 200);
  assert.deepEqual((await readTemplate(added.id)).snippets[0], { language: 'cURL', code: '', revision: 2 });
  assert.deepEqual(await (await examplesFor(linkedCardId)).json(), tenantTemplates);
  delete storedMeta.modelData.marketAdditionalCallExampleTemplateIds[linkedCardId];
  await local.db.prepare('UPDATE model_workspace SET meta_json=? WHERE id=1').bind(JSON.stringify(storedMeta)).run();
  assert.deepEqual(await (await examplesFor(linkedCardId)).json(), { baseUrl, scenarios: [] });
  assert.equal((await request(adminPath, { cookie: operator, body: { ...curl, code: '', expectedRevision: 1 } })).status, 400);

  // A hidden card with the custom scenario only as an additional selection still owns a reference.
  storedMeta.modelData.marketCallExampleTemplateIds = { [hiddenCardId]: builtIn };
  storedMeta.modelData.marketAdditionalCallExampleTemplateIds = { [hiddenCardId]: [added.id] };
  await local.db.prepare('UPDATE model_workspace SET meta_json=? WHERE id=1').bind(JSON.stringify(storedMeta)).run();
  const hiddenReference = await readTemplate(added.id);
  assert.equal(hiddenReference.referenceCount, 1);
  await rejectDelete(remove(hiddenReference), 409, 'TEMPLATE_IN_USE');
  delete storedMeta.modelData.marketAdditionalCallExampleTemplateIds[hiddenCardId];
  await local.db.prepare('UPDATE model_workspace SET meta_json=? WHERE id=1').bind(JSON.stringify(storedMeta)).run();
  assert.equal((await readTemplate(added.id)).referenceCount, 0);

  const extraLanguage = { ...optionalDraft, templateId: added.id };
  assert.equal((await request(adminPath, { cookie: operator, body: extraLanguage })).status, 200);
  await rejectDelete(remove(hiddenReference), 409, 'REVISION_CONFLICT');
  const confirmed = remove(await readTemplate(added.id));
  const removed = await request(adminPath, { cookie: operator, body: confirmed });
  assert.equal(removed.status, 200);
  assert.deepEqual(await removed.json(), { deleted: true });
  assert.equal(await readTemplate(added.id), undefined);
  assert.deepEqual(await (await request(tenantPath, { cookie: tenant })).json(), tenantTemplates);
  const recreated = (await (await request(adminPath, { cookie: administrator, body: customDraft })).json()).template;
  assert.notEqual(recreated.id, added.id);
  assert.deepEqual(recreated.snippets, blankSnippets);
  await rejectDelete(confirmed, 404, 'TEMPLATE_NOT_FOUND');
  // An edit that already read the previous template must not write back an orphan snippet.
  assert.equal(await saveCallExampleSnippet(local.db, added, 'Python', python.code, 0), null);
  assert.equal(await local.db.prepare("SELECT COUNT(*) FROM simulation_records WHERE kind GLOB ? AND id='published'")
    .bind('call-template:' + added.id + '*').first('COUNT(*)'), 0);
  assert.deepEqual(await readTemplate(recreated.id), recreated);
  assert.equal((await request(adminPath, { cookie: administrator, body: remove(recreated) })).status, 200);
});
