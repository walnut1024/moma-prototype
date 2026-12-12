import { activeProjectMembers, projectRole, tenantProjectAdmin } from '../src/project-access.mjs';
import { maskedProjectKeys } from '../src/project-keys.mjs';
import { organizationGrantCandidates, organizationGrantCandidate } from './approval-business.js';
import { dualDemoUserId, dualDemoAdminLogin } from './customer-identity.js';
import { resourceId } from '../src/resource-id.mjs';
import { adminApprovalPoints, adminApprovalSource } from '../src/admin-v2/approval-points.mjs';

const platform = '';
const adminRoles = ['平台管理员', '运营人员', '运维人员'];
const executionLease = 30_000;
const tenantRules = [
  ['project-models','项目模型开通','在企业已有资格的范围内开通模型服务'],
  ['project-budget','项目预算上调','提高 Token 额度或取消限额'],
  ['project-routing','项目智能路由发布','发布或切换当前项目策略版本'],
  ['project-key','指定 API 密钥限额扩大','提高密钥限额或扩大允许范围'],
  ['cross-model','对外模型授权申请需内部审核','先由本企业审核，再送平台'],
];
const commercialOnly = new Set(['model-sale','package-management','site-agreements','finance-adjustment']);
const privateOnly = new Set(['site-agreements','site-settings']);
const enterpriseOnly = new Set(['organization-grant','cross-model','enterprise-price','organization-permissions']);
const managedTenant = session => session && session.tenant.type !== '个人';
const isId = id => typeof id === 'string' && /^[A-Za-z0-9_.:-]{1,200}$/.test(id);
const error = (status, code, message, details) => { throw Object.assign(Error(message), { status, code, details }); };
const read = row => row && ({ ...JSON.parse(row.record_json), revision:row.revision });
const publicPerson = ({id,name,role}) => ({id,name,role});
const notFound = () => error(404,'APPROVAL_NOT_FOUND','审批单不存在或无权查看');
const stateConflict = () => error(409,'APPROVAL_CONFLICT','审批单已更新，请刷新后重试');
const cleanText = (value, limit = 1000) => typeof value === 'string' && value.trim().length <= limit ? value.trim() : '';
const timestamp = () => new Date().toISOString();
const membershipRole = (project,person) => person && projectRole(project,{...person,id:person.membershipId});
const canReviewAdmin = (person, ruleId) => {
  if (!person || !adminRoles.includes(person.role)) return false;
  if (['cross-model','organization-grant','organization-permissions','site-agreements','site-settings','announcements',
    'admin-accounts','software-license','finance-adjustment'].includes(ruleId)) return person.role === '平台管理员';
  if (ruleId === 'platform-routing') return true;
  if (ruleId === 'deployments') return person.role !== '运营人员';
  return person.role !== '运维人员';
};

async function referenceState(db) {
  const row = await db.prepare('SELECT reference_json FROM model_workspace WHERE id=1').first();
  if (!row) error(503,'DATABASE_UNAVAILABLE','业务工作区尚未初始化');
  return JSON.parse(row.reference_json);
}

async function adminPeople(db) {
  return (await db.prepare("SELECT id,name,role FROM admin_accounts WHERE enabled=1 ORDER BY name,id").all()).results.filter(person => adminRoles.includes(person.role));
}

function availableDefinitions(ctx) {
  const src = ctx.scope === 'admin' ? adminApprovalPoints : tenantRules;
  return src.filter(([id]) => {
    if (privateOnly.has(id) && !ctx.privateSite) return false;
    if (commercialOnly.has(id)) return ctx.license.commercial;
    if (enterpriseOnly.has(id)) return ctx.scope === 'admin' ? !ctx.license.commercial : ctx.internal;
    return true;
  }).map(([id,title,description])=>({id,title,description}));
}

