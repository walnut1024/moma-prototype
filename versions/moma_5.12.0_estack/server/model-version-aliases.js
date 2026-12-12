import { resolveChannelAssociationModel } from '../src/admin-v2/channel-association-model.js';
import { classificationIndex, modelClassification, modelClassificationFor } from '../src/admin-v2/model-classification.js';
import { libraryRecord } from '../src/admin-v2/model-library.js';
import { registeredServiceUpstreams } from '../src/admin-v2/service-model-mappings.js';
import { isResourceId, resourceId } from '../src/resource-id.mjs';
import { receipt, save } from './model-commands.js';
import { independentModelServiceSql, loadModelWorkspace } from './model-repository.js';
import { modelServiceSupply } from './model-service-sales.js';

export const versionAliasKind = 'model-version-alias';
const records = 'SELECT payload_json FROM simulation_records WHERE kind=?';
const fail = (status, code, message) => { throw Object.assign(new Error(message), { status, code }); };
const conflict = () => fail(409, 'REVISION_CONFLICT', '模型别名已变化，请载入最新配置后重试');
const unavailable = () => fail(409, 'ALIAS_TARGET_UNAVAILABLE', '目标模型服务不可用或缺少明确的模型资料');
const familyMismatch = () => fail(409, 'ALIAS_FAMILY_MISMATCH', '请选择同一模型系列及同类型的模型服务');

export const validModelVersionAlias = value => typeof value === 'string' && value.length <= 128 &&
  /^(?:[a-z0-9][a-z0-9._-]*\/)*[a-z0-9][a-z0-9._-]*-latest$/.test(value);

export async function findModelVersionAlias(db, alias) {
  const raw = await db.prepare(records + " AND json_extract(payload_json,'$.alias')=?").bind(versionAliasKind, alias).first('payload_json');
  return raw ? JSON.parse(raw) : null;
}

function aliasTarget(workspace, service, index, upstreams) {
  if (!service.listed || !service.type) return null;
  const routes = modelServiceSupply(workspace, service, Date.now(), null, { runtime: true, upstreams });
  const families = new Map();
  for (const { channel } of routes) {
    let material;
    try {
      const resolved = resolveChannelAssociationModel(workspace, channel.provider, channel);
      material = libraryRecord(workspace, resolved.id);
    } catch { return null; }
    if (!material) return null;
    const { series } = modelClassificationFor(index, material);
    families.set(series?.id || 'material:' + material.id, series?.name || material.name);
  }
  if (families.size !== 1) return null;
  const [[familyKey, familyName]] = families;
  const { id, name, callId, type } = service;
  return { id, name, callId, familyKey, familyName, type };
}

function aliasTargets(workspace, services) {
  const index = classificationIndex(modelClassification(workspace));
  const upstreams = new Map(registeredServiceUpstreams(workspace).map(row => [row.id, row]));
  return services.map(service => aliasTarget(workspace, service, index, upstreams)).filter(Boolean);
}

const sameFamily = (row, target) => Boolean(target && target.familyKey === row.familyKey && target.type === row.type);

export function assertModelVersionAliasTarget(workspace, service, row) {
  const [target] = aliasTargets(workspace, [service]);
  if (!target || !sameFamily(row, target)) unavailable();
}

const independentServices = `SELECT n.record_json FROM new_model_services n
  WHERE n.deleted_at IS NULL AND ${independentModelServiceSql}`;

export async function modelVersionAliases(db, actor) {
  const [[aliases, services], workspace] = await Promise.all([
    db.batch([
      db.prepare(records + " ORDER BY json_extract(payload_json,'$.alias')").bind(versionAliasKind),
      db.prepare(independentServices + " AND json_extract(n.record_json,'$.listed')=1"),
    ]),
    loadModelWorkspace(db, actor, { command: true, simulation: false }),
  ]);
  const targets = aliasTargets(workspace, services.results.map(row => JSON.parse(row.record_json)));
  const byId = new Map(targets.map(target => [target.id, target]));
  const rows = aliases.results.map(({ payload_json }) => {
    const row = JSON.parse(payload_json), target = byId.get(row.targetServiceId);
    return { ...row, targetAvailable: sameFamily(row, target),
      ...(target && { targetServiceName: target.name, targetCallId: target.callId }) };
  });
  return { rows, targets };
}

