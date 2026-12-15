import { approvalAction, approvalContext, approvalHome, gateApproval } from './approvals.js';
import { buildOrganizationGrant, describeApprovalMutation } from './approval-business.js';
import { publishSiteAgreements, publishSiteSetting, sitePublicationReceipt } from './approval-commercial.js';
import { describeSoftwareLicenseApproval, restoreApprovedSoftwareLicense } from './approval-license.js';
import { batchCreateNewModelServices, changeNewModelService, inspectNewModelService, newModelServices } from './new-model-services.js';
import { changeModelVersionAlias, modelVersionAliases } from './model-version-aliases.js';
import { changeModelServicePrice, changeModelServiceSale, readModelServicePrices, readModelServiceSales } from './model-service-sales.js';
import { domainModel } from '../src/mock/model-fields.js';
import { serviceCallsEnabled, serviceReferences, offerKey, providerOffer } from '../src/service-access.mjs';
import { resourceId } from '../src/resource-id.mjs';
import {modelBootstrap,modelCommand,packageBootstrap,packageCommand,packageFactorHistory,readTrafficLimits,simulationRequest,updateTrafficLimits, channelIndexCheck, channelCredentialAccess} from './model-commands.js';
import { initializePrototypeCatalogue } from './prototype-presets.js';
import { experienceOptions, marketCallExampleSelection, marketCatalogue, marketRanking, marketCompletion, marketOrder, textConversations } from './market.js';
import { changeCustomerPassword, createMarketSession, customerIdentity, dualDemoAdminLogin, dualDemoUserId, issueCustomerChallenge, marketCookie, marketSession,
  resetCustomerPassword, verifiedCustomerCredential } from './customer-identity.js';
import { acceptCustomerInvitation, applicationBootstrap, applicationCommand, customerInvocation, dualDemoIdentity, initializeApplication, inspectCustomerInvitation,
  adminTenantSession, issueCustomerInvitation, tenantCommand, tenantWorkspace, validCallModel } from './application.js';
import { API_PREFIX, isApiPath } from '../api-path.js';
import { commercialModelWrite, deploymentLicense, LICENSE_UNAVAILABLE } from '../src/deployment-license.mjs';
import { effectiveInstalledLicense, licenseDetails, readInstalledLicense, verifyDeploymentLicense } from './deployment-license.js';
import { auditLogDetail, auditLogPage } from './audit-log.js';
import { adminAnnouncements, changeAnnouncement, tenantAnnouncements } from './announcements.js';
import { EMPTY_SITE_BRAND, normalizeSiteBrand, PRIVATE_SITE, SITE_BRAND_ENDPOINT } from '../src/site-config.mjs';
import { isTenantRouteCall, validRouteOptions } from '../src/tenant-routing.mjs';
import { readPublishedSiteSetting } from './site-settings.js';
import { createCallExampleTemplate, deleteCallExampleTemplate, readCallExampleTemplate, readCallExampleTemplates,
  readPublicCallExampleScenarios, saveCallExampleSnippet } from './call-example-templates.js';
import { callExampleBaseUrl, callExampleTemplateNameMaxLength, normalizeCallExampleTemplateName,
  validateChatCompletionTemplate } from '../src/admin-v2/call-example-snippets.mjs';
import { PORTAL_HOME_ENDPOINT, portalHomeUrl } from '../src/portal-home.mjs';
import { isPortalTemplate, normalizePortalConfig } from '../src/portal-templates.mjs';
import { readProjectSpacePolicy, saveProjectSpacePolicy } from './project-space-policy.js';
import { AUDIT_ACTIONS, AUDIT_OBJECT_FILTERS, AUDIT_RESULTS } from '../src/admin-v2/platform-audit.mjs';
import { loadModelWorkspace } from './model-repository.js';
import { supplierDirectory } from '../src/admin-v2/moma-provider.js';
import { connectionDirectoryRows } from '../src/admin-v2/channel-connection-directory.js';
import { channelHealthCatalogue } from '../src/admin-v2/channel-health-catalogue.mjs';
import { appBase } from '../src/prototype-ui.mjs';
import { canReadWorkbenchRequirements } from '../src/workbench-requirements.mjs';
import workbenchRequirementsHtml from './workbench-requirements-content.js';
const COOKIE = 'moma5120_v2_session';
const encoder = new TextEncoder();
const MAX_BODY = 256 * 1024;
// D1 limits a row to 2 MB, including the serialized data URLs for uploaded images.
const MAX_SITE_SETTING_BODY = 1_990_000;
const MAX_BRAND_REQUEST = 2_115_000;
const validSiteRevision = revision => Number.isSafeInteger(revision) && revision >= 0 && revision < Number.MAX_SAFE_INTEGER;
const WRITE_ROLES = ['平台管理员', '运营人员'];
const LOGIN_FIELDS = new Map([['/auth/sign-in', 'identifier'], ['/auth/login', 'accountId'], ['/market/login', 'username']]);
const CHAT_COMPLETIONS = '/chat/completions';

class ApiError extends Error {
  constructor(status, code, message) { super(message); this.status = status; this.code = code; }
}
const fail = (status, code, message) => { throw new ApiError(status, code, message); };
const digest = async value => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value))), b => b.toString(16).padStart(2, '0')).join('');
const randomToken = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, '0')).join('');
const json = (value, status = 200, fields = {}) => {
  const headers=new Headers(fields);
  headers.set('Cache-Control','no-store');
  headers.set('X-Content-Type-Options','nosniff');
  return Response.json(value,{status,headers});
};
function workbenchRequirementsResponse(body, method, status = 200) {
  return new Response(method === 'HEAD' ? null : body, { status, headers: {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'private, no-store',
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    'X-Robots-Tag': 'noindex, nofollow, noarchive',
    'Vary': 'Accept',
  } });
}

function workbenchRequirementsSignIn(status, returnTo) {
  const title = status === 401 ? '登录后查看需求文档' : '当前账号无权查看需求文档';
  const action = status === 401 ? '登录管理后台' : '切换后台账号';
  const href = appBase + '#/auth/login?returnTo=' + encodeURIComponent(returnTo);
  return `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · MoMA</title><style>
body{margin:0;padding:clamp(1rem,5vw,3rem);min-height:100vh;box-sizing:border-box;display:grid;place-items:center;background:#f3f6fb;color:#182b42;font:1rem/1.65 system-ui,sans-serif}
main{width:min(100%,28rem);box-sizing:border-box;border:1px solid #dbe4ef;border-radius:.8rem;background:#fff;padding:clamp(1.25rem,5vw,2rem)}
h1{margin:0;font-size:clamp(1.25rem,5vw,1.65rem);line-height:1.35}p{margin:.7rem 0 1.25rem;color:#46586d}
a{display:inline-block;color:#fff;background:#164f9b;padding:.6rem 1rem;border-radius:.35rem;text-decoration:none;font-weight:650}a:hover{text-decoration:underline}a:focus-visible{outline:3px solid #2b71c9;outline-offset:3px}
</style></head><body><main><h1>${title}</h1><p>请使用平台管理员或运营人员账号登录。</p><a href="${href}">${action}</a></main></body></html>`;
}

const cookie = (token, age = 28800) => `${COOKIE}=${token}; HttpOnly; Secure; SameSite=Lax; Path=${API_PREFIX}; Max-Age=${age}`;
const fields = (body, allowed) => {
  if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).some(key => !allowed.includes(key))) fail(400, 'INVALID_INPUT', '请求字段无效');
};
const identifier = value => typeof value === 'string' && /^[A-Za-z0-9:_.-]{1,200}$/.test(value);
const decode = row => row ? Object.fromEntries(Object.entries(row).map(([key, value]) => [key.endsWith('_json') ? key.slice(0, -5) : key, key.endsWith('_json') ? JSON.parse(value) : value])) : null;
const material = row => row && ({ ...JSON.parse(row.metadata_json), record_id:row.id,canonical_slug:row.canonical_slug,name:row.name,type:row.model_type,maker:row.maker,description:row.description,revision:row.revision,created:Math.floor(row.created_at/1000),updated_at:row.updated_at });
const service = row => {
  if (!row) return row;
  const model = domainModel(JSON.parse(row.record_json), true);
  const callsEnabled = serviceReferences({ models: [model] }).some(reference =>
    Boolean(reference.callId) && serviceCallsEnabled(model, providerOffer(model, offerKey(reference))));
  return { id: row.id, templateId: row.material_id, modelId: row.code, name: row.name, type: row.model_type,
    serviceMode: row.mode, serviceModeRevision: row.mode_epoch, listingStatus: { unlisted: '未上架', listed: '已上架', withdrawn: '已下架' }[row.listing_status],
    callsEnabled, marketVisible: Boolean(row.market_visible), scope: JSON.parse(row.scope_json), revision: row.revision, updatedAt: row.updated_at };
};

async function bodyJson(request,maxBody=MAX_BODY) {
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') fail(400, 'INVALID_INPUT', '请求须使用 JSON');
  const reader = request.body?.getReader();
  if (!reader) fail(400, 'INVALID_INPUT', '请求内容缺失');
  let length = 0;
  const chunks = [];
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > maxBody) { await reader.cancel(); fail(413, 'SCOPE_TOO_LARGE', '请求内容过大'); }
    chunks.push(value);
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  try { return JSON.parse(new TextDecoder().decode(bytes)); } catch { fail(400, 'INVALID_INPUT', 'JSON 格式无效'); }
}

