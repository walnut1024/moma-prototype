import { effectiveRoutingStrategy, failoverError, failoverValues, globalRoutingStrategies } from '../src/admin-v2/global-routing-parameters.mjs';
import { isResourceId, resourceId } from '../src/resource-id.mjs';
import { MODEL_TYPES, SERVICE_MODEL_TYPES } from '../src/admin-v2/model-management.js';
import { GROUP_UPSTREAM_MODEL_LIMIT, MAX_BATCH_MODEL_SERVICES, MAX_GROUP_UPSTREAM_MODELS, MAX_SERVICE_PRIORITY_GROUPS, MODEL_ID_LOCKED,
  SERVICE_PRIORITY_GROUP_LIMIT, servicePriorityGroups } from '../src/admin-v2/model-services-new.js';
import { compatibleServiceProtocols, modelServiceProtocolIssue, serviceProtocolCoverage } from '../src/admin-v2/model-service-protocols.js';
import { registeredServiceUpstreams } from '../src/admin-v2/service-model-mappings.js';
import { channelFingerprint } from '../src/admin-v2/provider-channels.js';
import { modelCategory } from '../src/model-types.mjs';
import { commitAdminState } from '../src/admin-v2/state-transaction.js';
import { domainModel } from '../src/mock/model-fields.js';
import { offerKey, salesPaused } from '../src/service-access.mjs';
import { legacyModelServiceOfferId, loadModelWorkspace, modelChanges } from './model-repository.js';
import { receipt } from './model-commands.js';
import { modelServiceSaleStage } from '../src/admin-v2/model-service-sale.mjs';
import { findModelVersionAlias, validModelVersionAlias, versionAliasKind } from './model-version-aliases.js';
import { marketCardsByModel, marketCardsForService } from '../src/market-cards.mjs';

const types = { ...MODEL_TYPES, ...SERVICE_MODEL_TYPES };
const editable = { name: 120, callId: 128, type: 32, note: 240, description: 300, tags: 160, tokenizer: 120 };
const channelText = { id: 200, channelId: 240, name: 240, provider: 240, upstreamId: 240, fingerprint: 32768 };
const fail = (status, code, message) => { throw Object.assign(new Error(message), { status, code }); };
const invalid = message => fail(400, 'INVALID_INPUT', message);
const conflict = () => fail(409, 'REVISION_CONFLICT', '其他页面已更新模型服务，请载入最新配置');
const object = value => value && typeof value === 'object' && !Array.isArray(value);
const positiveInteger = value => Number.isSafeInteger(value) && value > 0;
const validCallId = value => typeof value === 'string' && /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,127}$/.test(value);
const sameProtocols = (a, b) => Array.isArray(a) && Array.isArray(b)
  && a.length === b.length && new Set(b).size === b.length && b.every(protocol => a.includes(protocol));
const exposedRow = row => {
  const { modelId: _modelId, modelName: _modelName, modelDetails: _modelDetails, ...service } = JSON.parse(row.record_json);
  return { ...service, revision: row.revision };
};

function serviceAudit(before, next, actor, label, archiveSale) {
  const service = next || before;
  const ref = (type, id, name, roles) => ({ type, id, name, roles });
  const value = input => ({ state: 'known', value: input });
  const changes = [];
  const resources = [ref('model_service', service.id, service.name, ['target'])];
  let action_code;
  if (label === '删除模型服务') {
    action_code = 'model_service.delete';
    resources[0].roles.push('changed');
    changes.push({ resource_ref: 'model_service:' + service.id, field: 'service_status', before: value('已停服'), after: value('已删除') });
    if (archiveSale) {
      resources.push(ref('model_sale', archiveSale.id, service.name, ['related','changed']));
      changes.push({ resource_ref: 'model_sale:' + archiveSale.id, field: 'sale_status', before: value(archiveSale.status), after: value('已归档') });
    }
  }
  if (label === '启动服务' || label === '停止服务') {
    action_code = next.listed ? 'model_service.start' : 'model_service.stop';
    resources[0].roles.push('changed');
    changes.push({ resource_ref: 'model_service:' + service.id, field: 'service_running', before: value(before.listed), after: value(next.listed) });
  }
  if (before && next) {
    const oldChannels = new Map(before.channels.map(channel => [channel.id, channel]));
    const currentChannels = new Map(next.channels.map(channel => [channel.id, channel]));
    const status = channel => channel ? channel.enabled ? '已启用' : '已停用' : null;
    for (const id of new Set([...oldChannels.keys(), ...currentChannels.keys()])) {
      const prior = oldChannels.get(id), current = currentChannels.get(id);
      if (status(prior) === status(current)) continue;
      action_code ||= 'service_mapping.update';
      resources.push(ref('service_mapping', id, (current || prior).name, ['related','changed']));
      changes.push({ resource_ref: 'service_mapping:' + id, field: 'status', before: value(status(prior)), after: value(status(current)) });
    }
  }
  return { result: '成功', actorName: actor.name, actor: actor.role, ...(action_code && { platformAudit: { action_code, resources, changes } }) };
}