export async function approvalContext({db,actor,session,license,privateSite=false}) {
  if (!session) {
    if (!actor || !adminRoles.includes(actor.role)) error(403,'FORBIDDEN','当前账号无后台审批权限');
    return {db,scope:'admin',ownerId:platform,actor:publicPerson(actor),admin:actor,license,privateSite,canManage:actor.role==='平台管理员',people:await adminPeople(db),projects:[],keys:[]};
  }
  const viewer = {id:session.user.id,name:session.user.name || session.tenant.name,role:session.tenant.role};
  if (!managedTenant(session)) return {db,scope:'tenant',ownerId:session.tenant.id,actor:viewer,session,license,personal:true,canManage:false,people:[],projects:[],keys:[]};
  const state = await referenceState(db);
  const people = activeProjectMembers({users:state.users || [],memberships:state.memberships || []},session.tenant.id)
    .map(row=>({ ...row,membershipId:row.id,id:row.userId }));
  const member = people.find(p=>p.id===viewer.id);
  const canManage = tenantProjectAdmin(member);
  const allProjects = (state.projects || []).filter(row=>row.tenantId===session.tenant.id && row.status==='正常');
  const projects = allProjects.filter(row=>canManage || membershipRole(row,member));
  const projectIds = new Set(projects.map(row=>row.id));
  const keys = canManage ? maskedProjectKeys((state.apiKeys || []).filter(row=>row.tenantId===session.tenant.id &&
    row.kind!=='experience' && row.status!=='已删除' && projectIds.has(row.projectId)))
      .map(({id,name,projectId,secretPreview})=>({id,name,projectId,masked:secretPreview})) : [];
  return {db,scope:'tenant',ownerId:session.tenant.id,tenantId:session.tenant.id,tenantName:session.tenant.name,
    actor:publicPerson(member || viewer),session,license,internal:session.tenant.internal===true,canManage,people,projects,allProjects,keys,state};
}

async function rulesFor(ctx) {
  if (ctx.personal) return [];
  const { results } = await ctx.db.prepare('SELECT rule_id,revision,record_json FROM approval_rules WHERE scope=? AND owner_id=?')
    .bind(ctx.scope,ctx.ownerId).all();
  const persisted = new Map(results.map(row=>[row.rule_id,read(row)]));
  return availableDefinitions(ctx).map(definition=>({ enabled:false, approverIds:[], projectId:null, keyId:null,
    executorId:null, revision:0, ...persisted.get(definition.id), ...definition }));
}

function eligibleReviewer(ctx, person, ruleId, projectId) {
  if (ctx.scope === 'admin') return canReviewAdmin(person,ruleId);
  if (!person) return false;
  if (ruleId==='cross-model') return true;
  if (tenantProjectAdmin(person)) return true;
  return !projectId || Boolean(membershipRole(ctx.allProjects?.find(p=>p.id===projectId) || {},person));
}

function authority(ctx, now) {
  if (ctx.scope==='admin') {
    return {sql:`EXISTS(SELECT 1 FROM admin_sessions s JOIN admin_accounts a ON a.id=s.actor_id
      WHERE s.id=? AND s.actor_id=? AND s.expires_at>? AND s.revoked_at IS NULL AND a.enabled=1 AND a.role=?)`,
    args:[ctx.admin.session_id,ctx.actor.id,now,ctx.actor.role]};
  }
  return {sql:`EXISTS(SELECT 1 FROM market_sessions WHERE token_hash=? AND tenant_id=? AND user_id=? AND expires_at>?)
    AND (SELECT commit_seq FROM db_state WHERE id=1)=?`,
    args:[ctx.session.hash,ctx.tenantId,ctx.actor.id,now,ctx.session.commitSeq]};
}