async function secureEqual(a, b) {
  const key = await crypto.subtle.importKey('raw', crypto.getRandomValues(new Uint8Array(32)), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign','verify']);
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(b));
  return crypto.subtle.verify('HMAC', key, signature, encoder.encode(a));
}

async function adminLoginAccount(db, username, received, hashes) {
  const saved = await db.prepare('SELECT id,name,role,login_name,access_hash FROM admin_accounts WHERE (id=? OR login_name=?) AND enabled=1 LIMIT 2')
    .bind(username, username).all();
  const account = saved.results.length === 1 ? saved.results[0] : null;
  const expected = account && (account.access_hash || (Object.hasOwn(hashes, account.login_name || account.id) && hashes[account.login_name || account.id]));
  const valid = await secureEqual(received, typeof expected === 'string' ? expected : '0'.repeat(64));
  return valid && typeof expected === 'string' ? { id:account.id, name:account.name, role:account.role, loginName:account.login_name } : null;
}

async function customerLoginAccount(db, username, accessCode, received, hashes, accountType, license) {
  const field = accountType ? 'username' : 'login';
  let identity = await customerIdentity(db, username, field, null, license);
  if (!identity && Object.hasOwn(hashes, username) && typeof hashes[username] === 'string' && await secureEqual(received, hashes[username])) {
    await initializeApplication(db, username);
    identity = await customerIdentity(db, username, field, null, license);
  }
  if (!identity) return null;
  const expected = Object.hasOwn(hashes, identity.user.id) && hashes[identity.user.id];
  const credential = typeof expected !== 'string' ? await verifiedCustomerCredential(db, identity.user.id, accessCode) : null;
  const valid = typeof expected === 'string' ? await secureEqual(received, expected) : Boolean(credential);
  const spaces = accountType ? identity.spaces.filter(space => (space.type === '个人') === (accountType === 'personal')) : identity.spaces;
  const tenant = accountType ? spaces[0] : spaces.find(space => space.type === '个人') || spaces[0];
  return valid && tenant ? { userId:identity.user.id, tenant, credential, spaces } : null;
}

async function authenticate(request, db) {
  const token = request.headers.get('cookie')?.split(';').map(part => part.trim()).find(part => part.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1);
  if (!token || !/^[a-f0-9]{64}$/.test(token)) fail(401, 'SESSION_EXPIRED', '请先登录后台测试账号');
  const row = await db.prepare(`SELECT a.id,a.name,a.role,a.login_name,s.id AS session_id FROM admin_sessions s
    JOIN admin_accounts a ON a.id=s.actor_id WHERE s.token_hash=? AND s.expires_at>? AND s.revoked_at IS NULL AND a.enabled=1`).bind(await digest(token), Date.now()).first();
  if (!row) fail(401, 'SESSION_EXPIRED', '会话已失效，请重新登录');
  return row;
}

async function revokeSessions(request,db) {
  let actor;
  try {actor=await authenticate(request,db);}catch(error){if(error.status!==401)throw error;}
  if(actor)await db.prepare('UPDATE admin_sessions SET revoked_at=? WHERE id=?').bind(Date.now(),actor.session_id).run();
  const customer=await marketSession(db,request);
  if(customer)await db.prepare('DELETE FROM market_sessions WHERE token_hash=?').bind(customer.hash).run();
}

function pagination(url, maxQueryBytes = 50) {
  const raw = url.searchParams.get('limit') || '20';
  if (!/^\d{1,3}$/.test(raw) || Number(raw) < 1 || Number(raw) > 100) fail(400, 'INVALID_INPUT', '分页大小须为 1—100');
  const after = url.searchParams.get('after') || '';
  if (after && !identifier(after)) fail(400, 'INVALID_INPUT', '分页游标无效');
  const q = (url.searchParams.get('q') || '').trim(), pattern = '%' + q.replace(/[\\%_]/g, '\\$&') + '%';
  if (encoder.encode(pattern).byteLength > maxQueryBytes) fail(400, 'INVALID_INPUT', '搜索内容过长');
  return { limit: Number(raw), after, q, pattern };
}
function page(rows, limit, map = decode) { return { items: rows.slice(0, limit).map(map), nextCursor: rows.length > limit ? rows[limit - 1].id : null }; }
async function trafficHistory(db, actor, url) {
  const { limit, after } = pagination(url);
  const { results } = await db.prepare(`SELECT e.id,e.entity_id,e.action,e.record_json,e.created_at,o.actor_id,a.name AS actor_name
    FROM audit_events e JOIN operations o ON o.id=e.operation_id LEFT JOIN admin_accounts a ON a.id=o.actor_id
    WHERE e.entity_type='traffic-limits' AND COALESCE(json_array_length(e.record_json,'$.trafficChanges'),1)>0
      AND (?='' OR (e.created_at,e.id) < (SELECT created_at,id FROM audit_events
        WHERE id=? AND entity_type='traffic-limits'))
    ORDER BY e.created_at DESC,e.id DESC LIMIT ?`).bind(after, after, limit + 1).all();
  const history = page(results, limit, row => {
    const { before, after, actorName, trafficChanges } = JSON.parse(row.record_json);
    const changes = trafficChanges ?? [{ scope: 'user-default', objectId: row.entity_id, action: row.action, before, after }];
    return changes.map((change, index) => ({ ...change, id: index ? row.id + ':' + index : row.id,
      actorId: row.actor_id, actorName: actorName || row.actor_name, createdAt: new Date(row.created_at).toISOString() }));
  });
  return { accountId: actor.id, items: history.items.flat(), nextCursor: history.nextCursor };
}

async function list(db, url, kind) {
  const p = pagination(url);
  const queries = {
    materials: `SELECT * FROM materials WHERE deleted_at IS NULL AND id>? AND (name LIKE ? ESCAPE '\\' OR canonical_slug=?) ORDER BY id LIMIT ?`,
    suppliers: `SELECT id,code,name,profile_json,builtin,enabled,revision,updated_at FROM suppliers WHERE deleted_at IS NULL AND id>? AND (name LIKE ? ESCAPE '\\' OR code=?) ORDER BY id LIMIT ?`,
    services: `SELECT s.*,m.name,m.model_type FROM services s JOIN materials m ON m.id=s.material_id WHERE s.deleted_at IS NULL AND s.id>? AND (m.name LIKE ? ESCAPE '\\' OR s.code=?) ORDER BY s.id LIMIT ?`,
  };
  const result = await db.prepare(queries[kind]).bind(p.after, p.pattern, p.q, p.limit + 1).all();
  return page(result.results, p.limit, kind === 'materials' ? material : kind === 'services' ? service : decode);
}

async function workspace(db, id) {
  const result = await db.batch([
    db.prepare('SELECT s.*,m.name,m.model_type FROM services s JOIN materials m ON m.id=s.material_id WHERE s.id=? AND s.deleted_at IS NULL').bind(id),
    db.prepare('SELECT m.* FROM materials m JOIN services s ON s.material_id=m.id WHERE s.id=?').bind(id),
    db.prepare('SELECT record_id,id,service_id,material_id,mode_epoch,mode,supplier_id,market_visible,calls_enabled,active_sale_price_id,active_route_id,active_publication_id,revision FROM offers WHERE service_id=? AND retired_at IS NULL').bind(id),
    db.prepare(`SELECT cm.*,c.name AS channel_name,p.name AS supplier_name FROM channel_models cm JOIN channels c ON c.id=cm.channel_id
      JOIN suppliers p ON p.id=cm.supplier_id JOIN services s ON s.material_id=cm.material_id WHERE s.id=? AND cm.removed_at IS NULL ORDER BY cm.id LIMIT 101`).bind(id),
  ]);
  if (!result[0].results.length) fail(404, 'NOT_FOUND', '模型服务不存在');
  const header = service(result[0].results[0]);
  const offers = result[2].results.map(row => decode({
    ...row, calls_enabled: Number(header.callsEnabled && Boolean(row.id) && Boolean(row.calls_enabled)),
  }));
  return { service: header, material: material(result[1].results[0]), offers,
    channelModels: result[3].results.slice(0, 100).map(decode), hasMoreChannels: result[3].results.length > 100 };
}

