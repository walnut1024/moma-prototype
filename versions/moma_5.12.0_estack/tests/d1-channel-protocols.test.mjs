import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { startLocalBackend } from '../database/local-runtime.js';
import { domainModelWorkspace } from '../src/mock/model-fields.js';
import { providerApiKeysDraft } from '../src/admin-v2/provider-management.js';
import { connectionKeys } from '../src/admin-v2/connection-state.js';

test('Responses channel selection persists through HTTP/D1 and invalid choices roll back', {timeout:60000},async()=>{
 const accessCode=randomBytes(24).toString('hex'),local=await startLocalBackend({demo:true,loginHashes:{'admin-001':createHash('sha256').update(accessCode).digest('hex')}});let cookie='';
 const request=(path,body)=>local.runtime.dispatchFetch('https://example.test/api/v1'+path,{method:body?'POST':'GET',headers:{...(cookie?{cookie}:{}),...(body?{origin:'https://example.test','x-moma-request':'1','content-type':'application/json','idempotency-key':body.operationId || crypto.randomUUID()}: {})},...(body?{body:JSON.stringify(body)}:{})});
 const read=async()=>domainModelWorkspace(await(await request('/model-operations')).json());
 const command=(state,data)=>({operationId:crypto.randomUUID(),expectedRevision:state.revision,action:{type:'modelOperations',operation:'supplierChannelRegister',data}});
 try{
  assert.equal((await request('/model-operations')).status,401);
  const login=await request('/auth/login',{accountId:'admin-001',accessCode});assert.equal(login.status,200);cookie=login.headers.get('set-cookie').split(';')[0];
  let state=await read();const provider=state.providers.find(row=>row.id==='provider-moma'),model=provider.catalogModels.find(row=>row.type==='text');
  const data={providerId:provider.id,modelId:model.modelId,name:'D1 Responses 接入',upstreamModelId:'vendor/responses',baseUrl:'https://responses.example.invalid/v1',protocol:'OpenAI',interfaceType:'openai-responses',authMode:'group',keyGroupId:'default',scenarios:[]};
  const before=structuredClone(state);const bad=await request('/model-operations/commands',command(state,{...data,interfaceType:'unsupported'}));assert.equal(bad.status,422);assert.deepEqual(await read(),before);
  const body=command(state,data),response=await request('/model-operations/commands',body);assert.equal(response.status,200,await response.clone().text());const receipt=await response.json();
  assert.deepEqual(await(await request('/model-operations/commands',body)).json(),receipt);
  state=await read();const endpoint=state.endpoints.find(row=>row.name===data.name);assert.equal(endpoint.interfaceType,'openai-responses');assert.equal(endpoint.protocol,'OpenAI');
  const stored=JSON.parse(await local.db.prepare('SELECT record_json FROM channels WHERE id=?').bind(endpoint.id).first('record_json'));assert.equal(stored.interfaceType,'openai-responses');
  for(const key of ['models','modelSalePrices','serviceRoutes','supplyPrices'])assert.deepEqual(state[key],before[key],key);
  assert.equal((await local.db.prepare('PRAGMA foreign_key_check').all()).results.length,0);
 }finally{await local.runtime.dispose();}
});