async function saveRule(ctx, body, rules) {
  if (!ctx.canManage) error(403,'FORBIDDEN','仅管理员可以管理审批规则');
  const current = rules.find(row=>row.id===body.ruleId);
  if (!current || typeof body.enabled!=='boolean' || !Array.isArray(body.approverIds) || body.approverIds.length>30 ||
    new Set(body.approverIds).size!==body.approverIds.length || body.approverIds.some(id=>!isId(id))) {
    error(400,'INVALID_INPUT','审批规则或审批人员无效');
  }
  if (body.expectedRevision!==undefined && body.expectedRevision!==current.revision) stateConflict();
  const projectId = body.projectId || null, keyId = body.keyId || null, executorId = body.executorId || null;
  if (projectId && (ctx.scope!=='tenant' || current.id==='cross-model' || !ctx.projects.some(p=>p.id===projectId)) ||
      keyId && (current.id!=='project-key' || !ctx.keys.some(k=>k.id===keyId && k.projectId===projectId))) {
    error(422,'INVALID_APPROVAL_SCOPE','项目或密钥范围无效');
  }
  if (body.enabled && !body.approverIds.length) error(422,'APPROVER_REQUIRED','开启规则前请选择审批人');
  if (body.approverIds.some(id=>!eligibleReviewer(ctx,ctx.people.find(p=>p.id===id),current.id,projectId)) &&
      (body.enabled || body.approverIds.some(id=>!current.approverIds.includes(id)))) error(422,'INVALID_APPROVER','审批人员不在该规则的管理范围内');
  if (executorId && (ctx.scope!=='admin' || current.id!=='cross-model' ||
      ctx.people.find(p=>p.id===executorId)?.role!=='平台管理员')) error(422,'INVALID_EXECUTOR','请选择有效的平台授权执行人');
  const next = {...current,enabled:body.enabled,approverIds:body.approverIds,projectId,keyId,executorId,revision:current.revision+1};
  const guard = authority(ctx,Date.now());
  const [written] = await ctx.db.batch([
    ctx.db.prepare(`INSERT INTO approval_rules(scope,owner_id,rule_id,revision,record_json)
      SELECT ?,?,?,?,? WHERE (${guard.sql}) AND (?=0 OR EXISTS (SELECT 1 FROM approval_rules WHERE scope=? AND owner_id=? AND rule_id=?))
      ON CONFLICT(scope,owner_id,rule_id) DO UPDATE SET revision=excluded.revision,record_json=excluded.record_json WHERE approval_rules.revision=?`)
      .bind(ctx.scope,ctx.ownerId,current.id,next.revision,JSON.stringify(next),...guard.args,current.revision,ctx.scope,ctx.ownerId,current.id,current.revision),
    ctx.db.prepare('INSERT INTO approval_rule_events(id,scope,owner_id,rule_id,actor_id,created_at,record_json) SELECT ?,?,?,?,?,?,? WHERE changes()=1')
      .bind(resourceId('approval-rule'),ctx.scope,ctx.ownerId,current.id,ctx.actor.id,Date.now(),JSON.stringify({before:current,after:next})),
    ctx.db.prepare('UPDATE db_state SET commit_seq=commit_seq+1 WHERE id=1 AND changes()=1'),
  ]);
  if (!written.meta.changes) stateConflict();
  return {rule:next};
}

const openStage = (record, scope) => record.approvalStatus==='pending' && record.nodes.filter(node=>node.side===scope && node.status==='pending');
const sameApplicant = (ctx,record) => record.applicantId===ctx.actor.id &&
  (record.scope==='cross' ? ctx.scope==='tenant' : ctx.scope===record.scope);
function visibleRecord(ctx, record) {
  if (!record || ctx.personal || ctx.scope==='tenant' && record.tenantId!==ctx.tenantId ||
      ctx.scope==='admin' && record.scope==='tenant' ||
      ctx.scope==='admin' && record.scope==='cross' && !record.platformVisible) return false;
  return ctx.canManage || sameApplicant(ctx,record) ||
    record.nodes.some(node=>node.side===ctx.scope && node.approverIds.includes(ctx.actor.id) &&
      eligibleReviewer(ctx,ctx.people.find(p=>p.id===ctx.actor.id),node.ruleId,record.projectId)) ||
    record.executor?.scope===ctx.scope && record.executor.id===ctx.actor.id;
}

function pendingNodes(ctx,record) {
  if (sameApplicant(ctx,record) || linkedApplicant(ctx,record,ctx.actor.id) ||
      record.scope==='cross' && record.stage!==(ctx.scope==='admin'?'platform':'tenant')) return [];
  return (openStage(record,ctx.scope) || []).filter(node=>node.approverIds.includes(ctx.actor.id) &&
    eligibleReviewer(ctx,ctx.people.find(p=>p.id===ctx.actor.id),node.ruleId,record.projectId));
}

