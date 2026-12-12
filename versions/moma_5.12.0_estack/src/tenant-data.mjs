import { resourceId } from './resource-id.mjs';
import { assertProjectAdministratorsPreserved, assertProjectDepartmentsPreserved } from './project-access.mjs';
import {descendantIds,existingMemberRoles,roles,statuses,memberPhoneError,normalizeMemberPhone} from './organization-data.mjs';

export function organizationProjection(state,tenantId) {
  const root=state.organizations.find(row=>row.tenantId===tenantId&&!row.parentId);
  const id=row=>row===root?.id?'root':row;
  return {rootId:root?.id,platformAccounts:state.users.filter(row=>row.invitable&&row.status==='正常').map(row=>({sourceUserId:row.id,name:row.name,account:row.login,phone:row.phone})),departments:state.organizations.filter(row=>row.tenantId===tenantId).map(row=>({...row,id:id(row.id),parentId:id(row.parentId),ownerId:state.memberships.find(member=>member.tenantId===tenantId&&member.userId===row.ownerId)?.id || null})),members:state.memberships.filter(row=>row.tenantId===tenantId).map(row=>{const user=state.users.find(item=>item.id===row.userId);return {...row,name:row.memberName ?? (user?.name || row.name || '未填写'),phone:row.memberPhone ?? (user?.phone || ''),account:user?.login || user?.email || user?.phone || row.userId,departmentId:id(row.organizationId || row.departmentId) || 'unassigned',role:row.role==='租户管理员'?'企业管理员':row.role,status:row.status==='正常'?'已加入':row.status==='停用'?'已停用':'待加入'};}),audit:state.audits.filter(row=>row.tenantId===tenantId).map(row=>({id:row.id,time:row.createdAt,actor:row.actorRole ? row.actor + '（' + row.actorRole + '）' : row.actor,description:row.action,departmentIds:row.departmentIds}))};
}

function availableOrganizationAccounts(state, members) {
  const userIds = new Set(members.map(member => member.userId));
  const accounts = new Set(members.map(member => member.account.toLowerCase()));
  const phones = new Set(members.map(member => normalizeMemberPhone(member.phone)).filter(Boolean));
  return state.users.filter(user => user.status === '正常' && user.login?.trim() &&
    !userIds.has(user.id) && !accounts.has(user.login.toLowerCase()) && !phones.has(normalizeMemberPhone(user.phone)));
}

export function organizationAccountChoices(state, members) {
  return availableOrganizationAccounts(state, members).map(({ id, name, login }) => ({ id, name, login }));
}

export function addExistingOrganizationMembers({ state, identity, link }, { userIds, departmentId, role = '普通成员' }) {
  if (!link.systemAdministrator || identity.spaceId === 'personal') throw Error('只有平台管理员可以批量添加已有账号');
  const organization = organizationProjection(state, identity.tenantId);
  if (!organization.rootId || !organization.members.some(member => member.role === '企业管理员' && member.status === '已加入')) {
    throw Error('必须保留根部门和有效企业管理员');
  }
  const department = organization.departments.find(row => row.id === departmentId && row.status !== '停用');
  if (!department) throw Error('部门不存在，请重新选择');
  if (!existingMemberRoles(department.id).includes(role)) throw Error('所选部门不支持该管理角色');
  if (!Array.isArray(userIds) || !userIds.length || new Set(userIds).size !== userIds.length) throw Error('请选择有效的平台账号');
  if (organization.members.length + userIds.length > 1000) throw Error('企业成员不能超过 1000 人');

  const available = new Map(availableOrganizationAccounts(state, organization.members).map(user => [user.id, user]));
  const accounts = new Set(), phones = new Set();
  const added = userIds.map(userId => {
    const user = available.get(userId);
    if (!user) throw Error('所选账号不可添加或已加入企业，请重新选择');
    const login = user.login.toLowerCase(), phone = normalizeMemberPhone(user.phone);
    if (accounts.has(login) || phone && phones.has(phone)) throw Error('所选账号中存在相同手机号或登录账号');
    accounts.add(login);
    if (phone) phones.add(phone);
    return { id:resourceId('membership'), userId, tenantId:identity.tenantId,
      organizationId:departmentId === 'root' ? organization.rootId : departmentId,
      scopeId:role === '部门管理员' ? departmentId : null, includeChildren:false,
      role:role === '企业管理员' ? '租户管理员' : role, status:'正常', source:'平台账号' };
  });
  return { ...state, memberships:[...state.memberships, ...added], identityGeneration:(state.identityGeneration || 0) + 1 };
}