async function fixedModelIdExists(db, alias) {
  const [service, offer] = await db.batch([
    db.prepare('SELECT 1 AS found FROM new_model_services WHERE call_id=? LIMIT 1').bind(alias),
    db.prepare('SELECT 1 AS found FROM offers WHERE id=? LIMIT 1').bind(alias),
  ]);
  return service.results.length > 0 || offer.results.length > 0;
}

export async function changeModelVersionAlias(db, actor, command, key, { beforeCommit } = {}) {
  const { action, id, revision, operationId, row } = command;
  if (!['save', 'delete'].includes(action) || !isResourceId(id, versionAliasKind) || !isResourceId(operationId, 'operation') || key !== operationId ||
      !Number.isSafeInteger(revision) || revision < 0 || revision >= Number.MAX_SAFE_INTEGER ||
      (action === 'delete' ? revision === 0 || row !== undefined : !row || row.id !== id || Object.keys(row).length !== 3 ||
        !validModelVersionAlias(row.alias) || !isResourceId(row.targetServiceId, 'model-service'))) {
    fail(400, 'INVALID_INPUT', '请填写有效的模型别名和目标模型服务');
  }
  const input = JSON.stringify([action, id, revision, operationId, row?.alias, row?.targetServiceId]);
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input)));
  const hash = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  const committed = await receipt(db, actor, key, hash, operationId);
  if (committed) return committed;

  const [state, aliases] = await db.batch([
    db.prepare('SELECT commit_seq FROM db_state WHERE id=1'),
    db.prepare(records + ' AND id=?').bind(versionAliasKind, id),
  ]);
  const encoded = aliases.results[0]?.payload_json;
  const before = encoded ? JSON.parse(encoded) : null;
  if ((before?.revision ?? 0) !== revision) conflict();
  const seq = state.results[0].commit_seq, at = Date.now();
  let next = null, write, label;
  if (action === 'save') {
    if (before && before.alias !== row.alias) fail(400, 'INVALID_INPUT', '模型别名创建后不可修改');
    if (!before) {
      if (await findModelVersionAlias(db, row.alias)) fail(409, 'DUPLICATE_ALIAS', '模型别名已存在');
      if (await fixedModelIdExists(db, row.alias)) fail(409, 'DUPLICATE_CALL_ID', '模型别名与已有模型 ID 冲突');
    }
    const [service, workspace] = await Promise.all([
      db.prepare(independentServices + ' AND n.id=?').bind(row.targetServiceId).first('record_json'),
      loadModelWorkspace(db, actor, { command: true, simulation: false }),
    ]);
    const [target] = service ? aliasTargets(workspace, [JSON.parse(service)]) : [];
    if (!target) unavailable();
    if (before && !sameFamily(before, target)) familyMismatch();
    next = { ...row, revision: revision + 1, updatedAt: new Date(at).toISOString(), familyKey: target.familyKey,
      familyName: target.familyName, type: target.type, targetServiceName: target.name, targetCallId: target.callId };
    write = db.prepare(`INSERT INTO simulation_records(kind,id,payload_json) VALUES(?,?,?)
      ON CONFLICT(kind,id) DO UPDATE SET payload_json=excluded.payload_json`).bind(versionAliasKind, id, JSON.stringify(next));
    label = before ? '切换模型别名目标' : '创建模型别名';
  } else {
    write = db.prepare('DELETE FROM simulation_records WHERE kind=? AND id=?').bind(versionAliasKind, id);
    label = '删除模型别名';
  }

  const queued = await beforeCommit?.({ before, next, label });
  if (queued) return queued;
  return save(db, actor, { commitSeq: seq }, key, operationId, hash, versionAliasKind + '.' + action,
    { id, row: next ? { ...next, targetAvailable: true } : null }, [write],
    { id: resourceId('audit-event'), objectId: id, action: label, actorName: actor.name, actor: actor.role,
      result: '成功', before, after: next }, versionAliasKind);
}