function canExecute(ctx, record) {
  if (record.approvalStatus!=='approved' || record.executor?.scope!==ctx.scope || record.executor.id!==ctx.actor.id) return false;
  if (record.scope==='cross' && ctx.actor.role!=='平台管理员') return false;
  if (ctx.scope==='tenant' && record.projectId && !ctx.projects.some(p=>p.id===record.projectId &&
      (ctx.canManage || membershipRole(p,ctx.people.find(row=>row.id===ctx.actor.id))==='项目管理员'))) return false;
  return ['ready','failed'].includes(record.executionStatus) ||
    (record.executionStatus==='running' && record.executionLease<Date.now());
}

function publicRecord(ctx, record) {
  const mine = sameApplicant(ctx,record);
  const finished = record.history.filter(event=>event.side===ctx.scope || event.external || record.scope!=='cross');
  const executionStarted = record.executionStatus==='running' || record.executionStatus==='applied';
  const {id,number,title,ruleId,scope,tenantId,tenantName,projectId,target,reason,before,after,approvalStatus,executionStatus,stage,
    applicantId,applicantName,createdAt,updatedAt,revision,executionMessage,modelServiceId} = record;
  const definitionTitle = (side,rid) => (side==='admin'?adminApprovalPoints:tenantRules).find(([id])=>id===rid)?.[1] || title;
  const ruleTitle = definitionTitle(scope==='cross' ? ctx.scope : scope,ruleId);
  const nodes = (scope!=='cross' || ctx.scope==='tenant' || record.platformVisible ? record.nodes : [])
    .map(node=>({ruleId:node.ruleId,title:scope==='cross' && node.side!==ctx.scope
      ? node.side==='admin'?'平台审核':'企业内部审核' : definitionTitle(node.side,node.ruleId),status:node.status,side:node.side,
      ...(node.side===ctx.scope && {approverNames:ctx.people.filter(person=>node.approverIds.includes(person.id)).map(p=>p.name)})}));
  return { id,number,title,ruleId,ruleTitle,scope,tenantId,tenantName,projectId,target,reason,before,after,approvalStatus,executionStatus,stage,
    ...(ctx.scope==='admin' && { businessRoute:adminApprovalSource(record) }),
    applicantId,applicantName,createdAt,updatedAt,revision,modelServiceId,nodes,mine, handled:finished.some(h=>h.actorId===ctx.actor.id && ['approve','reject'].includes(h.action)),
    executionMessage:scope==='cross' && ctx.scope==='tenant' ? ['failed','conflict'].includes(executionStatus) ? '请联系平台管理员核对授权结果' : null : executionMessage,
    history:finished.map(h=>({action:h.action,actorId:h.side===ctx.scope?h.actorId:undefined,actorName:h.side===ctx.scope?h.actorName:h.side==='admin'?'平台审批人':'企业审批人',
      at:h.at,comment:h.comment,...(h.side===ctx.scope && h.internalComment ? {internalComment:h.internalComment}:{} )})),
    canApprove:pendingNodes(ctx,record).length>0,
    canWithdraw:mine && (approvalStatus==='pending' || approvalStatus==='approved' && !executionStarted && executionStatus==='ready'),
    canApply:canExecute(ctx,record),
    canTerminate:ctx.canManage && approvalStatus==='pending' && (scope!=='cross' || stage===(ctx.scope==='admin'?'platform':'tenant')) &&
      (openStage(record,ctx.scope)||[]).some(node=>!node.approverIds.some(id=>
        eligibleReviewer(ctx,ctx.people.find(person=>person.id===id),node.ruleId,record.projectId)))
  };
}

async function crossRule(ctx) {
  if (!ctx.internal || ctx.personal) return null;
  return read(await ctx.db.prepare("SELECT revision,record_json FROM approval_rules WHERE scope='admin' AND owner_id='' AND rule_id='cross-model'").first());
}

