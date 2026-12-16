import { loadModelWorkspace, modelChanges } from '../server/model-repository.js';
import { modelVersionAliases, versionAliasKind } from '../server/model-version-aliases.js';
import { connectionFingerprint } from '../src/admin-v2/connection-state.js';
import { modelLibrary } from '../src/admin-v2/model-library.js';
import { modelServiceSampleDefinitions } from '../src/admin-v2/model-service-samples.mjs';
import { channelFingerprint } from '../src/admin-v2/provider-channels.js';
import { registeredServiceUpstreams } from '../src/admin-v2/service-model-mappings.js';
import { modelCategory } from '../src/model-types.mjs';
import { resourceId } from '../src/resource-id.mjs';

const providerId = 'provider-local-preview-models';
const providerName = 'MoMA 模型网关';
const upstreamBaseUrl = 'https://model-gateway.preview.invalid/v1';
const endpointTasks = new Map([
  ['/v1/responses', 'responses'],
  ['/v1/audio/speech', 'speech'],
  ['/v1/audio/transcriptions', 'transcription'],
]);
const samples = modelServiceSampleDefinitions.map(({ endpoints, ...sample }) => ({
  ...(endpoints.includes('/v1/chat/completions') && { protocols: ['openai'] }),
  ...sample,
  task:endpoints.map(path => endpointTasks.get(path)).find(Boolean),
  group:['video', 'rerank'].includes(sample.type) ? sample.type : 'openai',
}));

const endpointProfiles = {
  openai: { name:providerName + ' - 通用推理', protocol:'OpenAI', interfaceType:'openai', addressMode:'base', baseUrl:upstreamBaseUrl },
  video: { name:providerName + ' - 视频生成', protocol:'其他', interfaceType:'custom', addressMode:'task', baseUrl:upstreamBaseUrl + '/videos' },
  rerank: { name:providerName + ' - 检索重排', protocol:'其他', interfaceType:'custom', addressMode:'task', baseUrl:upstreamBaseUrl + '/rerank' },
};
const audioTasks = { speech:'语音合成', transcription:'语音识别' };
const aliases = [
  ['c82cd3af-616a-4a90-a20c-9879d7dac890', 'moma/deepseek-v4-pro-latest', 'moma/deepseek-v4-pro'],
  ['1ab397ec-11d1-47ad-ab71-f19c266eefca', 'moma/glm-5-latest', 'moma/glm-5-3'],
  ['6fbc9c62-011f-46e7-a374-f6bf8e77f102', 'moma/qwen-plus-latest', 'moma/qwen3-5-plus'],
];

async function initializePreviewAliases(db, actor, services, updatedAt) {
  const { targets } = await modelVersionAliases(db, actor);
  const rows = aliases.flatMap(([uuid, alias, callId]) => {
    const service = services.find(row => row.callId === callId);
    if (!service) return [];
    const target = targets.find(row => row.id === service.id);
    if (!target) throw Error('本地演示模型无法设置别名：' + service.name);
    const { id:targetServiceId, name:targetServiceName, callId:targetCallId, familyKey, familyName, type } = target;
    return [{ id:versionAliasKind + '-' + uuid, alias, targetServiceId, targetServiceName, targetCallId,
      familyKey, familyName, type, revision:1, updatedAt }];
  });
  if (!rows.length) return;
  await db.batch([
    db.prepare(`INSERT INTO simulation_records(kind,id,payload_json)
      SELECT ?,json_extract(value,'$.id'),value FROM json_each(?) AS preview
      WHERE NOT EXISTS (SELECT 1 FROM simulation_records WHERE kind=? AND (id=json_extract(preview.value,'$.id')
        OR json_extract(payload_json,'$.alias')=json_extract(preview.value,'$.alias')))
        AND NOT EXISTS (SELECT 1 FROM new_model_services WHERE call_id=json_extract(preview.value,'$.alias'))
        AND NOT EXISTS (SELECT 1 FROM offers WHERE id=json_extract(preview.value,'$.alias'))`)
      .bind(versionAliasKind, JSON.stringify(rows), versionAliasKind),
    db.prepare('UPDATE db_state SET commit_seq=commit_seq+1 WHERE id=1 AND changes()>0'),
  ]);
}