test('HTTP/D1 derives new connection endpoints and enforces separate upstream key limits', async t => {
  const accessCode = randomBytes(24).toString('hex');
  const hash = createHash('sha256').update(accessCode).digest('hex');
  const local = await startLocalBackend({demo:true, loginHashes:{'admin-001':hash}});
  t.after(() => local.runtime.dispose());
  let cookie;
  function request(path, body) {
    const headers = cookie ? {cookie} : {};
    if (body) Object.assign(headers, {origin:'https://example.test', 'content-type':'application/json', 'x-moma-request':'1'});
    if (body?.operationId) headers['idempotency-key'] = body.operationId;
    return local.runtime.dispatchFetch('https://example.test/api/v1' + path, {
      method:body ? 'POST' : 'GET', headers, body:body ? JSON.stringify(body) : undefined,
    });
  }
  const login = await request('/auth/login', {accountId:'admin-001', accessCode});
  assert.equal(login.status, 200);
  cookie = login.headers.get('set-cookie').split(';')[0];
  const read = async () => domainModelWorkspace(await (await request('/model-operations')).json());
  let state = await read();
  const {apiKeys:defaultKeys} = await providerApiKeysDraft(['qa-format-endpoint-key']);
  const modern = {providerId:'provider-moma', channelSourceType:'thirdParty',
    baseUrl:'https://endpoint-contract.example.invalid/api/v1/', authMode:'independent', timeoutSeconds:60};
  const alternatePath = '/services/aigc/image2video/video-synthesis';
  const defaultVideoPath = '/services/aigc/video-generation/video-synthesis';
  function command(operation, data) {
    return request('/model-operations/commands', {
      operationId:crypto.randomUUID(), expectedRevision:state.revision,
      action:{type:'modelOperations', operation, data},
    });
  }
  function create(fields, name, keys = defaultKeys) {
    const creationId = crypto.randomUUID();
    return command('channelDirectoryCreate', {...modern, keyStrategy:'priority', ...fields, rows:[{creationId, name, keys}]});
  }

  const rejected = await create({modelProtocol:'dashscope-video', endpointPath:alternatePath}, 'D1 拒绝覆盖端点');
  assert.equal(rejected.status, 422);
  assert.match((await rejected.json()).error.message, /接口端点由接口格式/);
  const missingFormat = await create({}, 'D1 缺少接口格式');
  assert.equal((await create({modelProtocol:'rerank'}, 'D1 未指定厂商')).status, 422);
  assert.equal((await create({modelProtocol:'minimax-video'}, 'D1 不支持新建第一版视频')).status, 422);
  assert.equal((await create({modelProtocol:'cohere-rerank-v2'}, 'D1 版本不匹配')).status, 422);
  assert.equal(missingFormat.status, 422);
  assert.match((await missingFormat.json()).error.message, /请选择接口格式/);
  const afterRejection = await read();
  assert.equal(afterRejection.revision, state.revision);
  assert.deepEqual(afterRejection.endpoints, state.endpoints);

  const cases = [
    [{modelProtocol:'openai-embeddings'}, 'D1 向量连接', '/embeddings'],
    [{modelProtocol:'cohere-rerank-v1'}, 'D1 重排序连接', '/rerank'],
    [{modelProtocol:'cohere-rerank-v2', baseUrl:'https://example.invalid/v2/'}, 'D1 重排序第二版', '/rerank'],
    [{modelProtocol:'dashscope-rerank', baseUrl:'https://example.invalid/compatible-api/v1/'}, 'D1 百炼重排序', '/reranks'],
    [{modelProtocol:'minimax-video-v2', baseUrl:'https://example.invalid/'}, 'D1 视频第二版', '/v2/video_generation'],
    [{modelProtocol:'gemini', baseUrl:'https://example.invalid/'}, 'D1 多模态', '/v1beta/models/{model}:generateContent'],
    [{modelProtocol:'openai-responses'}, 'D1 自动端点', '/responses'],
    [{modelProtocol:'dashscope-video', endpointPath:defaultVideoPath}, 'D1 正确端点', defaultVideoPath],
    [{channelSourceType:undefined, modelProtocol:'dashscope-video', endpointPath:alternatePath}, 'D1 旧入口自定义端点', alternatePath],
  ];
  for (const [fields, name, path] of cases) {
    const response = await create(fields, name);
    assert.equal(response.status, 200, await response.clone().text());
    state = await read();
    const endpoint = state.endpoints.find(row => row.name === name);
    assert.equal(endpoint.modelProtocol, fields.modelProtocol);
    assert.equal(endpoint.endpointPath, path);
    const stored = await local.db.prepare('SELECT base_url, record_json FROM channels WHERE id=?').bind(endpoint.id).first();
    assert.equal(stored.base_url, (fields.baseUrl || modern.baseUrl).slice(0, -1));
    assert.equal(JSON.parse(stored.record_json).endpointPath, path);
  }

  await t.test('retrieval protocols discover and test only their own model task under the configured URL prefix', async () => {
    const simulate = (path, data) => request('/simulation/' + path, {operationId:crypto.randomUUID(), ...data});
    for (const [modelProtocol, type, endpointPath] of [
      ['openai-embeddings', 'embedding', '/embeddings'], ['cohere-rerank-v1', 'rerank', '/rerank'],
    ]) {
      const endpoint = state.endpoints.find(row => row.modelProtocol === modelProtocol && row.baseUrl === modern.baseUrl.slice(0, -1));
      const created = await simulate('channels', {
        providerId:endpoint.providerId, name:endpoint.name, interfaceType:endpoint.interfaceType, baseUrl:endpoint.baseUrl,
        modelProtocol, endpointPath:endpoint.endpointPath, clientChannelId:endpoint.id, credentialId:crypto.randomUUID(),
      });
      assert.equal(created.status, 200, await created.clone().text());
      const channelId = (await created.json()).result.id;
      const response = await simulate('discover', {channelId});
      assert.equal(response.status, 200);
      const {result} = await response.json();
      assert.deepEqual(result.request, {method:'GET', url:modern.baseUrl + 'models'});
      assert.ok(result.models.length && result.models.every(model => model.type === type));
      const model = {id:crypto.randomUUID(), upstreamModelId:result.models[0].id, type};
      const rejected = await simulate('tests', {channelId, models:[{...model, type:type === 'rerank' ? 'embedding' : 'rerank'}]});
      assert.equal(rejected.status, 422);
      const tested = await simulate('tests', {channelId, models:[model]});
      assert.equal(tested.status, 200);
      assert.deepEqual((await tested.json()).result.items[0].request, {method:'POST', url:endpoint.baseUrl + endpointPath});
    }
    state = await read();
  });

  await t.test('manual directory creation rejects built-in inference and retains legacy connection authentication', async () => {
    const profile = {name:'D1 自有推理服务商', code:'d1-self-hosted', sourceType:'selfHosted'};
    const providerCreated = await command('provider', {operation:'create', values:profile});
    assert.equal(providerCreated.status, 200, await providerCreated.clone().text());
    state = await read();
    const provider = state.providers.find(row => row.code === profile.code);
    const selfHosted = {providerId:provider.id, channelSourceType:undefined, modelProtocol:'openai',
      baseUrl:'http://self-hosted.example.invalid/v1', authMode:'none'};
    const badCases = [
      [{modelProtocol:'openai'}, /独立密钥数量/],
      [{modelProtocol:'openai', authMode:'none'}, /仅自有模型推理服务/],
      [{...selfHosted, channelSourceType:'thirdParty'}, /匹配连接类型/],
      [{...selfHosted, channelSourceType:'selfHosted'}, /内置模型推理服务中选择模型实例/],
    ];
    for (const [options, error] of badCases) {
      const rejected = await create(options, 'D1 拒绝第三方无密钥', []);
      assert.equal(rejected.status, 422, await rejected.clone().text());
      assert.match((await rejected.json()).error.message, error);
    }
    assert.deepEqual(await read(), state);

    const withoutKeys = await create(selfHosted, 'D1 自有推理无密钥', []);
    assert.equal(withoutKeys.status, 200, await withoutKeys.clone().text());
    state = await read();
    const endpoint = state.endpoints.find(row => row.name === 'D1 自有推理无密钥');
    assert.equal(endpoint.channelSourceType, undefined);
    assert.equal(endpoint.authMode, 'none');
    assert.equal(connectionKeys(endpoint, provider, true).length, 0);
    const stored = JSON.parse(await local.db.prepare('SELECT record_json FROM channels WHERE id=?')
      .bind(endpoint.id).first('record_json'));
    assert.equal(stored.authMode, 'none');
    assert.deepEqual(stored.apiKeys, []);

    const edit = {providerId:provider.id, endpointId:endpoint.id, baseUrl:endpoint.baseUrl,
      expectedUpdatedAt:endpoint.updatedAt, expectedProviderUpdatedAt:provider.updatedAt};
    const reclassified = await command('supplierChannelEdit', {...edit, channelSourceType:'thirdParty'});
    assert.equal(reclassified.status, 422, await reclassified.clone().text());
    assert.match((await reclassified.json()).error.message, /第三方模型服务须配置上游 API 密钥/);
    assert.deepEqual(await read(), state);
    const note = await command('supplierChannelEdit', {...edit, note:'无密钥自有推理连接'});
    assert.equal(note.status, 200, await note.clone().text());
    state = await read();
    assert.equal(state.endpoints.find(row => row.id === endpoint.id).directoryNote, '无密钥自有推理连接');

    const withKey = await create({...selfHosted, authMode:'independent'}, 'D1 自有推理带密钥');
    assert.equal(withKey.status, 200, await withKey.clone().text());
    state = await read();
    const authenticated = state.endpoints.find(row => row.name === 'D1 自有推理带密钥');
    assert.deepEqual(connectionKeys(authenticated, provider, true).map(row => row.fingerprint),
      defaultKeys.map(row => row.fingerprint));
  });

  const profile = {name:'D1 密钥上限服务商', code:'d1-key-cap', sourceType:'thirdParty'};
  const providerCreated = await command('provider', {operation:'create', values:profile});
  assert.equal(providerCreated.status, 200, await providerCreated.clone().text());
  state = await read();
  const providerId = state.providers.find(row => row.code === profile.code).id;
  const shared = () => state.providers.find(row => row.id === providerId).apiKeys ?? [];
  const fields = {providerId, modelProtocol:'openai'};
  const secrets = Array.from({length:12}, (_, index) => `qa-directory-key-limit-${index}`);
  const {apiKeys:keys} = await providerApiKeysDraft(secrets);
  const overLimit = await create(fields, 'D1 提交六把连接密钥', keys.slice(0, 6));
  assert.equal(overLimit.status, 422);
  assert.match((await overLimit.json()).error.message, /每个连接最多配置 5 把/);
  assert.deepEqual(await read(), state);
  const created = await create(fields, 'D1 提交五把连接密钥', keys.slice(0, 5));
  assert.equal(created.status, 200, await created.clone().text());
  state = await read();
  const endpoint = state.endpoints.find(row => row.name === 'D1 提交五把连接密钥');
  const privateKeys = JSON.parse(await local.db.prepare('SELECT record_json FROM channels WHERE id=?')
    .bind(endpoint.id).first('record_json')).apiKeys;
  assert.deepEqual(privateKeys.map(row => row.fingerprint), keys.slice(0, 5).map(row => row.fingerprint));
  assert.deepEqual(shared(), []);

  const addToPool = apiKeys => command('provider', {operation:'addApiKeys', objectId:providerId, values:{apiKeys, standalone:true}});
  const firstFour = await addToPool(keys.slice(6, 10));
  assert.equal(firstFour.status, 200, await firstFour.clone().text());
  state = await read();
  assert.equal(shared().length, 4);
  const tooMany = await addToPool(keys.slice(10, 12));
  assert.equal(tooMany.status, 422);
  assert.match((await tooMany.json()).error.message, /上游 API 密钥池最多配置 5 把/);
  assert.deepEqual(await read(), state);
  const fifth = await addToPool(keys.slice(10, 11));
  assert.equal(fifth.status, 200, await fifth.clone().text());
  state = await read();
  assert.deepEqual(shared().map(row => row.fingerprint), keys.slice(6, 11).map(row => row.fingerprint));
  assert.equal((await addToPool(keys.slice(11))).status, 422);
  assert.deepEqual(await read(), state);
  for (const secret of secrets) assert(!JSON.stringify(state).includes(secret));
});