export async function approvalHome(ctx) {
  const rules = await rulesFor(ctx);
  const {results} = ctx.personal ? {results:[]} : await ctx.db.prepare(ctx.scope==='admin'
    ? "SELECT revision,record_json FROM approval_records WHERE scope IN ('admin','cross') ORDER BY updated_at DESC"
    : "SELECT revision,record_json FROM approval_records WHERE scope IN ('tenant','cross') AND owner_id=? ORDER BY updated_at DESC")
    .bind(...(ctx.scope==='admin'?[]:[ctx.ownerId])).all();
  const records = results.map(read).filter(record=>visibleRecord(ctx,record)).map(record=>publicRecord(ctx,record));
  const canRequestModel = ctx.scope==='tenant' && ctx.canManage && Boolean((await crossRule(ctx))?.enabled);
  const requestableModels = canRequestModel ? await organizationGrantCandidates(ctx) : [];
  const available = rules.filter(r=>r.enabled && r.id!=='cross-model' && (ctx.scope==='admin' ? canReviewAdmin(ctx.actor,r.id) :
    ctx.projects.some(p=>(!r.projectId || r.projectId===p.id) && (ctx.canManage || membershipRole(p,ctx.people.find(x=>x.id===ctx.actor.id))==='项目管理员'))))
    .map(({id,title})=>({id,title}));
  if (canRequestModel) available.push({id:'cross-model',title:'申请组织模型授权'});
  const editable = ctx.canManage ? rules.map(rule=>({...rule,eligibleApproverIds:ctx.people.filter(person=>
    eligibleReviewer(ctx,person,rule.id,rule.projectId)).map(person=>person.id)})) : [];
  return { rules:editable,people:ctx.canManage ? ctx.people.map(publicPerson) : [],records,available,canManage:ctx.canManage,
    canViewAll:ctx.canManage,pendingCount:records.filter(r=>r.canApprove||r.canApply).length,actor:ctx.actor,canRequestModel,requestableModels,
    projects:ctx.projects.map(({id,name})=>({id,name})),keys:ctx.keys };
}

function events(ctx, action, comment, external, internalComment) {
  return {action,actorId:ctx.actor.id,actorName:ctx.actor.name,side:ctx.scope,at:timestamp(),comment:comment || '',external,
    ...(internalComment && {internalComment})};
}

const linkedApplicant = (ctx,record,id) => ctx.scope==='admin' && record.scope==='cross' && record.applicantId===dualDemoUserId && id===dualDemoAdminLogin;

function approvalNode(ctx, rule, record) {
  const side = ctx.scope, applicantInSide = record.scope==='cross' ? side==='tenant' : side===record.scope;
  const approverIds = rule.approverIds.filter(id=>(!applicantInSide || id!==record.applicantId) && !linkedApplicant(ctx,record,id) &&
    eligibleReviewer(ctx,ctx.people.find(p=>p.id===id),rule.id,record.projectId));
  if (!approverIds.length) error(422,'NO_ELIGIBLE_APPROVER','没有可处理本次申请的审批人，请联系审批管理员');
  return {side,ruleId:rule.id,ruleRevision:rule.revision,approverIds,status:'pending'};
}

function baseRecord(ctx, proposal) {
  const id = resourceId('approval'), at = timestamp();
  const day = new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()).replaceAll('-','');
  return { id, number:(ctx.scope==='admin'?'SP':'SQ')+'-'+day+'-'+id.slice(-8).toUpperCase(),scope:ctx.scope,ownerId:ctx.ownerId,
    tenantId:ctx.tenantId,tenantName:ctx.tenantName,applicantId:ctx.actor.id,applicantName:ctx.actor.name,createdAt:at,updatedAt:at,
    approvalStatus:'pending',executionStatus:'none',stage:ctx.scope,history:[events(ctx,'submit',proposal.reason,true)],
    ...proposal };
}