function readFields(source, limits, previous = {}) {
  const result = {};
  for (const [key, limit] of Object.entries(limits)) {
    if (source[key] === undefined) continue;
    if (typeof source[key] !== 'string' || (source[key].length > limit && source[key] !== previous[key])) invalid('模型服务字段无效：' + key);
    result[key] = source[key];
  }
  return result;
}

export async function newModelServices(db) {
  const { results } = await db.prepare(`SELECT id,revision,CASE WHEN deleted_at IS NULL THEN record_json END AS record_json
    FROM new_model_services ORDER BY created_at DESC,id`).all();
  const stored = await db.prepare("SELECT json_extract(reference_json,'$.globalRoutingParameters') AS policy FROM model_workspace WHERE id=1").first('policy');
  const defaults = JSON.parse(stored ?? '{}');
  return {
    defaults: { ...failoverValues(defaults), strategy: effectiveRoutingStrategy(defaults.strategy) },
    rows: results.filter(row => row.record_json).map(exposedRow),
    deletedIds: results.filter(row => !row.record_json).map(row => row.id),
  };
}

async function lifecycleCheck(db, row) {
  const [workspace, sales, references] = await db.batch([
    db.prepare("SELECT json_extract(meta_json,'$.modelData.marketCards') AS cards FROM model_workspace WHERE id=1"),
    db.prepare('SELECT revision,record_json FROM model_service_sales WHERE service_id=?').bind(row.id),
    db.prepare(`WITH target AS (SELECT s.id, ${legacyModelServiceOfferId} AS offer_id FROM new_model_services s WHERE s.id=?)
      SELECT x.offer_id, o.record_id, o.listing_stage, o.material_id, o.revision, o.active_sale_price_id, owner.record_json,
      (o.listing_stage IN ('gray','formal') AND o.market_visible=1 AND owner.market_visible=1) AS listed,
      EXISTS (SELECT 1 FROM model_service_orders WHERE service_id=x.id AND cancelled_at IS NULL)
        OR EXISTS (SELECT 1 FROM market_orders WHERE offer_id=x.offer_id AND cancelled_at IS NULL) AS ordered,
      EXISTS (SELECT 1 FROM token_package_records p, json_each(p.record_json,'$.modelIds') model
        WHERE p.collection='tokenPackages' AND model.value IN (x.id,x.offer_id)) AS packaged,
      EXISTS (SELECT 1 FROM model_workspace w, json_each(w.reference_json,'$.tenants') tenant,
        json_each(tenant.value,'$.modelRules') rule
        WHERE w.id=1 AND json_extract(rule.value,'$.modelId') IN (x.id,x.offer_id))
      OR EXISTS (SELECT 1 FROM model_workspace w, json_each(w.reference_json,'$.tenants') tenant,
        json_each(w.reference_json,'$.grants') grant, json_each(grant.value,'$.modelIds') model
        WHERE w.id=1 AND COALESCE(json_type(tenant.value,'$.modelRules'),'null')<>'array'
          AND json_extract(grant.value,'$.subjectType')='tenant' AND json_extract(grant.value,'$.status')='生效中'
          AND json_extract(grant.value,'$.subjectId')=json_extract(tenant.value,'$.id') AND model.value IN (x.id,x.offer_id)) AS authorized,
      EXISTS (SELECT 1 FROM simulation_records WHERE kind=? AND json_extract(payload_json,'$.targetServiceId')=x.id) AS aliasReferenced,
      EXISTS (SELECT 1 FROM model_workspace w, json_each(w.reference_json,'$.complexityRouting.tiers') tier,
        json_each(tier.value) service WHERE w.id=1 AND service.value=x.id)
      OR EXISTS (SELECT 1 FROM model_workspace WHERE id=1 AND x.id IN (
        json_extract(reference_json,'$.complexityRouting.classifier.modelServiceId'),
        json_extract(reference_json,'$.complexityRouting.classifier.defaultServiceId'))) AS complexityReferenced
      FROM target x LEFT JOIN offers o ON o.record_id=x.offer_id AND o.retired_at IS NULL
        LEFT JOIN services owner ON owner.id=o.service_id AND owner.deleted_at IS NULL`)
      .bind(row.id,versionAliasKind),
  ]);
  const cards = JSON.parse(workspace.results[0]?.cards || '{}');
  const refs = references.results[0];
  const offer = refs.record_json ? refs : null;
  const cardRefs = marketCardsForService(cards,row.id).map(({card}) => ({card,id:row.id}));
  if (refs.offer_id && refs.offer_id !== row.id) cardRefs.push(...marketCardsForService(cards,refs.offer_id).map(({card}) => ({card,id:refs.offer_id})));
  const legacyDefault = Boolean(offer?.listed && !marketCardsByModel(cards).has(offer.material_id));
  const marketLinked = cardRefs.length > 0 || legacyDefault;
  const marketListed = cardRefs.some(({card,id}) => card.status === 'listed' && card.shown?.includes(id))
    || legacyDefault && !cardRefs.some(({id}) => id === offer.record_id);
  const model = offer ? domainModel(JSON.parse(offer.record_json), true) : null;
  const key = model?.serviceMode === 'provider'
    ? offerKey(model.serviceProviders?.find(entry => entry.callId === row.callId && entry.status !== '已移除')) : '';
  const saleRow = sales.results[0];
  const modernStage = saleRow && JSON.parse(saleRow.record_json).stage;
  const legacyStage = offer && (salesPaused(model,key) || offer.listing_stage === 'withdrawn' ? 'paused' : offer.listing_stage);
  const stage = saleRow ? modernStage : legacyStage;
  const sale = ['gray','formal'].includes(stage)
    ? { id: saleRow ? row.id : offer.record_id, name: row.name, callId: row.callId,
      status: stage === 'gray' ? '灰度在售' : '在售', ...(saleRow && { revision:saleRow.revision }) }
    : null;
  const hasSale = saleRow || (offer && (offer.active_sale_price_id || legacyStage !== 'unlisted'));
  const archiveSale = hasSale && ['unlisted','paused'].includes(stage)
    ? { id: saleRow ? row.id : offer.record_id, status: modelServiceSaleStage[stage], revision: (saleRow || offer).revision }
    : null;
  const { ordered, packaged, authorized, aliasReferenced, complexityReferenced } = refs;
  return { marketLinked, marketListed, saleRow, sale, archiveSale, offer, model, key, aliasReferenced, complexityReferenced,
    stopIssue: marketListed ? '请先在模型广场取消展示该服务' : '',
    deleteIssue: aliasReferenced ? '请先切换或删除引用该服务的模型别名'
      : complexityReferenced ? '请先在复杂度路由中解除对该模型服务的引用' : row.listed ? '请先停止模型服务'
      : sale ? '请先在模型售卖中停售该服务' : hasSale && !archiveSale ? '请先核对模型售卖状态'
        : marketLinked ? '请先解除模型广场关联' : authorized || row.grants?.length ? '请先移除组织授权'
        : ordered ? '该模型服务仍有有效订单' : packaged ? '该模型服务仍被套餐引用' : '' };
}

