import { PACKAGE_KINDS, PACKAGE_PERIODS, PACKAGE_STATUS, PACKAGE_USER_TYPES, packageFactorRange, packageFactorVersion } from '../src/admin-v2/token-packages.js';
import { resourceId } from '../src/resource-id.mjs';
import { AGREEMENTS } from '../src/site-config.mjs';
import { receipt, save } from './model-commands.js';
import { validateAgreements } from './site-settings.js';

const fail = (status, code, message) => { throw Object.assign(new Error(message), { status, code }); };
const digest = async value => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(value))))]
  .map(byte => byte.toString(16).padStart(2, '0')).join('');

export async function sitePublicationReceipt(db, actor, key, kind, body) {
  const operationId = 'site-publish-' + await digest([actor.id, key]);
  const hash = await digest([kind, body]);
  return { operationId, hash, replay: await receipt(db, actor, key, hash, operationId) };
}

export async function publishSiteSetting(db, actor, key, { kind, recordId = 'published', body, next, label, conflictMessage, beforeCommit }) {
  const idempotencyKey = key ?? resourceId('site-publish');
  if (!/^[A-Za-z0-9:_.-]{1,200}$/.test(idempotencyKey)) fail(400, 'INVALID_INPUT', '操作标识无效');
  const { operationId, hash, replay } = await sitePublicationReceipt(db, actor, idempotencyKey, kind, body);
  if (replay) return next;

  const { commitSeq, payload } = await db.prepare(`SELECT commit_seq AS commitSeq,
    (SELECT payload_json FROM simulation_records WHERE kind=? AND id=?) AS payload
    FROM db_state WHERE id=1`).bind(kind, recordId).first();
  const before = payload ? JSON.parse(payload) : null;
  if ((before?.revision ?? 0) !== next.revision - 1) fail(409, 'REVISION_CONFLICT', conflictMessage);
  const queued = await beforeCommit?.({ before, next, label });
  if (queued) return queued;

  const statements = [db.prepare(`INSERT INTO simulation_records(kind,id,payload_json) VALUES(?,?,?)
    ON CONFLICT(kind,id) DO UPDATE SET payload_json=excluded.payload_json`).bind(kind, recordId, JSON.stringify(next))];
  const audit = { id: resourceId('audit-event'), objectId: kind, action: label, result: '成功',
    actor: actor.role, actorId: actor.id, createdAt: new Date().toISOString(), before: before?.revision ?? 0, after: next.revision };
  // The existing operations ledger confirms replay without retaining a second copy of large site assets.
  await save(db, actor, { commitSeq }, idempotencyKey, operationId, hash, kind + '.publish', { revision: next.revision }, statements, audit, kind);
  return next;
}

export async function publishSiteAgreements(db, actor, body, key, { beforeCommit } = {}) {
  const next = validateAgreements(body);
  if (!next) fail(400, 'INVALID_INPUT', '协议正文或链接无效');
  return publishSiteSetting(db, actor, key, { kind: 'site-agreements', body, next, label: '发布站点协议',
    conflictMessage: '协议已更新，请载入当前版本', beforeCommit });
}

const packageOperations = new Set(['publishPackage', 'list', 'unlist', 'deletePackage', 'publishFactorRules']);

function packageSnapshot(row, { modelNames, packageTypeNames }) {
  if (!row) return null;
  const subscription = row.kind === 'subscription';
  return {
    套餐名称: row.name || '未命名套餐', 套餐形式: PACKAGE_KINDS[row.kind], 套餐状态: PACKAGE_STATUS[row.status],
    套餐类型: packageTypeNames[row.packageType] || '未分类', 'Token 额度（万）': row.quota || '—',
    售价: row.price || '—', 支持模型: (row.modelIds || []).map(id => modelNames[id] || id),
    订购组织: (row.userTypes || []).map(type => PACKAGE_USER_TYPES[type] || type), 每人限购: row.purchaseLimit || '不限',
    ...(subscription ? { 订阅周期: PACKAGE_PERIODS[row.period], 总订阅周期数: row.cycles || '—', 额度结转: row.rollover === 'next' ? '结转至下一周期' : '不结转' }
      : { 有效天数: row.validDays || '—' }),
    购买页展示名称: row.displayName, 套餐简介: row.description, 展示顺序: row.displayOrder,
    使用说明: row.usageInstructions, 使用范围: row.usageScope,
  };
}

function factorSnapshot(row, names) {
  return {
    规则版本: packageFactorVersion(row), 允许加入套餐: Boolean(row?.enabled), 修改说明: row?.changeNote || '',
    抵扣规则: (row?.rules || []).map(rule => ({ 计费项: names[rule.billingItemId] || rule.billingItemId,
      输入分档: packageFactorRange(rule), 抵扣系数: rule.factor })),
  };
}

function agreementSummary(agreements, changed) {
  return Object.fromEntries(changed.map(([id, name]) => {
    const value = agreements[id];
    return [name, value?.url ? { 来源: '外部链接', 链接: value.url } :
      value?.text ? { 来源: '自定义正文', 正文: value.text } : { 来源: '内置默认协议' }];
  }));
}

export function describeCommercialApproval({ path, body, validation }) {
  const { before, next, label, modelName, billingItemNames } = validation;
  const common = { title: label, payload: body };
  if (path === '/package-management/commands' && packageOperations.has(body.action.operation)) {
    if (body.action.operation === 'publishFactorRules') {
      return { ...common, ruleId: 'package-management', target: modelName || next.id,
        before: factorSnapshot(before, billingItemNames), after: factorSnapshot(next, billingItemNames) };
    }
    return { ...common, ruleId: 'package-management', target: (next || before)?.name || '未命名套餐',
      before: packageSnapshot(before, validation), after: packageSnapshot(next, validation) || { 套餐状态: '删除草稿' } };
  }
  if (path === '/site-agreements') {
    const prior = before?.agreements || {}, proposed = next.agreements;
    const changed = AGREEMENTS.filter(([id]) => (prior[id]?.text || '') !== proposed[id].text || (prior[id]?.url || '') !== proposed[id].url);
    if (!changed.length) return null;
    return { ...common, ruleId: 'site-agreements', target: changed.map(([, name]) => name).join('、'),
      before: agreementSummary(prior, changed), after: agreementSummary(proposed, changed) };
  }
  return null;
}