const activeRecord = r => r.approvalStatus==='pending' || r.approvalStatus==='approved' && ['ready','running','failed'].includes(r.executionStatus);
async function insertRecord(ctx, record, requestKey, model = null, intake = null) {
  const now = Date.now();
  const guard = authority(ctx,now);
  const checks = [...record.nodes.map(node=>({scope:node.side, id:node.ruleId, revision:node.ruleRevision})),...(intake ? [intake] : [])];
  const ruleGuard = checks.map(()=>"EXISTS(SELECT 1 FROM approval_rules WHERE scope=? AND owner_id=? AND rule_id=? AND revision=? AND json_extract(record_json,'$.enabled')=1)").join(' AND ');
  const ruleArgs = checks.flatMap(rule=>[rule.scope,rule.scope==='admin'?platform:record.ownerId,rule.id,rule.revision]);
  const wrote = await ctx.db.prepare(`INSERT INTO approval_records(id,scope,owner_id,request_key,model_target,active,revision,updated_at,record_json)
    SELECT ?,?,?,?,?,1,1,?,? WHERE (${guard.sql}) AND (${ruleGuard}) ON CONFLICT DO NOTHING`)
    .bind(record.id,record.scope,record.ownerId,requestKey,model,now,JSON.stringify(record),...guard.args,...ruleArgs).run();
  if (!wrote.meta.changes) {
    const matching = read(await ctx.db.prepare('SELECT revision,record_json FROM approval_records WHERE scope=? AND owner_id=? AND request_key=?')
      .bind(record.scope,record.ownerId,requestKey).first());
    if (!matching) {
      if (model && await ctx.db.prepare("SELECT 1 FROM approval_records WHERE scope='cross' AND owner_id=? AND model_target=? AND active=1").bind(record.ownerId,model).first()) {
        error(409,'APPROVAL_ALREADY_PENDING','该事项已有在途审批，请联系当前企业管理员');
      }
      stateConflict();
    }
    if (!visibleRecord(ctx,matching)) notFound();
    if (matching.payloadHash!==record.payloadHash) error(409,'IDEMPOTENCY_CONFLICT','同一申请标识已用于其他变更');
    return {approval:publicRecord(ctx,matching)};
  }
  return {approval:publicRecord(ctx,{...record,revision:1})};
}

const privateKeys = /^(?:key|api[-_]?key|secret|password|token|cookie|keyInput|keyInputs|keyValue|secretValue|accessToken|authorization|accessCode|secretKey|privateKey|credential|passwordHash|apiKeyValue|(?:customer)?credentialDigest)$/i;
const secretText = /(?:\bBearer\s+[A-Za-z0-9_+/=-]{16,}\b|\bsk-[a-z0-9_-]{24,}|-----BEGIN(?: [A-Z]+)? PRIVATE KEY-----)/i;
function approvalText(value) {
  if (typeof value==='string' && secretText.test(value)) error(422,'APPROVAL_UNSUPPORTED_PAYLOAD','审批说明不能包含凭证，请移除后重试');
  return cleanText(value);
}
function forbiddenPayload(value) {
  return value && typeof value==='object' && Object.entries(value).some(([key,nested])=>
    privateKeys.test(key) && typeof nested==='string' && nested!=='' ||
    typeof nested==='string' && secretText.test(nested) || forbiddenPayload(nested));
}

async function payloadHash(value) {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(value))))]
    .map(byte=>byte.toString(16).padStart(2,'0')).join('');
}