export async function inspectNewModelService(db, id) {
  if (!isResourceId(id, 'model-service')) invalid('模型服务 ID 无效');
  const row = await db.prepare('SELECT record_json,revision FROM new_model_services WHERE id=? AND deleted_at IS NULL').bind(id).first();
  if (!row) fail(404, 'NOT_FOUND', '未找到模型服务');
  const { marketLinked, marketListed, stopIssue, deleteIssue, sale, archiveSale } = await lifecycleCheck(db, exposedRow(row));
  return { revision: row.revision, marketLinked, marketListed, stopIssue, deleteIssue, sale, archiveSale };
}

function saleChanged(sale, expected) {
  return sale?.id !== expected?.id || sale?.status !== expected?.status || sale?.revision !== expected?.revision;
}

export async function changeNewModelService(db, actor, command, key, { beforeCommit } = {}) {
  const { action, id, revision, row, operationId, expectedSale = null } = command;
  if (!['save', 'import', 'delete'].includes(action) || !isResourceId(id, 'model-service')
    || !Number.isSafeInteger(revision) || revision < 0 || revision >= Number.MAX_SAFE_INTEGER
    || !isResourceId(operationId, 'operation') || key !== operationId
    || (action === 'delete' ? row !== undefined || revision === 0 : !object(row) || row.id !== id)
    || (action === 'import' && revision !== 0)) invalid('模型服务操作内容无效');

  const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',
    new TextEncoder().encode(JSON.stringify(command)))), byte => byte.toString(16).padStart(2, '0')).join('');
  const replay = async () => {
    const receipt = await db.prepare('SELECT request_hash,response_json FROM operations WHERE actor_id=? AND idempotency_key=?').bind(actor.id, key).first();
    if (!receipt) return null;
    if (receipt.request_hash !== hash) fail(409, 'IDEMPOTENCY_CONFLICT', '此操作已用于其他请求');
    return JSON.parse(receipt.response_json);
  };
  const committed = await replay();
  if (committed) return committed;

  const [state, rows] = await db.batch([
    db.prepare('SELECT commit_seq FROM db_state WHERE id=1'),
    db.prepare('SELECT * FROM new_model_services WHERE id=?').bind(id),
  ]);
  const seq = state.results[0].commit_seq, prior = rows.results[0];
  if (prior && action === 'import' && prior.imported) {
    return prior.deleted_at == null ? { id, row: exposedRow(prior) } : { id, row: null };
  }
  if (prior?.deleted_at != null || (prior?.revision ?? 0) !== revision) conflict();
  const before = prior ? JSON.parse(prior.record_json) : null;
  const at = Date.now();
  let next, write, label, archiveSale;
  const cascade = [];
  if (action === 'delete') {
    const check = await lifecycleCheck(db, before);
    if (check.aliasReferenced) fail(409, 'MODEL_ALIAS_REFERENCED', check.deleteIssue);
    if (check.complexityReferenced) fail(409, 'COMPLEXITY_ROUTING_REFERENCED', check.deleteIssue);
    if (check.deleteIssue) invalid(check.deleteIssue);
    archiveSale = check.archiveSale;
    if (Object.hasOwn(command, 'expectedSale') && saleChanged(archiveSale, expectedSale)) conflict();
    // 售卖列表和写入均以服务未删除为前提。保留原售卖记录及版本，供历史订单和调用追溯。
    write = db.prepare('UPDATE new_model_services SET deleted_at=?,revision=revision+1 WHERE id=?').bind(at, id);
    label = '删除模型服务';
  } else {
    const imported = action === 'import';
    if (!imported && Object.hasOwn(row, 'serviceMode')) invalid('模型服务不接受服务模式设置');
    if (!imported && (row.modelId || row.modelName || row.modelDetails !== undefined)) invalid('模型服务只关联上游模型');
    const config = readFields(row, imported ? { ...editable, description: 1200 } : editable, before || {});
    const routingStrategy = row.routingStrategy === undefined ? before?.routingStrategy : row.routingStrategy;
    if (routingStrategy !== undefined && routingStrategy !== before?.routingStrategy
      && !globalRoutingStrategies.includes(routingStrategy)) invalid('请选择有效的路由策略');
    const routingCustom = row.routingCustom ?? before?.routingCustom ?? false;
    const failoverCustom = row.failoverCustom ?? before?.failoverCustom ?? false;
    const failover = row.failover ?? before?.failover;
    if (typeof routingCustom !== 'boolean' || typeof failoverCustom !== 'boolean' ||
        (routingCustom && !routingStrategy) || ((failoverCustom || failover !== undefined) && failoverError(failover))) invalid('模型服务策略无效');
    if (!config.name?.trim() || !validCallId(config.callId)
      || (config.type && config.type !== 'other' && !Object.hasOwn(types, config.type)) || !Array.isArray(row.channels)
      || typeof row.listed !== 'boolean' || (row.contextPaused !== undefined && typeof row.contextPaused !== 'boolean')) invalid('模型服务基本信息无效');
    if (before && config.callId !== before.callId) invalid(MODEL_ID_LOCKED);
    const requestedProtocols = row.protocols === undefined ? before?.protocols : row.protocols;
    const type = config.type ?? before?.type;
    const protocolsChanged = before && requestedProtocols !== undefined && !sameProtocols(before.protocols, requestedProtocols);
    if (!imported && (!before || protocolsChanged || (requestedProtocols !== undefined && type !== before.type))) {
      const issue = modelServiceProtocolIssue(requestedProtocols, type, before?.protocols);
      if (issue) invalid(issue);
    }
    const protocols = imported ? undefined : before && !protocolsChanged ? before.protocols : requestedProtocols;
    const protocolService = { protocols, type };
    if (!before) {
      const collision = await db.prepare(`SELECT 1 FROM new_model_services WHERE call_id=?
        UNION ALL SELECT 1 FROM offers WHERE id=? LIMIT 1`).bind(config.callId,config.callId).first();
      if (collision || validModelVersionAlias(config.callId) && await findModelVersionAlias(db, config.callId)) {
        fail(409,'DUPLICATE_CALL_ID','模型 ID已存在');
      }
    }
    const statusChanged = before && before.listed !== row.listed;
    if (statusChanged) {
      const check = await lifecycleCheck(db, before);
      if (!row.listed && check.stopIssue) invalid(check.stopIssue);
      if (!row.listed) {
        const sale = check.sale;
        if (saleChanged(sale, expectedSale)) conflict();
        if (sale && check.saleRow) {
          const event = { id:resourceId('audit-event'), action:'因停服自动停售', objectId:sale.id, objectLabel:sale.name,
            actorId:actor.id, actorName:actor.name, actor:actor.role, result:'成功', sourceModelServiceId:id };
          cascade.push(
            db.prepare(`UPDATE model_service_sales SET revision=revision+1,
              record_json=json_set(record_json,'$.stage','paused','$.updatedAt',?) WHERE service_id=? AND revision=?`)
              .bind(new Date(at).toISOString(),id,sale.revision),
            db.prepare('INSERT INTO audit_events(id,operation_id,entity_type,entity_id,action,diff_json,created_at,record_json) VALUES(?,?,?,?,?,?,?,?)')
              .bind(event.id,operationId,'model-operations',sale.id,event.action,
                JSON.stringify({ before:sale.status, after:'已停售', sourceModelServiceId:id }),at,JSON.stringify(event)),
          );
        } else if (sale) {
          const workspace = await loadModelWorkspace(db, actor, { simulation: false });
          if (workspace.commitSeq !== seq) conflict();
          const stopped = commitAdminState(workspace, {
            type: 'modelOperations', operation: 'pauseSales', modelId: check.model.id,
            data: { offerKey: check.key, confirmed: true, expectedUpdatedAt: check.model.updatedAt },
          }, actor.role);
          const event = { ...stopped.audits[0], action: '因停服自动停售', objectId: sale.id, objectLabel: sale.name,
            actorId: actor.id, actorName: actor.name, sourceModelServiceId: id };
          cascade.push(...modelChanges(db, workspace, stopped),
            db.prepare('INSERT INTO audit_events(id,operation_id,entity_type,entity_id,action,diff_json,created_at,record_json) VALUES(?,?,?,?,?,?,?,?)')
              .bind(event.id, operationId, 'model-operations', sale.id, event.action,
                JSON.stringify({ before: sale.status, after: '已停售', sourceModelServiceId: id }), at, JSON.stringify(event)),
            db.prepare('INSERT INTO audit_models(audit_id,material_id,created_at) VALUES(?,?,?)').bind(event.id, check.offer.material_id, at));
        }
      }
    }
    if (!prior && !imported && (row.listed || row.channels.length)) invalid('请先创建模型服务');
    const channels = row.channels.map(channel => {
      if (!object(channel) || !isResourceId(channel.id, 'service-channel') || typeof channel.enabled !== 'boolean'
        || !Number.isSafeInteger(channel.priority) || channel.priority < 0 || !positiveInteger(channel.weight)
        || !channel.channelId || !channel.fingerprint
        || (channel.context != null && !positiveInteger(channel.context))
        || (channel.simulated !== undefined && typeof channel.simulated !== 'boolean')) invalid('上游模型配置无效');
      return { ...readFields(channel, channelText), enabled: channel.enabled, priority: channel.priority, weight: channel.weight,
        ...(channel.context !== undefined && { context: channel.context }),
        ...(channel.simulated && { simulated: true }) };
    });
    if (new Set(channels.map(channel => channel.id)).size !== channels.length
      || new Set(channels.map(channel => channel.channelId)).size !== channels.length) invalid('上游模型重复');
    if (!imported && config.tokenizer && !row.contextPaused && channels.some(channel => channel.enabled && !positiveInteger(channel.context))) {
      invalid('请为每条已启用的上游模型配置上下文长度');
    }
    const priorities = row.priorityGroups === undefined ? before?.priorityGroups : row.priorityGroups;
    if (priorities !== undefined && (!Array.isArray(priorities) || priorities.some(value => !Number.isSafeInteger(value) || value < 0)
      || new Set(priorities).size !== priorities.length)) invalid('优先级组需为不重复的非负整数');
    const groups = servicePriorityGroups({ priorityGroups: priorities, channels });
    // Previously saved services can reduce over-limit configurations one group or member at a time.
    if (groups.length > MAX_SERVICE_PRIORITY_GROUPS && (!before || groups.length > servicePriorityGroups(before).length)) {
      invalid(SERVICE_PRIORITY_GROUP_LIMIT);
    }
    const previousGroups = Map.groupBy(before?.channels ?? [], channel => channel.priority);
    for (const [priority, members] of Map.groupBy(channels, channel => channel.priority)) {
      if (members.length > Math.max(MAX_GROUP_UPSTREAM_MODELS, previousGroups.get(priority)?.length ?? 0)) {
        invalid(GROUP_UPSTREAM_MODEL_LIMIT);
      }
    }
    const previousChannels = new Map(before?.channels.map(channel => [channel.id, channel]));
    const protocolTypeChanged = protocols && before && modelCategory(protocolService.type) !== modelCategory(before.type);
    const protocolConfigurationChanged = protocolsChanged || protocolTypeChanged;
    const verify = channels.filter(channel => {
      const saved = previousChannels.get(channel.id);
      return !saved || saved.channelId !== channel.channelId || saved.fingerprint !== channel.fingerprint
        || saved.simulated !== channel.simulated || channel.enabled && (!saved.enabled || protocolConfigurationChanged);
    });
    const releaseChanged = row.listed && (!before?.listed || protocolConfigurationChanged || JSON.stringify(channels) !== JSON.stringify(before.channels));
    if (releaseChanged || (!imported && verify.length)) {
      const workspace = await loadModelWorkspace(db, actor, { simulation: false });
      const candidates = new Map(registeredServiceUpstreams(workspace).map(candidate => [candidate.id, candidate]));
      const usableSource = channel => {
        const candidate = candidates.get(channel.channelId);
        return !channel.simulated && candidate && !candidate.reason && channelFingerprint(candidate) === channel.fingerprint ? candidate : null;
      };
      for (const channel of imported ? [] : verify) {
        if (channel.simulated) {
          if (protocols) invalid('请关联与服务协议匹配的已登记上游模型');
          if (!['1', '2', '3'].some(index => channel.channelId === 'mock-service-channel:' + id + ':' + index)
            || channel.fingerprint !== channel.channelId) invalid('连接无效，请重新选择连接');
        } else {
          const source = usableSource(channel);
          if (!source) invalid('上游模型不可用，请更新连接配置');
          if (protocols && !compatibleServiceProtocols(protocolService, source).length) invalid('上游模型与服务协议不匹配');
        }
      }
      if (releaseChanged) {
        const sources = channels.filter(channel => channel.enabled).map(usableSource).filter(Boolean);
        if (!sources.length) invalid('请先关联并启用测试通过的上游模型');
        if (protocols && !serviceProtocolCoverage(protocolService, sources)) invalid('请为每种服务协议关联并启用测试通过的上游模型');
      }
    }
    if (imported && (!Number.isFinite(Date.parse(row.createdAt)) || typeof row.createdBy !== 'string' || !row.createdBy
      || (row.grants !== undefined && (!Array.isArray(row.grants) || row.grants.some(grant => !object(grant) || typeof grant.tenantId !== 'string')))
      || (row.limits !== undefined && !object(row.limits))
      || (row.batch != null && !object(row.batch)))) invalid('浏览器原有记录格式无效');
    const history = imported ? row : before;
    next = { id, ...config, listed: row.listed, channels,
      ...(protocols !== undefined && { protocols, ...(config.type === undefined && before?.type !== undefined && { type: before.type }) }),
      ...(priorities !== undefined && { priorityGroups: groups }),
      ...(before?.controlledOfferId && { controlledOfferId:before.controlledOfferId }),
      routingCustom, failoverCustom, ...(failover && { failover: failoverValues(failover) }),
      ...(routingStrategy !== undefined && { routingStrategy }),
      ...(row.contextPaused !== undefined && { contextPaused: row.contextPaused }),
      ...Object.fromEntries(['grants','limits','batch','modelId','modelName','modelDetails']
        .filter(name => history && Object.hasOwn(history, name)).map(name => [name, history[name]])),
      createdBy: history?.createdBy || actor.name, createdAt: history?.createdAt || new Date(at).toISOString() };
    write = prior
      ? db.prepare('UPDATE new_model_services SET record_json=?,revision=revision+1 WHERE id=?').bind(JSON.stringify(next), id)
      : db.prepare('INSERT INTO new_model_services (id,call_id,revision,record_json,created_at,imported) VALUES (?,?,1,?,?,?)')
        .bind(id, next.callId, JSON.stringify(next), Date.parse(next.createdAt), Number(imported));
    label = statusChanged ? row.listed ? '启动服务' : '停止服务'
      : imported ? '导入模型服务' : prior ? '保存模型服务' : '创建模型服务';
  }

  const response = { id, row: next ? exposedRow({ record_json:JSON.stringify(next), revision:revision+1 }) : null };
  const queued = await beforeCommit?.({ before, next, label, archiveSale, autoPauseSale: cascade.length > 0 });
  if (queued) return queued;
  const changedProtocols = next?.protocols && !sameProtocols(before?.protocols, next.protocols);
  try {
    await db.batch([
      db.prepare('INSERT INTO operations(id,actor_id,session_id,idempotency_key,command,request_hash,expected_commit_seq,http_status,response_json,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)')
        .bind(operationId, actor.id, actor.session_id, key, 'new-model-service.' + action, hash, seq, 200, JSON.stringify(response), at),
      write,
      ...cascade,
      db.prepare('INSERT INTO audit_events(id,operation_id,entity_type,entity_id,action,diff_json,created_at,record_json) VALUES(?,?,?,?,?,?,?,?)')
        .bind(resourceId('audit-event'), operationId, 'new-model-service', id, label,
          JSON.stringify({ before: revision || null, after: next ? revision + 1 : null,
            ...(changedProtocols && { protocols: next.protocols, ...(before && { previousProtocols: before.protocols ?? null }) }) }),
          at, JSON.stringify(serviceAudit(before, next, actor, label, archiveSale))),
    ]);
  } catch (error) {
    if (String(error).includes('session_invalid')) fail(401, 'SESSION_EXPIRED', '会话已失效');
    if (String(error).includes('new_model_services.call_id')) fail(409, 'DUPLICATE_CALL_ID', '模型 ID已存在');
    if (/commit_conflict|UNIQUE constraint/.test(String(error))) {
      const result = await replay();
      if (result) return result;
      conflict();
    }
    throw error;
  }
  return response;
}