async function visibility(request, db, actor, id, approvalInput) {
  if (!WRITE_ROLES.includes(actor.role)) fail(403, 'FORBIDDEN', '当前账号无模型运营修改权限');
  const {body,options} = await approvalInput({actor});
  fields(body, ['operationId','expectedRevision','visible']);
  const key = request.headers.get('idempotency-key');
  if (!identifier(body.operationId) || !identifier(key) || !Number.isSafeInteger(body.expectedRevision) || body.expectedRevision < 1 || typeof body.visible !== 'boolean') fail(400, 'INVALID_INPUT', '操作 ID、修订号或可见状态无效');
  const requestHash = await digest(JSON.stringify([id, body.operationId, body.expectedRevision, body.visible]));
  const replay = await db.prepare('SELECT id,request_hash,response_json FROM operations WHERE actor_id=? AND idempotency_key=?').bind(actor.id, key).first();
  if (replay) {
    if (replay.request_hash !== requestHash || replay.id !== body.operationId) fail(409, 'IDEMPOTENCY_CONFLICT', '同一操作标识不能用于不同请求');
    return json(JSON.parse(replay.response_json));
  }
  const read = await db.batch([db.prepare('SELECT commit_seq FROM db_state WHERE id=1'), db.prepare('SELECT * FROM services WHERE id=? AND deleted_at IS NULL').bind(id)]);
  const seq = read[0].results[0].commit_seq, before = read[1].results[0];
  if (!before) fail(404, 'NOT_FOUND', '模型服务不存在');
  if (before.revision !== body.expectedRevision) fail(409, 'REVISION_CONFLICT', '模型服务已变化，请重新核对；当前输入保留');
  const approval = await options.beforeCommit?.({ before, next:{...before,market_visible:body.visible} });
  if (approval) return approvalResponse(approval);
  const at = Date.now(), auditId = resourceId('audit-event');
  const response = { operationId: body.operationId, serviceId: id, revision: before.revision + 1, commitSeq: seq + 1, marketVisible: body.visible, effectiveAt: at, invalidate: [`services:${id}`, 'services'] };
  try {
    await db.batch([
      db.prepare('INSERT INTO operations(id,actor_id,session_id,idempotency_key,command,request_hash,expected_commit_seq,http_status,response_json,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)')
        .bind(body.operationId, actor.id, actor.session_id, key, 'service.visibility', requestHash, seq, 200, JSON.stringify(response), at),
      db.prepare("UPDATE services SET market_visible=?,revision=revision+1,updated_at=?,record_json=json_set(record_json,'$.marketVisible',json(?),'$.revision',revision+1,'$.updatedAt',?) WHERE id=?").bind(Number(body.visible), at, JSON.stringify(body.visible),new Date(at).toISOString(), id),
      db.prepare('INSERT INTO audit_events(id,operation_id,entity_type,entity_id,action,diff_json,created_at) VALUES(?,?,?,?,?,?,?)')
        .bind(auditId, body.operationId, 'service', id, body.visible ? '用户可见' : '用户不可见', JSON.stringify({ marketVisible: { before: Boolean(before.market_visible), after: body.visible } }), at),
      db.prepare('UPDATE model_workspace SET revision=revision+1 WHERE id=1'),
      db.prepare('INSERT INTO audit_models(audit_id,material_id,created_at) VALUES(?,?,?)').bind(auditId, before.material_id, at),
    ]);
  } catch (error) {
    if (String(error).includes('session_invalid')) fail(401, 'SESSION_EXPIRED', '会话已失效');
    if (/commit_conflict|UNIQUE constraint/.test(String(error))) {
      const committed = await db.prepare('SELECT id,request_hash,response_json FROM operations WHERE actor_id=? AND idempotency_key=?').bind(actor.id, key).first();
      if (committed) {
        if (committed.request_hash !== requestHash || committed.id !== body.operationId) fail(409, 'IDEMPOTENCY_CONFLICT', '同一操作标识不能用于不同请求');
        return json(JSON.parse(committed.response_json));
      }
      fail(409, 'REVISION_CONFLICT', '数据已有并发提交，请核对原操作结果');
    }
    throw error;
  }
  return json(response);
}

const approvalResponse = value => json(value, value?.approval ? 202 : 200);