export async function gateApproval(ctx,{path,key,reason,proposal}) {
  if (!proposal || ctx.personal) return null;
  const ids = proposal.ruleIds || [proposal.ruleId];
  const rules = (await rulesFor(ctx)).filter(rule=>rule.enabled && ids.includes(rule.id) && rule.id!=='cross-model' &&
    (!rule.projectId || rule.projectId===proposal.projectId) &&
    (!rule.keyId || rule.keyId===proposal.keyId || proposal.keyIds?.includes(rule.keyId)));
  if (!rules.length) {
    if (reason) error(409,'APPROVAL_SETTINGS_CHANGED','审批规则已变化，请重新核对办理方式');
    return null;
  }
  const approvalReason = approvalText(reason);
  const result = baseRecord(ctx,{ruleId:rules[0].id,title:proposal.title || rules[0].title,target:proposal.target || '',
    projectId:proposal.projectId || null,reason:approvalReason,before:proposal.before ?? null,after:proposal.after ?? null});
  result.nodes = rules.map(rule=>approvalNode(ctx,rule,result));
  const details = {title:result.title,ruleLabel:rules.map(r=>r.title).join('、'),
    approverNames:ctx.people.filter(p=>result.nodes.some(node=>node.approverIds.includes(p.id))).map(p=>p.name),
    before:result.before,after:result.after,changes:proposal.changes || []};
  if (proposal.unsafe || !proposal.payload || forbiddenPayload(proposal.payload) ||
      forbiddenPayload(result.before) || forbiddenPayload(result.after)) {
    error(422,'APPROVAL_UNSUPPORTED_PAYLOAD','本次变更包含无法保存在审批单中的资料，请拆分变更后提交');
  }
  if (!approvalReason) error(428,'APPROVAL_REQUIRED','请填写变更原因并提交审批',details);
  result.executor = {scope:ctx.scope,id:ctx.actor.id};
  const frozenKey = key || proposal.payload.operationId || resourceId('approval-write');
  result.payload = {path,key:frozenKey,body:proposal.payload};
  result.payloadHash = await payloadHash({path,key:frozenKey,body:proposal.payload});
  const maxRecordBytes = proposal.ruleId === 'site-settings' ? 1_997_000 : 1_000_000;
  if (new TextEncoder().encode(JSON.stringify(result)).length>maxRecordBytes) error(413,'SCOPE_TOO_LARGE','审批内容过大，请拆分变更');
  return insertRecord(ctx,result,ctx.actor.id+':'+path+':'+frozenKey);
}

async function requestModel(ctx, body, rules) {
  if (ctx.scope!=='tenant' || !ctx.canManage || !ctx.internal) error(403,'FORBIDDEN','只有组织管理员可申请组织模型授权');
  const offered = await crossRule(ctx), reason = approvalText(body.reason);
  if (!offered?.enabled) error(403,'APPROVAL_INTAKE_CLOSED','平台暂未开放线上申请');
  if (!isId(body.serviceId) || !reason) error(422,'INVALID_INPUT','请选择模型服务并填写申请用途');
  const model = await organizationGrantCandidate({...ctx,serviceId:body.serviceId});
  const admin = {scope:'admin',people:await adminPeople(ctx.db)};
  const override = read(await ctx.db.prepare("SELECT revision,record_json FROM approval_rules WHERE scope='admin' AND owner_id='' AND rule_id='organization-grant'").first());
  const internal = rules.find(r=>r.id==='cross-model' && r.enabled);
  const record = baseRecord(ctx,{scope:'cross',ruleId:'cross-model',title:'申请组织模型授权',target:model.name,modelServiceId:model.id,
    reason,payload:{serviceRevision:model.revision},before:{组织授权:'未授权'},after:{组织授权:'授予组织权限'},stage:internal?'tenant':'platform',platformVisible:!internal});
  const platformNode = approvalNode(admin,override?.enabled?override:offered,record);
  record.nodes = internal?[approvalNode(ctx,internal,record),platformNode]:[platformNode];
  const executorId = offered.executorId || platformNode.approverIds[0];
  if (admin.people.find(p=>p.id===executorId)?.role!=='平台管理员') error(422,'INVALID_EXECUTOR','平台暂时没有可用的授权执行人');
  record.executor = {scope:'admin',id:executorId};
  record.payloadHash = await payloadHash({tenantId:ctx.ownerId,modelServiceId:model.id,reason});
  return insertRecord(ctx,record,resourceId('approval-request'),model.id,{scope:'admin',id:'cross-model',revision:offered.revision});
}

async function updateRecord(ctx, current, next, guardIdentity = true) {
  const now = Date.now();
  next.updatedAt = new Date(now).toISOString();
  const guard = guardIdentity ? authority(ctx,now) : {sql:'1=1',args:[]};
  const result = await ctx.db.prepare(`UPDATE approval_records SET revision=revision+1,active=?,updated_at=?,record_json=?
    WHERE id=? AND revision=? AND (${guard.sql})`)
    .bind(activeRecord(next)?1:0,now,JSON.stringify(next),current.id,current.revision,...guard.args).run();
  if (!result.meta.changes) stateConflict();
  return {...next,revision:current.revision+1};
}