export async function batchCreateNewModelServices(db, actor, command, key, { beforeCommit } = {}) {
  const { operationId, rows } = command;
  if (!Array.isArray(rows) || !rows.length || rows.length > MAX_BATCH_MODEL_SERVICES) {
    invalid(`每批请选择 1–${MAX_BATCH_MODEL_SERVICES} 个上游模型`);
  }
  if (!isResourceId(operationId, 'operation') || key !== operationId || rows.some(row => !object(row) || !isResourceId(row.id, 'model-service')
      || typeof row.name !== 'string' || !row.name.trim() || row.name.length > editable.name
      || !validCallId(row.callId) || typeof row.sourceId !== 'string' || !row.sourceId || row.sourceId.length > channelText.channelId
      || typeof row.fingerprint !== 'string' || !row.fingerprint || row.fingerprint.length > channelText.fingerprint)) {
    invalid('批量新建模型服务字段无效');
  }
  if (new Set(rows.map(row => row.id)).size !== rows.length || new Set(rows.map(row => row.sourceId)).size !== rows.length) invalid('批量新建的模型服务或上游模型重复');
  const callIds = new Set();
  for (const { callId } of rows) {
    if (callIds.has(callId)) fail(409, 'DUPLICATE_CALL_ID', `本批模型 ID「${callId}」重复`);
    callIds.add(callId);
  }

  const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',
    new TextEncoder().encode(JSON.stringify(command)))), byte => byte.toString(16).padStart(2, '0')).join('');
  const replay = () => receipt(db, actor, key, hash, operationId);
  const saved = await replay();
  if (saved) return saved;

  const workspace = await loadModelWorkspace(db, actor, { simulation: false });
  const upstreams = new Map(registeredServiceUpstreams(workspace).map(source => [source.id, source]));
  const connections = new Set();
  const at = Date.now();
  const records = rows.map(({ id, name, callId, sourceId, fingerprint, type, note, description, protocols }) => {
    const source = upstreams.get(sourceId);
    if (!source || source.reason || channelFingerprint(source) !== fingerprint) {
      fail(409, 'REVISION_CONFLICT', `模型 ID「${callId}」关联的上游模型不可用或配置已变更，请重新核对`);
    }
    connections.add(source.endpointId);
    const sourceType = modelCategory(source.type);
    const config = readFields({
      type,
      note: typeof note === 'string' ? note.trim() : note,
      description: typeof description === 'string' ? description.trim() : description,
    }, { type: editable.type, note: editable.note, description: editable.description });
    if (config.type && !Object.hasOwn(types, config.type)) invalid('请选择有效的模型类型');
    const modelType = config.type ?? (Object.hasOwn(types, sourceType) ? sourceType : '');
    const issue = modelServiceProtocolIssue(protocols, modelType);
    if (issue) invalid(`模型 ID「${callId}」：${issue}`);
    if (!sameProtocols(protocols, rows[0].protocols)) invalid('本批模型服务请选择相同的服务协议');
    if (!serviceProtocolCoverage({ protocols, type: modelType }, [source])) invalid(`模型 ID「${callId}」关联的上游模型与服务协议不匹配`);
    const channel = readFields({
      id: resourceId('service-channel'), channelId: source.id,
      name: source.sourceName || source.name || source.endpoint.name,
      provider: source.provider.name, upstreamId: source.upstreamModelId, fingerprint,
    }, channelText);
    return {
      id, name, callId, type: modelType, protocols,
      note: config.note ?? '', description: config.description ?? '',
      listed: false, channels: [{ ...channel, enabled: true, priority: 0, weight: 100 }],
      priorityGroups: [0], routingCustom: false, failoverCustom: false,
      createdBy: actor.name, createdAt: new Date(at).toISOString(),
    };
  });
  if (connections.size !== 1) invalid('一次只能从同一个模型连接批量新建');

  // Retired service IDs and fixed offers share the same public model ID namespace as aliases.
  const collision = await db.prepare(`SELECT value AS call_id FROM json_each(?) AS requested
    WHERE EXISTS (SELECT 1 FROM new_model_services WHERE call_id=requested.value)
      OR EXISTS (SELECT 1 FROM offers WHERE id=requested.value)
      OR EXISTS (SELECT 1 FROM simulation_records WHERE kind=? AND json_extract(payload_json,'$.alias')=requested.value)
    LIMIT 1`).bind(JSON.stringify([...callIds]), versionAliasKind).first('call_id');
  if (collision) {
    const committed = await replay();
    if (committed) return committed;
    fail(409, 'DUPLICATE_CALL_ID', `模型 ID「${collision}」已存在`);
  }

  const response = { rows: records.map(row => ({ ...row, revision: 1 })) };
  const label = '批量创建模型服务';
  const queued = await beforeCommit?.({ before: [], next: records, label });
  if (queued) return queued;
  const audits = records.map(row => ({
    id: resourceId('audit-event'), serviceId: row.id, protocols: row.protocols, ...serviceAudit(null, row, actor, label),
  }));
  try {
    await db.batch([
      db.prepare('INSERT INTO operations(id,actor_id,session_id,idempotency_key,command,request_hash,expected_commit_seq,http_status,response_json,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)')
        .bind(operationId, actor.id, actor.session_id, key, 'new-model-service.batchCreate', hash, workspace.commitSeq, 200, JSON.stringify(response), at),
      db.prepare(`INSERT INTO new_model_services (id,call_id,revision,record_json,created_at,imported)
        SELECT json_extract(value,'$.id'),json_extract(value,'$.callId'),1,value,?,0 FROM json_each(?)`)
        .bind(at, JSON.stringify(records)),
      db.prepare(`INSERT INTO audit_events(id,operation_id,entity_type,entity_id,action,diff_json,created_at,record_json)
        SELECT json_extract(value,'$.id'),?,'new-model-service',json_extract(value,'$.serviceId'),?,
          json_object('before',null,'after',1,'protocols',json_extract(value,'$.protocols')),?,json_remove(value,'$.protocols') FROM json_each(?)`)
        .bind(operationId, label, at, JSON.stringify(audits)),
    ]);
  } catch (error) {
    const reason = String(error);
    if (reason.includes('session_invalid')) fail(401, 'SESSION_EXPIRED', '会话已失效');
    if (reason.includes('new_model_services.call_id')) fail(409, 'DUPLICATE_CALL_ID', '模型 ID已存在');
    if (/commit_conflict|UNIQUE constraint/.test(reason)) {
      const committed = await replay();
      if (committed) return committed;
      conflict();
    }
    throw error;
  }
  return response;
}