// This initializer runs before the loopback preview starts accepting requests.
export async function initializeModelServicesDemo(db, now = Date.now()) {
  if (await db.prepare('SELECT id FROM suppliers WHERE id=?').bind(providerId).first()) return;
  const { results: pending } = await db.prepare(`SELECT value AS sample FROM json_each(?) AS requested
    WHERE NOT EXISTS (SELECT 1 FROM new_model_services WHERE id=json_extract(requested.value,'$.id') OR call_id=json_extract(requested.value,'$.callId'))
      AND NOT EXISTS (SELECT 1 FROM offers WHERE id=json_extract(requested.value,'$.callId'))
      AND NOT EXISTS (SELECT 1 FROM simulation_records WHERE kind=? AND json_extract(payload_json,'$.alias')=json_extract(requested.value,'$.callId'))`)
    .bind(JSON.stringify(samples), versionAliasKind).all();
  if (!pending.length) return;

  const actor = { id:'admin-001', role:'平台管理员' };
  const before = await loadModelWorkspace(db, actor, { command:true, simulation:false });
  const after = structuredClone(before);
  const library = new Map(modelLibrary(before).map(row => [row.modelId, row]));
  const timestamp = new Date(now).toISOString();
  const stamp = { createdAt:timestamp, updatedAt:timestamp, revision:1 };
  const health = { result:'通过', source:'local-preview', testedAt:timestamp, operator:'模型运营' };
  const provider = { ...stamp, id:providerId, code:providerId, name:providerName, status:'已启用', sourceType:'selfHosted',
    description:'用于模型服务测试的连接', apiKeys:[], catalogModelIds:[], catalogModels:[], catalogConnections:[] };
  const entries = pending.map(row => JSON.parse(row.sample));
  const endpoints = new Map([...new Set(entries.map(row => row.group))].map(group => {
    const id = 'preview-model-endpoint-' + group;
    const endpoint = { ...stamp, ...endpointProfiles[group], id, providerId, channelCode:id,
      supplierChannel:true, authMode:'none', taskUrls:{}, timeoutSeconds:60, configurationRevision:0, status:'运行中', apiKeys:[] };
    endpoint.connectionTest = { ...health, fingerprint:connectionFingerprint(endpoint) };
    return [group, endpoint];
  }));
  const associations = new Map(entries.map(({ slug, name, type, note, task, group }) => {
    const modelId = 'local-preview-' + slug;
    const catalogueModel = library.get(modelId);
    const profile = audioTasks[task] ? { tasks:[audioTasks[task]] } : {};
    const libraryId = catalogueModel?.id || resourceId('model');
    if (!catalogueModel) after.modelTemplates.push({ ...stamp, id:libraryId, modelId, name, type, description:note, profile, capabilities:{} });
    const endpoint = endpoints.get(group);
    const association = { ...stamp, id:resourceId('channel'), modelId, endpointId:endpoint.id, name:endpoint.name,
      sourceName:endpoint.name, origin:'direct', upstreamModelId:slug, type, profile, enabled:true,
      ...(audioTasks[task] && { task }),
      ...(task === 'responses' && { apiAddresses:[{ protocol:'OpenAI', baseUrl:upstreamBaseUrl + '/chat/completions' },
        { protocol:'OpenAI', baseUrl:upstreamBaseUrl + '/responses' }] }),
    };
    provider.catalogModelIds.push(modelId);
    provider.catalogModels.push({ ...stamp, modelId, name, type, libraryId });
    provider.catalogConnections.push(association);
    return [slug, association];
  }));
  after.providers.push(provider);
  after.endpoints.push(...endpoints.values());

  const sources = new Map(registeredServiceUpstreams(after).filter(source => source.provider.id === providerId).map(source => [source.id, source]));
  for (const association of associations.values()) {
    const source = sources.get(association.id);
    if (!source) throw Error('本地演示上游模型未登记');
    association.health = { ...health, fingerprint:channelFingerprint(source), ...(association.task && { task:association.task }) };
  }
  const usable = new Map(registeredServiceUpstreams(after).filter(source => source.provider.id === providerId && !source.reason).map(source => [source.id, source]));
  const records = entries.map(({ id, slug, callId, name, type, note, listed, protocols }, index) => {
    const source = usable.get(associations.get(slug).id);
    if (!source) throw Error('本地演示上游模型不可用：' + name);
    return {
      id, callId, name, type:modelCategory(type), note, listed, protocols, createdBy:'模型运营',
      createdAt:new Date(now - index * 86_400_000).toISOString(),
      channels:[{ id:resourceId('service-channel'), channelId:source.id, name:source.name, provider:source.provider.name,
        upstreamId:source.upstreamModelId, fingerprint:channelFingerprint(source), enabled:true, priority:0, weight:100 }],
      priorityGroups:[0], routingCustom:false, failoverCustom:false,
    };
  });
  after.revision = before.revision + 1;
  after.updatedAt = timestamp;
  await db.batch([
    db.prepare('PRAGMA defer_foreign_keys=ON'),
    ...modelChanges(db, before, after),
    db.prepare(`INSERT INTO new_model_services(id,call_id,revision,record_json,created_at,imported)
      SELECT json_extract(value,'$.id'),json_extract(value,'$.callId'),1,value,?-CAST(key AS INTEGER)*86400000,0 FROM json_each(?)`)
      .bind(now, JSON.stringify(records)),
    db.prepare('UPDATE db_state SET commit_seq=commit_seq+1 WHERE id=1'),
  ]);
  await initializePreviewAliases(db, actor, records, timestamp);
}