async function applyRecord(ctx, record, execute) {
  if (!canExecute(ctx,record)) error(403,'FORBIDDEN','当前账号无执行权限或该申请已处理');
  let claimed = await updateRecord(ctx,record,{...record,executionStatus:'running',executionLease:Date.now()+executionLease});
  let result;
  try {
    result = await execute(claimed, async payload => {
      claimed = await updateRecord(ctx,claimed,{...claimed,payload:{...claimed.payload,...payload}},false);
    });
  } catch (problem) {
    if (!problem.status || problem.status>=500) error(503,'APPROVAL_EXECUTION_PENDING','暂未收到执行回执，请稍后核对原执行结果');
    result = {status:problem.status,error:{code:problem.code,message:problem.message}};
  }
  if (result.status>=500) error(503,'APPROVAL_EXECUTION_PENDING','暂未收到执行回执，请稍后核对原执行结果');
  const executionStatus = result.error ? result.status===409 ? 'conflict' : 'failed' : 'applied';
  const next = {...claimed,executionStatus,executionLease:null,executionMessage:result.error?.message || null,
    history:[...claimed.history,events(ctx,executionStatus,'',claimed.scope==='cross')]};
  return {approval:publicRecord(ctx,await updateRecord(ctx,claimed,next,false))};
}

export async function approvalAction(ctx, body, execute) {
  if (!body || Array.isArray(body) || typeof body!=='object') error(400,'INVALID_INPUT','请求字段无效');
  if (body.action==='saveRule') return saveRule(ctx,body,await rulesFor(ctx));
  if (body.action==='requestModel') return requestModel(ctx,body,await rulesFor(ctx));
  if (!['approve','reject','withdraw','apply','terminate'].includes(body.action) || !isId(body.id)) error(400,'INVALID_INPUT','审批操作或单号无效');
  const record = read(await ctx.db.prepare('SELECT revision,record_json FROM approval_records WHERE id=?').bind(body.id).first());
  if (!visibleRecord(ctx,record)) notFound();
  if (body.action==='apply') return applyRecord(ctx,record,execute);
  const action = body.action;
  const comment = approvalText(body.comment), internalComment = approvalText(body.internalComment);
  if (['reject','terminate'].includes(action) && !comment) error(422,'COMMENT_REQUIRED','请填写办理原因');
  const next = structuredClone(record);
  const summary = publicRecord(ctx,record);
  if (action==='withdraw' || action==='terminate') {
    if (action==='withdraw' && !summary.canWithdraw || action==='terminate' && !summary.canTerminate) stateConflict();
    for (const node of next.nodes.filter(n=>n.status==='pending')) node.status='cancelled';
    if (record.approvalStatus==='approved') next.executionStatus='cancelled';
    else next.approvalStatus = action==='withdraw'?'withdrawn':'terminated';
  } else {
    const nodes = pendingNodes(ctx,record);
    if (!nodes.length) error(403,'FORBIDDEN','你无权处理此审批，或该环节已完成');
    // One person acts for one independent rule at a time even if selected on multiple rules.
    const node = next.nodes.find(n=>n.side===nodes[0].side && n.ruleId===nodes[0].ruleId);
    node.status = action==='reject'?'rejected':'approved';
    node.decidedBy = ctx.actor.id;
    if (action==='reject') {
      next.approvalStatus='rejected';
      for (const remaining of next.nodes.filter(n=>n.status==='pending')) remaining.status='cancelled';
    } else if (next.nodes.every(n=>n.status==='approved')) {
      next.approvalStatus='approved';
      next.executionStatus='ready';
    } else if (next.scope==='cross' && next.stage==='tenant') {
      next.stage='platform';
      next.platformVisible=true;
    }
  }
  const crossPublic = record.scope==='cross' && (ctx.scope==='admin' || action==='withdraw');
  next.history.push(events(ctx,action,comment,crossPublic,internalComment));
  return {approval:publicRecord(ctx,await updateRecord(ctx,record,next))};
}