export function organizationManagementScope({state,identity,link}) {
  const member = state.memberships.find(row=>row.id===link.backendMembershipId && row.tenantId===identity.tenantId && row.status==='正常');
  if (member?.role !== '部门管理员') return null;
  const departments = state.organizations.filter(row=>row.tenantId===identity.tenantId && row.status!=='停用');
  const scope = departments.find(row=>row.id===member.scopeId);
  if (!scope) return null;
  const ids = member.includeChildren ? descendantIds(departments,scope.id) : new Set([scope.id]);
  return new Set(departments.filter(row=>ids.has(row.id)).map(row=>row.parentId===null ? 'root' : row.id));
}
export function scopedOrganization(context) {
  const {state,identity,canManage}=context;
  if (identity.spaceId==='personal') return {departments:[],members:[],audit:[]};
  const full = organizationProjection(state,identity.tenantId);
  if (canManage) return full;
  const scope = organizationManagementScope(context);
  if (!scope) return { departments:full.departments, members:full.members.filter(row=>row.id===context.link.backendMembershipId), audit:[] };
  return { ...full, departments:full.departments.filter(row=>scope.has(row.id)),
    members:full.members.filter(row=>scope.has(row.departmentId)),
    audit:full.audit.filter(row=>row.departmentIds?.length && row.departmentIds.every(id=>scope.has(id))) };
}
export function tenantOrganizationChanges(context, data) {
  const {state,identity,canManage}=context;
  if (identity.spaceId==='personal') throw Error('个人空间不支持组织管理');
  if (canManage) return applyTenantOrganization(context,data);
  const scope = organizationManagementScope(context);
  if (!scope) throw Error('当前账号无组织管理权限');
  const visible = scopedOrganization(context);
  const members = new Map(visible.members.map(row=>[row.id,row]));
  if (JSON.stringify(data.departments)!==JSON.stringify(visible.departments)) throw Error('部门管理员不能变更组织架构');
  for (const row of data.members) {
    const old = members.get(row.id);
    if (old && JSON.stringify(row)===JSON.stringify(old)) continue;
    if ((old && old.role!=='普通成员') || row.role!=='普通成员' || !scope.has(row.departmentId)) {
      throw Error('只可管理授权部门内的普通成员');
    }
  }
  const present = new Set(data.members.map(row=>row.id));
  if (visible.members.some(row=>!present.has(row.id) && row.role!=='普通成员')) throw Error('不能移除组织管理员');
  const full = organizationProjection(state,identity.tenantId);
  const outside = full.members.filter(row=>!members.has(row.id));
  return applyTenantOrganization(context,{ ...full,members:[...outside,...data.members] });
}
function applyTenantOrganization({state,identity,link}, data) {
  if(identity.spaceId==='personal')throw Error('只有企业管理员可以维护组织成员');
  const next=structuredClone(state),root=state.organizations.find(row=>row.tenantId===identity.tenantId&&!row.parentId);
  if(!root || !data.departments.some(row=>row.id==='root') || !data.members.some(row=>row.role==='企业管理员'&&row.status==='已加入'))throw Error('必须保留根部门和有效企业管理员');

  const before=organizationProjection(state,identity.tenantId);
  if(!link.systemAdministrator && !data.members.some(row=>row.id===link.backendMembershipId&&row.status==='已加入'))throw Error('不能移除或停用当前登录成员');
  if(new Set(data.departments.map(row=>row.id)).size!==data.departments.length||new Set(data.members.map(row=>row.id)).size!==data.members.length)throw Error('组织或成员 ID 重复');
  for(const row of data.departments){if(row.id==='root'){if(row.name!==before.departments.find(item=>item.id==='root').name||row.parentId!==null)throw Error('根部门不可修改');}else if(!row.name?.trim()||row.name.length>30||!data.departments.some(item=>item.id===row.parentId)||descendantIds(data.departments,row.id).has(row.parentId))throw Error('部门名称或层级无效');}
  if(data.members.some(row=>row.status!=='待加入' && before.members.some(member=>member.id===row.id && member.status==='待加入')))
    throw Error('待加入成员须本人通过邀请链接确认');
  for(const row of data.members){const previous=before.members.find(item=>item.id===row.id);if(previous&&JSON.stringify(previous)===JSON.stringify(row))continue;if(!roles.includes(row.role)&&row.role!==previous?.role||!statuses.includes(row.status)||!row.name?.trim()||!row.account||!data.departments.some(item=>item.id===row.departmentId)&&row.departmentId!=='unassigned'||row.role==='部门管理员'&&!data.departments.some(item=>item.id===row.scopeId))throw Error('成员资料、角色或归属无效');if(previous&&row.account!==previous.account)throw Error('登录账号不能修改');if((!previous||row.phone!==previous.phone)&&memberPhoneError(row.phone))throw Error(memberPhoneError(row.phone));}
  for(const row of data.members){const previous=before.members.find(item=>item.id===row.id);if(previous&&row.phone===previous.phone&&row.account===previous.account)continue;if(data.members.some(item=>item.id!==row.id&&(row.phone&&normalizeMemberPhone(item.phone)===normalizeMemberPhone(row.phone)||item.account?.toLowerCase()===row.account.toLowerCase())))throw Error('企业中已存在相同手机号或账号');}
  for(const row of data.departments)if(row.ownerId&&!data.members.some(member=>member.id===row.ownerId&&member.status==='已加入'))throw Error('负责人必须是已加入成员');
  const departmentId=id=>id==='root'?root.id:id;
  for(const department of data.departments){if(state.organizations.some(row=>row.id===departmentId(department.id)&&row.tenantId!==identity.tenantId))throw Error('部门归属冲突');}
  for(const member of data.members){if(state.memberships.some(row=>row.id===member.id&&row.tenantId!==identity.tenantId))throw Error('成员归属冲突');}
  next.organizations=next.organizations.filter(row=>row.tenantId!==identity.tenantId).concat(data.departments.map(row=>({...row,id:departmentId(row.id),parentId:departmentId(row.parentId),tenantId:identity.tenantId,ownerId:data.members.find(member=>member.id===row.ownerId)?.userId || null,status:'正常'})));
  const members=data.members.map(row=>{
    const old=state.memberships.find(item=>item.id===row.id);
    const previous=before.members.find(item=>item.id===row.id);
    if(old&&JSON.stringify(previous)===JSON.stringify(row))return structuredClone(old);
    const username=String(row.account).trim().toLowerCase();
    const invited=next.users.find(account=>account.login?.toLowerCase()===username);
    let userId=old?.userId || before.platformAccounts.find(account=>account.account?.toLowerCase()===username)?.sourceUserId;
    if(!userId && invited?.status==='正常' && row.status==='待加入' && row.phone && normalizeMemberPhone(invited.phone)===normalizeMemberPhone(row.phone))userId=invited.id;
    if(!userId){
      if(invited)throw Error('该账号已存在，无法创建同名成员身份');
      userId=resourceId('user');
      next.users.push({id:userId,name:row.name,phone:row.phone,login:username,status:'正常'});
    }
    return {...old,id:row.id,userId,tenantId:identity.tenantId,organizationId:departmentId(row.departmentId),
      scopeId:departmentId(row.scopeId),role:row.role==='企业管理员'?'租户管理员':row.role,
      status:row.status==='已加入'?'正常':row.status==='已停用'?'停用':'待加入',
      includeChildren:row.includeChildren,source:old?.source || row.source,
      memberName:row.name===previous?.name ? old?.memberName : row.name,
      memberPhone:row.phone===previous?.phone ? old?.memberPhone : row.phone};
  });
  next.organizations=next.organizations.map(row=>{if(row.tenantId!==identity.tenantId)return row;const source=data.departments.find(department=>departmentId(department.id)===row.id);return {...row,ownerId:members.find(member=>member.id===source.ownerId)?.userId || null};});
  next.memberships=next.memberships.filter(row=>row.tenantId!==identity.tenantId).concat(members);
  assertProjectAdministratorsPreserved(state, next, identity.tenantId);
  assertProjectDepartmentsPreserved(state, next, identity.tenantId);
  next.identityGeneration=(next.identityGeneration || 0)+1;
  return next;
}