async function route(request, env, requestId, approved = false) {
  const url = new URL(request.url), method = request.method;
  if (!isApiPath(url.pathname)) fail(404, 'NOT_FOUND', 'API 不存在');
  let path;
  try { path = decodeURIComponent(url.pathname.slice(API_PREFIX.length)); } catch { fail(400, 'INVALID_INPUT', '路径编码无效'); }
  const resource = /^\/(materials|services|suppliers|channels|operations)\/([A-Za-z0-9:_.-]{1,200})(?:\/(workspace|visibility|history))?$/.exec(path);
  const dictionary = /^\/dictionary\/(items|units|currencies)$/.exec(path);
  const packagePath = ['/package-management', '/package-management/commands', '/package-management/factor-history'].includes(path);
  const trafficPath = path === '/traffic-limits';
  const trafficHistoryPath = path === '/traffic-limits/history';
  const auditPath = /^\/audit-logs(?:\/([A-Za-z0-9:_.-]{1,200}))?$/.exec(path);
  const marketPaths = ['/market/catalogue','/market/ranking',
    '/market/password-code','/market/password-reset','/market/password','/market/logout','/market/switch',
    '/market/invitations','/market/invitations/inspect','/market/invitations/accept',
    '/market/orders','/market/completions','/market/conversations','/market/experience-options','/market/workspace','/market/commands'];
  const tenantResources = /^\/tenants\/([A-Za-z0-9:_.-]{1,200})\/(workspace|commands|invitations)$/.exec(path);
  const applicationPaths = ['/application','/application/open','/application/commands'];
  const loginField = LOGIN_FIELDS.get(path);
  const announcementPath = path === '/announcements' || path === '/market/announcements';
  const agreementPath = path === '/site-agreements' && (PRIVATE_SITE || env.MOMA_PRIVATE_SITE === '1');
  const portalPath = path === PORTAL_HOME_ENDPOINT && (PRIVATE_SITE || env.MOMA_PRIVATE_SITE === '1');
  const brandPath = path === SITE_BRAND_ENDPOINT && (PRIVATE_SITE || env.MOMA_PRIVATE_SITE === '1');
  const spacePolicyPath = path === '/project-space-policy' && (PRIVATE_SITE || env.MOMA_PRIVATE_SITE === '1');
  const credentialPath = /^\/channels\/([A-Za-z0-9:_.-]{1,200})\/verify-credential$/.exec(path);
  const newServices = path === '/model-services-new';
  const versionAliases = path === '/model-version-aliases';
  const serviceSalesPath = path === '/model-service-sales';
  const servicePricesPath = path === '/model-service-prices';
  const callTemplatesPath = path === '/call-example-templates';
  const tenantCallTemplatesPath = path === '/market/call-example-templates';
  const approvalPath = path === '/approvals' || path === '/tenant/approvals';
  const requirementsHtml = workbenchRequirementsHtml[path];
  const known = approvalPath || requirementsHtml || path === '/channel-health' || newServices || versionAliases || serviceSalesPath || servicePricesPath || callTemplatesPath || tenantCallTemplatesPath || path===CHAT_COMPLETIONS || announcementPath || agreementPath || portalPath || brandPath || spacePolicyPath || loginField || marketPaths.includes(path) || applicationPaths.includes(path) || tenantResources || trafficPath || trafficHistoryPath || auditPath || credentialPath || packagePath || ['/deployment/license','/auth/logout','/auth/me','/materials','/services','/suppliers','/health','/model-operations','/model-operations/commands','/channels/consistency'].includes(path) || path.startsWith('/simulation/') || resource || dictionary;
  if (!known) fail(404, 'NOT_FOUND', 'API 不存在');
  if (!env.MODEL_OPS_DB) fail(503, 'DATABASE_UNAVAILABLE', '模型运营数据库尚未绑定');
  const db = env.MODEL_OPS_DB;
  if (requirementsHtml) {
    try {
      const actor = await authenticate(request, db);
      if (!canReadWorkbenchRequirements(actor.role)) fail(403, 'FORBIDDEN', '当前账号无权查看管理工作台需求文档');
    } catch (error) {
      const expectsHtml = method === 'GET' && request.headers.get('accept')?.includes('text/html');
      if (expectsHtml && error instanceof ApiError && (error.code === 'SESSION_EXPIRED' || error.code === 'FORBIDDEN')) {
        return workbenchRequirementsResponse(workbenchRequirementsSignIn(error.status, API_PREFIX + path), method, error.status);
      }
      throw error;
    }
    if (method !== 'GET' && method !== 'HEAD') {
      return json({ error: { code: 'METHOD_NOT_ALLOWED', message: '请求方法不支持', requestId } }, 405, { Allow: 'GET, HEAD' });
    }
    return workbenchRequirementsResponse(requirementsHtml, method);
  }
  const installedLicense = await readInstalledLicense(db);
  const boundLicense = installedLicense ? effectiveInstalledLicense(installedLicense) : deploymentLicense(env);
  const license = !boundLicense.managed && (await readProjectSpacePolicy(db)).operatingMode === 'internal'
    ? { ...boundLicense, edition:'internal', commercial:false, commerceWritable:false } : boundLicense;
  const requireCommerce = (write = false) => {
    if (write ? !license.commerceWritable : !license.commercial) fail(403,'LICENSE_REQUIRED',LICENSE_UNAVAILABLE);
  };
  const idempotencyKey = request.headers.get('idempotency-key');
  const privateSite = PRIVATE_SITE || env.MOMA_PRIVATE_SITE === '1';
  async function approvalInput(actorContext, maxBody, describe) {
    const input = await bodyJson(request,maxBody);
    if (!input || Array.isArray(input) || typeof input!=='object') fail(400,'INVALID_INPUT','请求字段无效');
    const {approvalReason, ...body} = input;
    if (approvalReason!==undefined && (typeof approvalReason!=='string' || approvalReason.trim().length>1000)) {
      fail(400,'INVALID_INPUT','变更原因最多 1000 字');
    }
    const beforeCommit = !approved ? async validation => {
      const proposal = describe ? await describe(validation) : /^\/services\/[^/]+\/visibility$/.test(path)
        ? {ruleId:'model-operations',title:'调整模型广场可见性',target:validation.before.name,payload:body,
          before:{广场可见:Boolean(validation.before.market_visible)},after:{广场可见:body.visible}}
        : await describeApprovalMutation({db,path,body,license,...actorContext,validation});
      if (!proposal) return null;
      const ctx = await approvalContext({db,license,privateSite,...actorContext});
      return gateApproval(ctx,{path,key:idempotencyKey,reason:approvalReason,proposal});
    } : undefined;
    return {body,options:{beforeCommit},approvalReason};
  }
  if (approvalPath) {
    if (approved || !['GET','POST'].includes(method)) fail(405,'METHOD_NOT_ALLOWED','请求方法不支持');
    if (method==='POST' && (request.headers.get('origin')!==url.origin || request.headers.get('x-moma-request')!=='1')) {
      fail(403,'FORBIDDEN','请求来源无效');
    }
    const tenant = path==='/tenant/approvals';
    const session = tenant ? await marketSession(db,request,license) : null;
    if (tenant && !session) fail(401,'TENANT_SESSION_REQUIRED','请先登录客户账号');
    const actor = tenant ? undefined : await authenticate(request,db);
    const ctx = await approvalContext({db,actor,session,license,privateSite});
    if (method==='GET') return json(await approvalHome(ctx));
    return json(await approvalAction(ctx,await bodyJson(request,32768),async (record, rememberPayload) => {
      let payload = record.payload;
      if (record.scope==='cross' && !payload?.path) {
        payload = await buildOrganizationGrant({db,ctx,record,actor,license});
        if (payload.result) return {status:200,data:payload.result};
        await rememberPayload(payload);
      }
      const headers = new Headers({'content-type':'application/json','idempotency-key':payload.key,'x-moma-request':'1',origin:url.origin});
      const cookies = request.headers.get('cookie');
      if (cookies) headers.set('cookie',cookies);
      const actionRequest = new Request(new URL(API_PREFIX+payload.path,url),{method:'POST',headers,body:JSON.stringify(payload.body)});
      const response = await route(actionRequest,env,requestId,true);
      const data = await response.json();
      return {status:response.status,data,error:response.ok ? undefined : data.error || {message:'未能生效，请核对原业务条件'}};
    }));
  }
  if (path === '/deployment/license') {
    if (method === 'GET' && url.searchParams.get('details') !== '1') return json(license);
    if (!['GET','POST'].includes(method)) fail(405,'METHOD_NOT_ALLOWED','请求方法不支持');
    const actor = await authenticate(request, db);
    if (actor.role !== '平台管理员') fail(403,'FORBIDDEN','仅平台管理员可管理 License');
    if (method === 'GET') return json(licenseDetails(license, installedLicense));
    if (request.headers.get('origin') !== url.origin || request.headers.get('x-moma-request') !== '1') {
      fail(403,'FORBIDDEN','请求来源无效');
    }
    const {body,options,approvalReason} = await approvalInput({actor}, 13 * 1024, ({ before, next }) =>
      describeSoftwareLicenseApproval({ license, installedLicense:before, verified:next,
        expectedRevision:body.expectedRevision, confirmReduction:body.confirmReduction, env }));
    fields(body, approved ? ['expectedRevision','confirmReduction','verifiedGrant','verificationContext'] :
      ['license','expectedRevision','confirmReduction']);
    const expected = body.expectedRevision;
    if (!validSiteRevision(expected) || !approved && (typeof body.license !== 'string' || body.license.length > 8192) ||
        body.confirmReduction !== undefined && typeof body.confirmReduction !== 'boolean') {
      fail(400,'INVALID_INPUT','License 提交内容无效');
    }
    const kind = 'deployment-license';
    if (approved) {
      const { replay } = await sitePublicationReceipt(db, actor, idempotencyKey, kind, body);
      if (replay) return json(licenseDetails(effectiveInstalledLicense(body.verifiedGrant), { ...body.verifiedGrant, revision:replay.revision }));
    }
    const conflictMessage = '当前授权已变更，请核对后重试。';
    if (expected !== (installedLicense?.revision ?? 0)) fail(409,'REVISION_CONFLICT',conflictMessage);
    const verified = approved ? await restoreApprovedSoftwareLicense(body, env) : await verifyDeploymentLicense(body.license.trim(), env);
    if (license.commercial && verified.edition === 'internal' && !body.confirmReduction) {
      fail(409,'LICENSE_SCOPE_REDUCTION','当前部署的授权范围将缩小。');
    }
    if (!approved && approvalReason?.includes(body.license.trim())) {
      fail(422,'APPROVAL_UNSUPPORTED_PAYLOAD','请从审批原因中移除 License 原文');
    }
    const next = { ...verified, revision:expected + 1, installedAt:Date.now(), installedBy:actor.id };
    const saved = await publishSiteSetting(db, actor, idempotencyKey, { kind, recordId:'installed', body, next,
      label:installedLicense ? '替换软件授权' : '启用软件授权', conflictMessage, ...options });
    if (saved.approval) return approvalResponse(saved);
    return json(licenseDetails(effectiveInstalledLicense(saved), saved));
  }
  if (path===CHAT_COMPLETIONS) {
    if (method!=='POST') fail(405,'METHOD_NOT_ALLOWED','请求方法不支持');
    const credential=/^Bearer (sk-[0-9a-f]{32})$/i.exec(request.headers.get('authorization') || '')?.[1];
    if (!credential) fail(401,'auth_rejected','请使用项目 API Key');
    const sentId=request.headers.get('x-request-id');
    if (sentId!==null && !identifier(sentId)) fail(400,'INVALID_INPUT','请求 ID 无效');
    const body=await bodyJson(request,32*1024);
    fields(body,['model','messages','stream','routing']);
    if (!validCallModel(body.model) || !validRouteOptions(body.model,body.routing) ||
        body.stream!==undefined && body.stream!==false ||
        !Array.isArray(body.messages) || !body.messages.length || body.messages.length>20 ||
        body.messages.some(item=>!item || !['system','user','assistant'].includes(item.role) ||
          typeof item.content!=='string' || !item.content.trim() || Object.keys(item).some(field=>!['role','content'].includes(field))) ||
        body.messages.at(-1).role!=='user' || body.messages.reduce((sum,item)=>sum+item.content.length,0)>6000) {
      fail(400,'INVALID_INPUT','请填写模型调用名和文本消息，当前接口仅支持非流式文本请求');
    }
    return json(await customerInvocation(db,await digest(credential),{...body,requestId},
      request.headers.get('cf-connecting-ip'),PRIVATE_SITE || env.MOMA_PRIVATE_SITE==='1',license));
  }
  if (!['GET','POST','PATCH','DELETE'].includes(method)) fail(405, 'METHOD_NOT_ALLOWED', '请求方法不支持');
  if (method !== 'GET') {
    if (request.headers.get('origin') !== url.origin || request.headers.get('x-moma-request') !== '1') fail(403, 'FORBIDDEN', '请求来源无效');
  }
  if (announcementPath) {
    if (method !== 'GET' && method !== 'POST') fail(405, 'METHOD_NOT_ALLOWED', '请求方法不支持');
    if (path === '/market/announcements') {
      const session = await marketSession(db, request, license);
      if (!session) fail(401, 'TENANT_SESSION_REQUIRED', '请先登录租户控制台');
      if (method === 'GET') return json(await tenantAnnouncements(db, session));
      const body = await bodyJson(request, 1_500_000);
      fields(body, ['accountId', 'ids']);
      return json(await tenantAnnouncements(db, session, body));
    }
    const actor = await authenticate(request, db);
    if (actor.role !== '平台管理员') fail(403, 'FORBIDDEN', '仅平台管理员可管理公告');
    if (method === 'GET') return json(await adminAnnouncements(db, actor));
    const {body,options} = await approvalInput({actor});
    fields(body, ['accountId', 'action', 'id', 'revision', 'title', 'body', 'startsAt', 'endsAt']);
    return approvalResponse(await changeAnnouncement(db, actor, body, idempotencyKey, options));
  }
  if (agreementPath) {
    const key = 'site-agreements';
    if (method === 'GET') return json(await readPublishedSiteSetting(db, key) || { revision: 0, agreements: {} });
    if (method !== 'POST') fail(405, 'METHOD_NOT_ALLOWED', '请求方法不支持');
    const actor = await authenticate(request, db);
    if (actor.role !== '平台管理员') fail(403, 'FORBIDDEN', '仅系统管理员可保存站点协议');
    requireCommerce(true);
    const {body,options} = await approvalInput({actor});
    fields(body, ['expectedRevision', 'agreements']);
    return approvalResponse(await publishSiteAgreements(db, actor, body, idempotencyKey, options));
  }
  if (portalPath) {
    const key = 'site-portal';
    if (method === 'GET') {
      const saved = await readPublishedSiteSetting(db, key);
      return json({ revision: saved?.revision ?? 0, url: saved?.url ?? '', template: saved?.template ?? '',
        config: normalizePortalConfig(saved?.config) || {} });
    }
    if (method !== 'POST') fail(405, 'METHOD_NOT_ALLOWED', '请求方法不支持');
    const actor = await authenticate(request, db);
    if (actor.role !== '平台管理员') fail(403, 'FORBIDDEN', '仅平台管理员可保存门户配置');
    const {body,options} = await approvalInput({actor}, MAX_SITE_SETTING_BODY + 4096);
    fields(body, ['expectedRevision', 'url', 'template', 'config']);
    const { expectedRevision, url: value, template = '' } = body;
    const address = portalHomeUrl(value, url.origin);
    if (!validSiteRevision(expectedRevision) || typeof value !== 'string' || (value.trim() && !address)) {
      fail(400, 'INVALID_INPUT', '请填写有效的 HTTP 或 HTTPS 门户首页地址，或留空。门户地址不能指向 MoMA 首页。');
    }
    if (template !== '' && (!isPortalTemplate(template) || address)) {
      fail(400, 'INVALID_INPUT', '请选择一个有效的内置门户，或填写门户首页地址。');
    }
    const config = normalizePortalConfig(body.config);
    if (!config || (!template && Object.keys(config).length)) fail(400, 'INVALID_INPUT', '门户布局、文案、图片或服务入口无效。');
    const next = { revision: expectedRevision + 1, url: address, template, config };
    if (encoder.encode(JSON.stringify(next)).length > MAX_SITE_SETTING_BODY) fail(413, 'SCOPE_TOO_LARGE', '门户配置超出站点存储限制');
    return approvalResponse(await publishSiteSetting(db, actor, idempotencyKey, { kind:key, body, next,
      label:'发布门户配置', conflictMessage:'门户配置已更新，请载入已保存配置。', ...options }));
  }
  if (brandPath) {
    const key = 'site-brand';
    if (method === 'GET') {
      const saved = await readPublishedSiteSetting(db, key);
      return json({ revision: saved?.revision ?? 0, brand: normalizeSiteBrand(saved?.brand) || EMPTY_SITE_BRAND });
    }
    if (method !== 'POST') fail(405, 'METHOD_NOT_ALLOWED', '请求方法不支持');
    const actor = await authenticate(request, db);
    if (actor.role !== '平台管理员') fail(403, 'FORBIDDEN', '仅平台管理员可保存基础配置');
    const {body,options} = await approvalInput({actor}, MAX_BRAND_REQUEST + 4096);
    fields(body, ['expectedRevision', 'brand']);
    const brand = normalizeSiteBrand(body.brand);
    if (!validSiteRevision(body.expectedRevision) || !brand) fail(400, 'INVALID_INPUT', '站点名称、标题或图片无效。');
    const next = { revision: body.expectedRevision + 1, brand };
    if (encoder.encode(JSON.stringify(next)).length > MAX_SITE_SETTING_BODY) {
      fail(413, 'SCOPE_TOO_LARGE', '上传图片总大小超出站点存储限制，请缩小图片或改用图片链接。');
    }
    return approvalResponse(await publishSiteSetting(db, actor, idempotencyKey, { kind:key, body, next,
      label:'发布站点基础配置', conflictMessage:'基础配置已更新，请载入已保存配置。', ...options }));
  }
  if (spacePolicyPath) {
    const actor = await authenticate(request, db);
    if (actor.role !== '平台管理员') fail(403,'FORBIDDEN','仅系统管理员可配置站点使用空间');
    if (method === 'GET') return json(await readProjectSpacePolicy(db));
    if (method !== 'POST') fail(405,'METHOD_NOT_ALLOWED','请求方法不支持');
    const {body,options} = await approvalInput({actor},8192);
    fields(body,['expectedRevision','personalEnabled','operatingMode','internalTenantId']);
    if (!validSiteRevision(body.expectedRevision) || idempotencyKey && !identifier(idempotencyKey) || typeof body.personalEnabled !== 'boolean' ||
        body.operatingMode!==undefined && !['internal','factory'].includes(body.operatingMode) ||
        body.internalTenantId!==undefined && body.internalTenantId!=='' && !identifier(body.internalTenantId)) fail(400,'INVALID_INPUT','使用空间配置无效');
    const saved = await saveProjectSpacePolicy(db,body.expectedRevision,body,actor,{...options,key:idempotencyKey});
    if (!saved) fail(409,'REVISION_CONFLICT','使用空间配置已更新，请刷新');
    return approvalResponse(saved);
  }
  if(path==='/auth/logout'&&method==='POST') {
    await revokeSessions(request,db);
    const headers=new Headers({'Set-Cookie':cookie('',0)});
    headers.append('Set-Cookie',cookie('',0).replace(COOKIE+'=',marketCookie+'='));
    return json({loggedOut:true},200,headers);
  }
  if (loginField) {
    if (method !== 'POST') fail(405, 'METHOD_NOT_ALLOWED', '请求方法不支持');
    const customerOnly = loginField === 'username', adminOnly = loginField === 'accountId';
    const body = await bodyJson(request, 4096);
    fields(body, customerOnly ? ['username','accountType','accessCode'] : adminOnly ? [loginField,'accessCode'] : [loginField,'accessCode','tenantId']);
    const login = body[loginField];
    if (typeof login !== 'string' || !login.trim() || login.length > 254 || typeof body.accessCode !== 'string' ||
        body.accessCode.length < 8 || body.accessCode.length > 128 ||
        (customerOnly && !['enterprise','personal'].includes(body.accountType))) fail(401, 'INVALID_LOGIN', '账号或密码无效');
    let hashes;
    try { hashes = JSON.parse(env.MODEL_OPS_LOGIN_HASHES || '{}'); } catch { fail(503, 'LOGIN_UNAVAILABLE', '测试账号登录尚未配置'); }
    if (!hashes || typeof hashes !== 'object' || Array.isArray(hashes)) fail(503, 'LOGIN_UNAVAILABLE', '测试账号登录尚未配置');
    const username = login.trim().toLowerCase(), received = await digest(body.accessCode);
    const account = customerOnly ? null : await adminLoginAccount(db, username, received, hashes);
    const customer = adminOnly ? null : await customerLoginAccount(db, username, body.accessCode, received, hashes, body.accountType, license);
    if ((!account && !customer) || (account && customer)) fail(401, 'INVALID_LOGIN', '账号或密码无效');
    let linked;
    if (!adminOnly && account?.loginName===dualDemoAdminLogin && account.role==='平台管理员' &&
        (PRIVATE_SITE || env.MOMA_PRIVATE_SITE==='1')) {
      await initializeApplication(db);
      linked=await dualDemoIdentity(db,license);
    }
    const spaces = linked?.spaces || [];
    const tenant = body.tenantId === undefined ? spaces[0] : spaces.find(space=>space.id===body.tenantId);
    if (body.tenantId !== undefined && !tenant) fail(403,'FORBIDDEN','请选择当前账号可管理的企业空间');
    if (spaces.length > 1 && body.tenantId === undefined) return json({spaces,selectEnterprise:true});
    await revokeSessions(request,db);
    if (customer) {
      const {userId, tenant, credential, spaces} = customer;
      const token = await createMarketSession(db, userId, tenant.id, credential);
      const headers=new Headers({'Set-Cookie':cookie(token).replace(COOKIE+'=',marketCookie+'=')});
      headers.append('Set-Cookie',cookie('',0));
      return json(customerOnly ? {tenant} : {tenant, spaces},200,headers);
    }
    const token=randomToken(),at=Date.now(),sessionId=resourceId('admin-session');
    await db.batch([
      db.prepare('DELETE FROM admin_sessions WHERE id IN (SELECT id FROM admin_sessions WHERE expires_at<=? LIMIT 100)').bind(at),
      db.prepare('INSERT INTO admin_sessions(id,token_hash,actor_id,created_at,expires_at) VALUES(?,?,?,?,?)').bind(sessionId,await digest(token),account.id,at,at+28800000),
    ]);
    if(account.id==='yyg' && account.role==='平台管理员') {
      await initializePrototypeCatalogue(db,{...account,session_id:sessionId});
      await initializeApplication(db);
    }
    const sessionHeaders=new Headers({'Set-Cookie':cookie(token)});
    if (tenant) {
      const marketToken=await createMarketSession(db,linked.user.id,tenant.id);
      sessionHeaders.append('Set-Cookie',cookie(marketToken).replace(COOKIE+'=',marketCookie+'='));
    }
    if(!tenant)sessionHeaders.append('Set-Cookie',cookie('',0).replace(COOKIE+'=',marketCookie+'='));
    const { id, name, role } = account;
    return json({account:{id,name,role},expiresAt:at+28800000,...(tenant && {tenant,spaces:[tenant]})},200,sessionHeaders);
  }
  if (path === '/health' && method === 'GET') {
    const state = await db.prepare('SELECT schema_version FROM db_state WHERE id=1').first();
    return json({ status: 'ok', version: '5.12.0', schemaVersion: state.schema_version });
  }
  if (tenantCallTemplatesPath) {
    if (method !== 'GET') fail(405, 'METHOD_NOT_ALLOWED', '请求方法不支持');
    const session = await marketSession(db, request, license);
    if (!session) fail(401, 'TENANT_SESSION_REQUIRED', '请先登录客户账号');
    const cardId = url.searchParams.get('card');
    const projectId = url.searchParams.get('project');
    if (cardId !== null && (!identifier(cardId) || projectId !== null && !identifier(projectId))) fail(400, 'INVALID_INPUT', '模型卡片或项目标识无效');
    const serviceId = url.searchParams.get('service');
    if (serviceId !== null && (!cardId || !identifier(serviceId))) fail(400, 'INVALID_INPUT', '模型卡片或服务标识无效');
    const { templateIds, templateLanguages, protocols } = cardId
      ? await marketCallExampleSelection(db, session, { cardId, projectId, serviceId, license }) : { templateIds: [] };
    const scenarios = await readPublicCallExampleScenarios(db, templateIds, templateLanguages, { skipUpstream: true, protocols });
    if (!scenarios) fail(404, 'TEMPLATE_NOT_FOUND', '关联的调用示例不可用');
    return json({ baseUrl: callExampleBaseUrl(env.MOMA_API_BASE_URL), scenarios });
  }
  if (marketPaths.includes(path)) {
    if(path==='/market/experience-options'){
      if(method!=='GET')fail(405,'METHOD_NOT_ALLOWED','请求方法不支持');
      return json(await experienceOptions(db,url.searchParams.get('task')));
    }
    if(path==='/market/ranking' && method==='GET')return json(await marketRanking(db));
    if (path === '/market/catalogue' && method === 'GET') {
      const projectId = url.searchParams.get('project');
      if (projectId && !identifier(projectId)) fail(400,'INVALID_INPUT','项目标识无效');
      const includeCallExamples = url.searchParams.get('includeCallExamples') === '1';
      return json(await marketCatalogue(db,await marketSession(db,request,license),{ projectId, display:true, license, includeCallExamples }));
    }
    if (['/market/workspace','/market/conversations'].includes(path) && method === 'GET') {
      const session = await marketSession(db,request,license);
      if (!session) fail(401,'TENANT_SESSION_REQUIRED','请先登录客户账号');
      return json(await (path==='/market/workspace'?tenantWorkspace(db,session):textConversations(db,session)));
    }
    if (method !== 'POST' || ['/market/catalogue','/market/workspace','/market/ranking','/market/conversations'].includes(path)) fail(405,'METHOD_NOT_ALLOWED','请求方法不支持');
    if(['/market/password-code','/market/password-reset'].includes(path)){
      if(env.MODEL_OPS_DEMO_OTP!=='1')fail(403,'DEMO_OTP_UNAVAILABLE','暂时无法获取验证码，请联系管理员');
      const body=await bodyJson(request,4096);
      if(path==='/market/password-code'){
        fields(body,['phone']);
        return json(await issueCustomerChallenge(db,body.phone,'reset'));
      }
      fields(body,['phone','challengeId','code','password']);
      await resetCustomerPassword(db,body);
      return json({updated:true},200,{'Set-Cookie':cookie('',0).replace(COOKIE+'=',marketCookie+'=')});
    }
    const session=await marketSession(db,request,license);
    if (path==='/market/logout') {
      if (session) await db.prepare('DELETE FROM market_sessions WHERE token_hash=?').bind(session.hash).run();
      return json({loggedOut:true},200,{'Set-Cookie':cookie('',0).replace(COOKIE+'=',marketCookie+'=')});
    }
    if(path==='/market/invitations/inspect' || path==='/market/invitations/accept'){
      const body=await bodyJson(request,4096);
      if(path.endsWith('/inspect')){
        fields(body,['token']);
        return json(await inspectCustomerInvitation(db,body.token));
      }
      fields(body,['token','password','consent']);
      const {userId,tenant}=await acceptCustomerInvitation(db,session,body);
      const token=await createMarketSession(db,userId,tenant.id);
      return json({tenant},200,{'Set-Cookie':cookie(token).replace(COOKIE+'=',marketCookie+'=')});
    }
    if (!session) fail(401,'TENANT_SESSION_REQUIRED','请先登录模型广场');
    if(path==='/market/invitations'){
      const body=await bodyJson(request,4096);
      fields(body,['membershipId']);
      return json(await issueCustomerInvitation(db,session,body.membershipId),201);
    }
    if(path==='/market/password'){
      const body=await bodyJson(request,4096);
      fields(body,['currentPassword','password']);
      await changeCustomerPassword(db,session,body);
      return json({updated:true},200,{'Set-Cookie':cookie('',0).replace(COOKIE+'=',marketCookie+'=')});
    }
    if (path==='/market/switch') {
      const body=await bodyJson(request,4096);
      fields(body,['tenantId']);
      const tenant=session.spaces.find(space=>space.id===body.tenantId);
      if(!tenant)fail(403,'FORBIDDEN','当前账号无权进入该空间');
      const written=await db.prepare(`UPDATE market_sessions SET tenant_id=? WHERE token_hash=? AND user_id=? AND tenant_id=? AND expires_at>?
        AND (SELECT commit_seq FROM db_state WHERE id=1)=?`)
        .bind(tenant.id,session.hash,session.user.id,session.tenant.id,Date.now(),session.commitSeq).run();
      if(!written.meta.changes)fail(409,'TENANT_CHANGED','当前空间已变化，请刷新后重试');
      return json({tenant});
    }
    if (path === '/market/commands') {
      const {body,options} = await approvalInput({session});
      fields(body,['operationId','tenantId','expectedRevision','action','data']);
      if (body.action === 'subscribe') requireCommerce(true);
      return approvalResponse(await tenantCommand(db,session,body,options));
    }
    const body=await bodyJson(request,path==='/market/completions'?32*1024:8192);
    if (path==='/market/orders') {
      requireCommerce(true);
      fields(body,['offerIds','tenantId','salePriceIds']);
      if (!Array.isArray(body.offerIds) || !body.offerIds.length || body.offerIds.length>20 || new Set(body.offerIds).size!==body.offerIds.length || body.offerIds.some(id=>typeof id!=='string' || !/^[A-Za-z0-9:_.-]{1,512}$/.test(id))) fail(400,'INVALID_INPUT','请选择 1–20 项不同的模型服务');
      if ((body.tenantId!==undefined && !identifier(body.tenantId)) || (body.salePriceIds!==undefined &&
          (!body.salePriceIds || Array.isArray(body.salePriceIds) || Object.keys(body.salePriceIds).length!==body.offerIds.length || body.offerIds.some(id=>!Object.hasOwn(body.salePriceIds,id) || !identifier(body.salePriceIds[id]))))) fail(400,'INVALID_INPUT','订单售价或客户无效');
      return json(await marketOrder(db,session,body.offerIds,body));
    }
    fields(body,['requestId','model','messages','tenantId','projectId','task','images','imageCount','speechMode','simulateDenied','textTurn','routing']);
    if (!identifier(body.projectId) || (body.tenantId!==undefined && !identifier(body.tenantId)) ||
        (body.task!==undefined && !['text','image','video','voice'].includes(body.task)) ||
        ['images','simulateDenied'].some(field=>body[field]!==undefined && typeof body[field]!=='boolean') ||
        (body.imageCount!==undefined && (body.task!=='image' || ![1,2,3,4].includes(body.imageCount))) ||
        (body.speechMode!==undefined && (body.task!=='voice' || !['asr','tts'].includes(body.speechMode)))) fail(400,'INVALID_INPUT','体验参数无效');
    if (!identifier(body.requestId) || !validCallModel(body.model) ||
        !validRouteOptions(body.model,body.routing) || isTenantRouteCall(body.model) && (body.task !== 'text' || body.images) ||
        !Array.isArray(body.messages) || body.messages.length!==1 || body.messages[0]?.role!=='user' ||
        typeof body.messages[0].content!=='string' || !body.messages[0].content.trim() || body.messages[0].content.length>2000 ||
        Object.keys(body.messages[0]).some(key=>!['role','content'].includes(key))) fail(400,'INVALID_INPUT','请填写当前调用标识和 1–2000 字的消息');
    if(body.textTurn!==undefined){
      const turn=body.textTurn;
      fields(turn,['conversationId','messageId','question','images','temperature','topP','deepThinking','systemPrompt','maxTokens']);
      if(body.task!=='text' || !identifier(turn.conversationId) || !identifier(turn.messageId) ||
        typeof turn.question!=='string' || turn.question.length>6000 ||
        (turn.systemPrompt!==undefined && (typeof turn.systemPrompt!=='string' || turn.systemPrompt.length>8000)) ||
        (turn.maxTokens!==undefined && (!Number.isSafeInteger(turn.maxTokens) || turn.maxTokens<1)) ||
        !Array.isArray(turn.images) || turn.images.length>8 ||
        turn.images.some(name=>typeof name!=='string' || !name || name.length>255) ||
        typeof turn.deepThinking!=='boolean' || !Number.isFinite(turn.temperature) || turn.temperature<0 || turn.temperature>2 ||
        !Number.isFinite(turn.topP) || turn.topP<0 || turn.topP>1)fail(400,'INVALID_INPUT','文本对话记录无效');
    }
    return json(await marketCompletion(db,session,body));
  }
  const actor = await authenticate(request, db);
  if (callTemplatesPath) {
    if (!canAccessPage(actor.role, 'model-market', license)) fail(403, 'FORBIDDEN', '当前账号无调用示例访问权限');
    const canEdit = WRITE_ROLES.includes(actor.role);
    if (method === 'GET') {
      return json({ baseUrl: callExampleBaseUrl(env.MOMA_API_BASE_URL), canEdit, templates: await readCallExampleTemplates(db) });
    }
    if (method !== 'POST') fail(405, 'METHOD_NOT_ALLOWED', '请求方法不支持');
    if (!canEdit) fail(403, 'FORBIDDEN', '当前账号无调用示例编辑权限');
    const body = await bodyJson(request);
    if (body?.action === 'delete') {
      fields(body, ['action', 'templateId', 'confirmed', 'expectedRevisions']);
      if (body.confirmed !== true || !identifier(body.templateId)) fail(400, 'INVALID_INPUT', '请选择并确认删除调用模板');
      return json(await deleteCallExampleTemplate(db, body.templateId, body.expectedRevisions));
    }
    const creating = body?.action === 'create';
    fields(body, creating ? ['action', 'protocol', 'mode'] : ['templateId', 'language', 'code', 'expectedRevision']);
    if (creating) {
      const { protocol, mode } = body;
      const validName = name => typeof name === 'string' && name.trim().length <= callExampleTemplateNameMaxLength &&
        !/[\p{Cc}\p{Cf}]/u.test(name) && Boolean(normalizeCallExampleTemplateName(name));
      if (!validName(protocol) || !validName(mode)) {
        fail(400, 'INVALID_INPUT', '接口格式和调用模式均须填写，每项最多 80 字');
      }
      const created = await createCallExampleTemplate(db, protocol.trim(), mode.trim());
      if (!created) fail(409, 'TEMPLATE_EXISTS', '该接口格式与调用模式的模板已存在');
      return json({ template: created }, 201);
    }
    const template = await readCallExampleTemplate(db, body.templateId);
    if (!template) fail(400, 'INVALID_INPUT', '调用模板类型无效');
    if (!validSiteRevision(body.expectedRevision)) fail(400, 'INVALID_INPUT', '模板版本无效');
    const issue = validateChatCompletionTemplate(body.language, body.code, template);
    if (issue) fail(400, 'INVALID_INPUT', {
      'invalid-language': '模板语言无效',
      'invalid-length': '请输入有效代码，最多 24,000 字符',
      'missing-parameters': '请保留服务地址、模型调用名和本地 API Key 设置',
      'unknown-parameter': '请使用通用模板参数中的键',
      'contains-key': '请使用 YOUR_API_KEY 占位符',
    }[issue] || '模板内容无效');
    const saved = await saveCallExampleSnippet(db, template, body.language, body.code, body.expectedRevision);
    if (!saved) fail(409, 'REVISION_CONFLICT', '该语言的模板已更新，请核对后再保存');
    return json({ template: saved });
  }
  if (tenantResources) {
    if (actor.role !== '平台管理员') fail(403,'FORBIDDEN','只有系统管理员可以管理指定组织的资源');
    const [,tenantId,resource] = tenantResources;
    const session = await adminTenantSession(db,actor,tenantId,license);
    if (resource === 'workspace' && method === 'GET') {
      return json(await tenantWorkspace(db,session));
    }
    if (resource === 'workspace' || method !== 'POST') fail(405,'METHOD_NOT_ALLOWED','请求方法不支持');
    if (resource === 'invitations') {
      const body = await bodyJson(request);
      fields(body,['membershipId']);
      return json(await issueCustomerInvitation(db,session,body.membershipId),201);
    }
    const {body,options} = await approvalInput({actor,organizationSession:session});
    fields(body,['operationId','tenantId','expectedRevision','action','data']);
    if (body.action !== 'organization') fail(403,'FORBIDDEN','后台项目只读，请在用户控制台管理');
    return approvalResponse(await tenantCommand(db,session,body,options));
  }
  if (credentialPath) {
    if (method !== 'POST') fail(405, 'METHOD_NOT_ALLOWED', '请求方法不支持');
    if (actor.role !== '平台管理员') fail(403, 'FORBIDDEN', '仅平台管理员可验证后查看上游 API 密钥摘要');
    const body = await bodyJson(request, 4096);
    fields(body, ['keyId', 'accessCode']);
    if (!identifier(body.keyId) || typeof body.accessCode !== 'string' || body.accessCode.length < 8 || body.accessCode.length > 128) fail(400, 'INVALID_INPUT', '请输入当前账号访问码');
    let hashes;
    try { hashes = JSON.parse(env.MODEL_OPS_LOGIN_HASHES || '{}'); } catch { fail(503, 'LOGIN_UNAVAILABLE', '当前账号验证尚未配置'); }
    if (!hashes || typeof hashes !== 'object' || Array.isArray(hashes)) fail(503, 'LOGIN_UNAVAILABLE', '当前账号验证尚未配置');
    const account = await adminLoginAccount(db, actor.id, await digest(body.accessCode), hashes);
    const result = await channelCredentialAccess(db, actor, credentialPath[1], body.keyId, account?.id === actor.id);
    if (!result.verified) fail(403, 'INVALID_CREDENTIAL_ACCESS_CODE', '当前账号访问码不正确');
    return json(result);
  }
  if (path === '/auth/me' && method === 'GET') {
    const session = actor.login_name===dualDemoAdminLogin && actor.role==='平台管理员'
      ? await marketSession(db,request,license) : null;
    const {id, name} = session?.user.id===dualDemoUserId ? session.tenant : {};
    return json({ account: { id: actor.id, name: actor.name, role: actor.role, ...(id && {selectedEnterprise:{id,name}}) } });
  }
  if (applicationPaths.includes(path)) {
    if (!['平台管理员','运营人员','运维人员'].includes(actor.role)) fail(403,'FORBIDDEN','当前账号无业务工作区权限');
    const configured=Object.entries(JSON.parse(env.MODEL_OPS_LOGIN_HASHES || '{}'))
      .filter(([,value])=>typeof value==='string' && /^[a-f0-9]{64}$/.test(value)).map(([id])=>id);
    if (path === '/application' && method === 'GET') return json(await applicationBootstrap(db,actor,configured));
    if (path === '/application/open' && method === 'POST') {
      await initializeApplication(db);
      return json(await applicationBootstrap(db,actor,configured));
    }
    if (path === '/application/commands' && method === 'POST') {
      const {body,options} = await approvalInput({actor});
      fields(body,['operationId','expectedRevision','action']);
      return approvalResponse(await applicationCommand(db,actor,body,idempotencyKey,configured,license,options));
    }
    fail(405,'METHOD_NOT_ALLOWED','请求方法不支持');
  }
  if (resource?.[1]==='operations' && !resource[3] && method==='GET') {
      const row = await db.prepare('SELECT id,response_json FROM operations WHERE id=? AND actor_id=?').bind(resource[2], actor.id).first();
      if (!row) fail(404, 'NOT_FOUND', '未查到已提交操作，请使用原标识核对或重试');
      return json(JSON.parse(row.response_json));
    }
  if (newServices) {
    if (!WRITE_ROLES.includes(actor.role)) fail(403, 'FORBIDDEN', '当前账号无模型运营访问权限');
    if (method === 'GET') {
      const inspect = url.searchParams.get('inspect');
      return json(inspect === null
        ? { ...await newModelServices(db), baseUrl: callExampleBaseUrl(env.MOMA_API_BASE_URL) }
        : await inspectNewModelService(db, inspect));
    }
    if (method !== 'POST') fail(405, 'METHOD_NOT_ALLOWED', '请求方法不支持');
    const {body,options} = await approvalInput({actor});
    if (body?.action === 'batchCreate') {
      fields(body, ['action', 'operationId', 'rows']);
      if (Array.isArray(body.rows)) body.rows.forEach(row => fields(row, ['id', 'name', 'callId', 'type', 'note', 'description', 'sourceId', 'fingerprint', 'protocols']));
      return approvalResponse(await batchCreateNewModelServices(db,actor,body,idempotencyKey,options));
    }
    fields(body, ['action', 'id', 'revision', 'row', 'operationId', 'expectedSale']);
    return approvalResponse(await changeNewModelService(db,actor,body,idempotencyKey,options));
  }
  if (versionAliases) {
    if (!WRITE_ROLES.includes(actor.role)) fail(403, 'FORBIDDEN', '当前账号无模型别名管理权限');
    if (method === 'GET') return json(await modelVersionAliases(db, actor));
    if (method !== 'POST') fail(405, 'METHOD_NOT_ALLOWED', '请求方法不支持');
    const {body,options} = await approvalInput({actor},2048+4096);
    fields(body, ['action', 'id', 'revision', 'operationId', 'row']);
    if (body.row !== undefined) fields(body.row, ['id', 'alias', 'targetServiceId']);
    return approvalResponse(await changeModelVersionAlias(db,actor,body,idempotencyKey,options));
  }
  if (serviceSalesPath) {
    if (!canAccessPage(actor.role, 'model-prices')) fail(403, 'FORBIDDEN', '当前账号无模型销售访问权限');
    if (method === 'GET') {
      requireCommerce();
      return json(await readModelServiceSales(db, actor));
    }
    if (method !== 'POST') fail(405, 'METHOD_NOT_ALLOWED', '请求方法不支持');
    if (!WRITE_ROLES.includes(actor.role)) fail(403, 'FORBIDDEN', '当前账号无模型销售写入权限');
    requireCommerce(true);
    const {body,options} = await approvalInput({actor});
    fields(body, ['action','serviceId','revision','operationId','items','stage','grayTenantIds']);
    return approvalResponse(await changeModelServiceSale(db,actor,body,idempotencyKey,options));
  }
  if (servicePricesPath) {
    if (!canAccessPage(actor.role, 'enterprise-model-prices')) fail(403, 'FORBIDDEN', '当前账号无模型价格访问权限');
    if (method === 'GET') return json(await readModelServicePrices(db));
    if (method !== 'POST') fail(405, 'METHOD_NOT_ALLOWED', '请求方法不支持');
    if (!WRITE_ROLES.includes(actor.role)) fail(403, 'FORBIDDEN', '当前账号无模型价格写入权限');
    const {body,options} = await approvalInput({actor});
    fields(body, ['action','serviceId','revision','operationId','items']);
    return approvalResponse(await changeModelServicePrice(db,actor,body,idempotencyKey,options));
  }
  const pageId = path === '/channel-health' ? 'providers-health' : auditPath ? 'audit-logs' : trafficPath || trafficHistoryPath ? 'traffic-limits' : packagePath ? 'package-production' : dictionary ? 'tariff-dictionary' : path.startsWith('/materials') ? 'model-templates'
    : path.startsWith('/suppliers') || path.startsWith('/channels') ? 'providers-reference' : 'listing-new';
  if (!canAccessPage(actor.role, pageId)) fail(403, 'FORBIDDEN', '当前账号无此页面访问权限');
  if (path === '/channel-health') {
    if (method !== 'GET') fail(405, 'METHOD_NOT_ALLOWED', '请求方法不支持');
    const state = await loadModelWorkspace(db, actor, { simulation: false });
    const providers = supplierDirectory(state).filter(row => !row.deletedAt && !row.id.startsWith('service-review-provider-'));
    return json({ catalogue: channelHealthCatalogue(connectionDirectoryRows(state, providers), canAccessPage(actor.role, 'providers-reference')) });
  }
  if (auditPath) {
    if (method !== 'GET') fail(405, 'METHOD_NOT_ALLOWED', '请求方法不支持');
    if (auditPath[1]) {
      const event = await auditLogDetail(db, auditPath[1]);
      if (!event) fail(404, 'NOT_FOUND', '审计记录不存在');
      return json({ accountId: actor.id, event });
    }
    const params = url.searchParams, now = Date.now(), { limit, after, q } = pagination(url, 1200);
    const from = Number(params.get('from') ?? now - 7 * 86400000);
    const to = Number(params.get('to') ?? now);
    if (!Number.isSafeInteger(from) || !Number.isSafeInteger(to) || from < 0 || to > 8.64e15 || from > to) fail(400, 'INVALID_INPUT', '时间范围无效');
    const action = params.get('action'), status = params.get('status'), type = params.get('type');
    const tenant=params.get('tenant') || '', project=params.get('project') || '';
    if ((tenant && !identifier(tenant)) || (project && !identifier(project))) fail(400,'INVALID_INPUT','空间或项目筛选无效');
    if ((action && !Object.hasOwn(AUDIT_ACTIONS, action)) || (status && !Object.hasOwn(AUDIT_RESULTS, status)) ||
        (type && !Object.hasOwn(AUDIT_OBJECT_FILTERS, type))) fail(400, 'INVALID_INPUT', '审计筛选条件无效');
    const account = (params.get('actor') || '').trim();
    if (account.length > 100) fail(400, 'INVALID_INPUT', '操作人搜索内容过长');
    const data = await auditLogPage(db, { limit, after, from, to, action, status, type, tenant, project, q:q.toLowerCase(), actor:account.toLowerCase() });
    if (!data) fail(400, 'INVALID_INPUT', '分页游标无效');
    return json({ accountId: actor.id, ...data });
  }
  if (trafficHistoryPath) {
    if (method !== 'GET') fail(405, 'METHOD_NOT_ALLOWED', '请求方法不支持');
    return json(await trafficHistory(db, actor, url));
  }
  if (trafficPath) {
    if (method === 'GET') return json(await readTrafficLimits(db, actor));
    if (method !== 'POST') fail(405, 'METHOD_NOT_ALLOWED', '请求方法不支持');
    const {body,options} = await approvalInput({actor},32*1024);
    fields(body, ['operationId', 'expectedRevision', 'accountId', 'operation', 'id', 'data']);
    return approvalResponse(await updateTrafficLimits(db,actor,body,idempotencyKey,options));
  }
  if (packagePath) requireCommerce(path === '/package-management/commands');
  if (path === '/package-management' && method === 'GET') return json(await packageBootstrap(db, actor));
  if (path === '/package-management/factor-history' && method === 'GET') return json(await packageFactorHistory(db, url.searchParams.get('model')));
  if (path === '/package-management/commands' && method === 'POST') {
    const {body,options} = await approvalInput({actor},16 * 1024);
    return approvalResponse(await packageCommand(db, actor, body, idempotencyKey, options));
  }
  if(path==='/model-operations' && method==='GET')return new Response(await modelBootstrap(db,actor),{headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
  if (path === '/channels/consistency') {
    if (method !== 'GET') fail(405, 'METHOD_NOT_ALLOWED', '请求方法不支持');
    return json(await channelIndexCheck(db, actor));
  }
  if (path === '/model-operations/commands' && method === 'POST') {
    const {body,options} = await approvalInput({actor},10*1024*1024+65536);
    if (commercialModelWrite(body.action)) requireCommerce(true);
    if (!license.commercial && body.action?.operation === 'marketCardSetStatus' && body.action.data?.listing_stage === 'gray') {
      const tenantIds = body.action.data?.scope?.tenantIds;
      const { internalTenantId } = await readProjectSpacePolicy(db);
      if (Array.isArray(tenantIds) && tenantIds.some(id => id !== internalTenantId)) requireCommerce();
    }
    return approvalResponse(await modelCommand(db,actor,body,idempotencyKey,license,options));
  }
  if(path.startsWith('/simulation/')){const result=await simulationRequest(db,actor,path.slice('/simulation'.length)+url.search,method,method==='GET'?{}:await bodyJson(request),request.headers.get('idempotency-key'));return json(result,result.error?422:200);}
  if (['/materials','/services','/suppliers'].includes(path) && method === 'GET') return json(await list(db, url, path.slice(1)));
  if (dictionary && method === 'GET') {
    const table = { items: 'billing_items', units: 'billing_units', currencies: 'currencies' }[dictionary[1]];
    const p = pagination(url), rows = await db.prepare(`SELECT * FROM ${table} WHERE deleted_at IS NULL AND id>? ORDER BY id LIMIT ?`).bind(p.after, p.limit + 1).all();
    return json(page(rows.results, p.limit));
  }
  if (resource) {
    const [, kind, id, action] = resource;
    if (kind === 'services' && action === 'visibility' && method === 'POST') return visibility(request,db,actor,id,approvalInput);
    if (kind === 'services' && action === 'workspace' && method === 'GET') return json(await workspace(db, id));
    if (kind === 'materials' && !action && method === 'GET') {
      const row = await db.prepare('SELECT * FROM materials WHERE id=? AND deleted_at IS NULL').bind(id).first();
      if (!row) fail(404, 'NOT_FOUND', '模型资料不存在');
      return json({ material: material(row) });
    }
    if (kind === 'services' && action === 'history' && method === 'GET') {
      const p = pagination(url), rows = await db.prepare(`SELECT e.id,e.operation_id,e.entity_type,e.entity_id,e.action,e.diff_json,e.created_at,
        json_remove(e.record_json,'$.platformAudit') AS record_json FROM audit_events e JOIN audit_models a ON a.audit_id=e.id
        JOIN services s ON s.material_id=a.material_id WHERE s.id=? AND e.id>? ORDER BY e.id LIMIT ?`).bind(id, p.after, p.limit + 1).all();
      return json(page(rows.results, p.limit));
    }
    if (kind === 'suppliers' && action === 'workspace' && method === 'GET') {
      const p = pagination(url), result = await db.batch([
        db.prepare('SELECT id,code,name,profile_json,builtin,enabled,revision FROM suppliers WHERE id=? AND deleted_at IS NULL').bind(id),
        db.prepare('SELECT * FROM supplier_models WHERE supplier_id=? AND removed_at IS NULL AND id>? ORDER BY id LIMIT ?').bind(id, p.after, p.limit + 1),
      ]);
      if (!result[0].results.length) fail(404, 'NOT_FOUND', '服务商不存在');
      return json({ supplier: decode(result[0].results[0]), models: page(result[1].results, p.limit) });
    }
    if (kind === 'channels' && method === 'GET') {
      const p = pagination(url), result = await db.batch([
        db.prepare('SELECT * FROM channels WHERE id=? AND deleted_at IS NULL').bind(id),
        db.prepare('SELECT * FROM channel_models WHERE channel_id=? AND removed_at IS NULL AND id>? ORDER BY id LIMIT ?').bind(id, p.after, p.limit + 1),
      ]);
      if (!result[0].results.length) fail(404, 'NOT_FOUND', '连接不存在');
      if (action) fail(404, 'NOT_FOUND', '此连接不支持该操作');
      return json({ channel: decode(result[0].results[0]), models: page(result[1].results, p.limit) });
    }
  }
  fail(404, 'NOT_FOUND', '接口不存在或不支持该操作，请检查请求地址和方法');
}

export async function handleModelOperations(request, env) {
  const sentId=request.headers.get('x-request-id');
  const requestId=new URL(request.url).pathname===API_PREFIX+CHAT_COMPLETIONS && identifier(sentId) ? sentId : resourceId('request');
  try { const response = await route(request,env,requestId); response.headers.set('X-Request-Id', requestId); return response; }
  catch (error) {
    const known=error instanceof ApiError || Number.isInteger(error.status) && typeof error.code==='string';
    const status=known?error.status:503;
    if (!known) console.error(JSON.stringify({ requestId, code: 'DATABASE_UNAVAILABLE', reason:String(error.cause?.message || error.message).slice(0,300) }));
    return json({ error: { code: known ? error.code : 'DATABASE_UNAVAILABLE', message: known ? error.message : '数据库暂不可用，请稍后核对原操作结果', requestId, ...(known && error.details ? {details:error.details} : {}) } }, status, { 'X-Request-Id': requestId });
  }
}
import { canAccessPage } from '../src/admin-v2/navigation.mjs';

