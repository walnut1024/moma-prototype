import { isManagedCustomerAccount } from './account-data-source.js';
import { assertProjectAdministratorsPreserved } from '../project-access.mjs';
import { isResourceId } from '../resource-id.mjs';
import { tenantQuotaEnabled } from '../tenant-service-policy.mjs';
import { allowsSpace } from '../operating-space.mjs';

export const enterpriseTenants = state => state.tenants.filter(item => !item.archivedAt && ['企业', '政府'].includes(item.type));
export const managedEnterpriseTenants = state => enterpriseTenants(state).filter(isManagedCustomerAccount);
export const isEnterpriseAdmin = (member, tenant) => member.tenantId === tenant.id && ['租户管理员', '企业管理员'].includes(member.role);
export const enterpriseAdmins = (state, tenant) => state.memberships.filter(member => isEnterpriseAdmin(member, tenant));
export const effectiveEnterpriseAdmins = (state, tenant) => enterpriseAdmins(state, tenant).filter(member => member.status === '正常' && state.users.some(user => user.id === member.userId && user.status === '正常'));
export function enterpriseAdminCandidates(state, tenant) {
  const excluded = new Set(state.memberships.filter(member => member.tenantId === tenant.id &&
    (member.status !== '正常' || isEnterpriseAdmin(member, tenant))).map(member => member.userId));
  return state.users.filter(user => user.status === '正常' && !excluded.has(user.id));
}
export const privateEnterprise = state => managedEnterpriseTenants(state).toSorted((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')) || a.id.localeCompare(b.id))[0];
export const enterpriseGrant = (state, tenantId) => state.grants.find(item => item.subjectType === 'tenant' && item.subjectId === tenantId);
export function enterpriseTokenUsage(model, usage) {
  if (!['text', 'multimodal', 'embedding', 'rerank'].includes(model?.type)) return 0;
  const input = Number(usage.input ?? 0), output = Number(usage.output ?? 0), total = input + output;
  if (![input, output, total].every(value => Number.isSafeInteger(value) && value >= 0)) throw new Error('Token 用量必须为非负安全整数');
  return total;
}

const required = (value, label, max = 80) => {
  const text = String(value || '').trim();
  if (!text) throw new Error(`请填写${label}`);
  if (text.length > max) throw new Error(`${label}不能超过 ${max} 个字符`);
  return text;
};

function adminPhone(value) {
  const phone = required(value, '管理员手机号码', 24).replace(/[\s()-]/g, '');
  if (!/^1[3-9]\d{9}$/.test(phone) && !/^\+[1-9]\d{6,14}$/.test(phone)) throw new Error('请输入有效的管理员手机号码；境外号码需包含 + 国际区号');
  return phone;
}

export const enterpriseMetadataFields = [
  { key: 'companyName', label: '公司/机构名称', required: true, max: 120, placeholder: '企业或机构主体全称' },
  { key: 'taxId', label: '税号/统一社会信用代码', required: true, max: 32, placeholder: '填写主体税务标识' },
  { key: 'countryRegion', label: '国家/地区', required: true, max: 60, placeholder: '如：中国' },
  { key: 'province', label: '省份/州', required: true, max: 60, placeholder: '如：江苏省' },
  { key: 'city', label: '城市', max: 60, placeholder: '如：南京市' },
  { key: 'address', label: '详细地址', max: 200, placeholder: '区县、街道及门牌等' },
  { key: 'industry', label: '所属行业', max: 60, placeholder: '如：软件与信息技术服务' },
  { key: 'contactName', label: '业务联系人', required: true, max: 40, placeholder: '企业开户及业务联系人员' },
  { key: 'contactPhone', label: '联系电话', required: true, max: 40, type: 'tel', placeholder: '手机或座机，支持国际区号' },
  { key: 'contactEmail', label: '联系邮箱', max: 120, type: 'email', placeholder: '企业业务联系邮箱' },
  { key: 'website', label: '企业网站', max: 200, type: 'url', placeholder: 'https://example.com' },
];

// Mask only rendered text; transactions and editor inputs retain original values.
export function enterpriseDisplayValue(field, value) {
  const text = String(value ?? '').trim();
  if (!text) return '';
  if (['contactName', 'adminName'].includes(field)) {
    const letters = Array.from(text);
    return letters.length === 1 ? '*' : letters[0] + '*'.repeat(letters.length - 1);
  }
  if (field === 'taxId') return text.length > 7 ? text.slice(0, 3) + '*'.repeat(text.length - 7) + text.slice(-4) : '*'.repeat(text.length);
  if (['phone', 'contactPhone'].includes(field)) {
    const phone = text.replace(/[\s().-]/g, '');
    return phone.length > 7 ? phone.slice(0, -8) + '****' + phone.slice(-4) : '*'.repeat(phone.length);
  }
  if (['email', 'contactEmail'].includes(field)) {
    const at = text.indexOf('@');
    return at > 0 ? text[0] + '***' + text.slice(at) : '*'.repeat(text.length);
  }
  return text;
}

function metadata(data) {
  const values = Object.fromEntries(enterpriseMetadataFields.map(field => {
    const value = String(data[field.key] || '').trim();
    if (field.required && !value) throw new Error(`请填写${field.label}`);
    if (value.length > field.max) throw new Error(`${field.label}不能超过 ${field.max} 个字符`);
    return [field.key, value];
  }));
  values.taxId = values.taxId.toUpperCase();
  if (values.taxId && !/^[A-Z0-9]+$/.test(values.taxId)) throw new Error('税号/统一社会信用代码仅支持字母和数字');
  if (values.contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.contactEmail)) throw new Error('请输入有效的企业联系邮箱');
  if (!/^[+\d\s().-]{3,40}$/.test(values.contactPhone) || !/\d{3}/.test(values.contactPhone.replace(/\D/g, ''))) throw new Error('请输入有效的联系电话');
  if (values.website) {
    try { const url = new URL(values.website); if (!['http:', 'https:'].includes(url.protocol) || !url.hostname) throw new Error(); }
    catch { throw new Error('企业网站需填写完整的 http 或 https 地址'); }
  }
  return values;
}

// A browser-only interaction fixture, not an authentication or delivery service.
export function validateDemoAdminCode(challenge, { code, scope, actor, now = Date.now() }) {
  if (!challenge) throw new Error('请先获取管理员校验码');
  if (challenge.scope !== scope || challenge.actor !== actor) throw new Error('操作对象或角色已变化，请重新获取校验码');
  if (now < challenge.issuedAt || now >= challenge.issuedAt + 300000) throw new Error('校验码已过期，请重新获取');
  if (!/^\d{6}$/.test(code) || code !== challenge.code) throw new Error('校验码错误，请核对后重试');
  return true;
}

function administratorAccounts(accounts) {
  if (!Array.isArray(accounts) || accounts.length > 1000 || accounts.some(account => typeof account?.userId !== 'string')
    || new Set(accounts.map(account => account.userId)).size !== accounts.length) throw new Error('请选择可添加的已有登录账号');
  if (accounts.some(account => !isResourceId(account.memberId, 'member'))
    || new Set(accounts.map(account => account.memberId)).size !== accounts.length) throw new Error('管理员关系编号无效');
  return accounts;
}

const managedUnit = tenant => Boolean(tenant && !tenant.archivedAt
  && ['企业', '政府', '个人'].includes(tenant.type) && isManagedCustomerAccount(tenant));

export function unitArchiveIssue(state, tenant) {
  if (!managedUnit(tenant)) return '组织不存在或不可删除';
  if (tenant.id === state.spacePolicy?.internalTenantId) return '当前站点的默认组织不可删除';
  if (!allowsSpace(state.spacePolicy, tenant)) return '目标组织不在当前使用范围内';
  const grant = enterpriseGrant(state, tenant.id);
  const modelIds = Array.isArray(tenant.modelRules) ? tenant.modelRules : grant?.status === '生效中' ? grant.modelIds : [];
  if (modelIds?.length) return `请先移除该组织的 ${modelIds.length} 项模型授权`;
  if (tenantQuotaEnabled(grant)) return '请先关闭该组织的预付费配额';
  if (state.orders?.some(row => row.tenantId === tenant.id && ['待生效', '生效中', '待开通', '已开通'].includes(row.status))) return '请先处理该组织的生效订单';
  if (state.bills?.some(row => row.tenantId === tenant.id && (row.paid ?? 0) < (row.amount ?? 0) - (row.discount ?? 0))) return '请先结清该组织的账单';
  return '';
}

// All enterprise commands resolve to one audited transaction in the shared demo store.
export function enterpriseTransaction(state, command) {
  const { operation, ids = {}, tenantId, data = {}, deploymentMode, loginProof } = command;
  const tenant = state.tenants.find(item => item.id === tenantId);
  const creating = ['create', 'create-unit'].includes(operation);
  const unitLifecycle = ['edit-unit', 'delete-unit'].includes(operation);
  const changes = [];
  if (!creating && !unitLifecycle && !enterpriseTenants(state).some(item => item.id === tenantId)) throw new Error('企业不存在，请返回列表');
  if (operation === 'edit-unit' && (!managedUnit(tenant) || !allowsSpace(state.spacePolicy, tenant))) throw new Error('组织不存在或不可编辑');
  const requireId = key => required(ids[key], '事务编号');
  if (operation === 'create-unit') {
    if (state.spacePolicy?.operatingMode === 'internal') throw new Error('企业内用站点仅管理本企业');
    if (!isResourceId(ids.tenant, 'tenant') || !isResourceId(ids.organization, 'organization')) throw new Error('组织或根部门编号无效');
    if (typeof data?.name !== 'string') throw new Error('请填写组织名称');
    const name = required(data.name, '组织名称', 120);
    const accounts = administratorAccounts(data.accounts === undefined ? [] : data.accounts);
    const users = new Map(state.users.filter(user => user.status === '正常').map(user => [user.id, user]));
    if (accounts.some(({ userId }) => !users.has(userId))) throw new Error('请选择可添加的已有登录账号');
    const ownerId = accounts[0]?.userId;
    changes.push({ type: 'add', collection: 'tenants', record: { id: ids.tenant, name, type: '企业',
      notes: '', status: '正常', source: '后台创建', modelRules: [], ...(ownerId && { ownerId }) } });
    changes.push({ type: 'add', collection: 'organizations', record: { id: ids.organization, tenantId: ids.tenant,
      parentId: null, name, status: '正常' } });
    for (const { userId, memberId } of accounts) changes.push({ type: 'add', collection: 'memberships', record: {
      id: memberId, userId, tenantId: ids.tenant, organizationId: ids.organization, name: users.get(userId).name,
      role: '租户管理员', status: '正常', projectIds: [],
    } });
  } else if (operation === 'create') {
    if (!['new', 'existing'].includes(data.accountMode)) throw new Error('请选择账号开通方式');
    let account;
    if (data.accountMode === 'existing') {
      account = state.users.find(user => user.id === data.userId);
      if (!account || account.status !== '正常') throw new Error('请选择有效的已有登录账号');
      const phone = adminPhone(data.phone);
      if (phone !== account.phone) {
        changes.push({ type: 'update', collection: 'users', id: account.id, changes: { phone } });
        account = { ...account, phone };
      }
    } else {
      const name = required(data.adminName, '管理员姓名', 40);
      const login = required(data.login, '登录账号', 64);
      if (!/^[a-zA-Z0-9][a-zA-Z0-9_.@-]{2,63}$/.test(login)) throw new Error('登录账号为 3–64 位字母、数字或 . _ @ -');
      if (state.users.some(user => user.login.toLowerCase() === login.toLowerCase())) throw new Error('登录账号已存在，请选择已有登录账号');
      const email = String(data.email || '').trim();
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('请输入有效的联系邮箱');
      account = { id: requireId('user'), name, login, email, phone: adminPhone(data.phone), status: '正常', initialized: Boolean(loginProof) };
      changes.push({ type: 'add', collection: 'users', record: account });
    }
    const name = required(data.companyName, '公司/机构名称', 120);
    if (!['企业', '政府'].includes(data.type)) throw new Error('请选择有效的组织类型');
    if (String(data.notes || '').length > 500) throw new Error('备注不能超过 500 个字符');
    if (deploymentMode !== undefined && !['私有云','私有化'].includes(deploymentMode)) throw Error('请选择有效的部署方式');
    const targetId = requireId('tenant');
    changes.push({ type: 'add', collection: 'tenants', record: { id: targetId, name, ...metadata(data), type: data.type, notes: data.notes?.trim() || '', ownerId: account.id, status: '正常', source: '后台创建', ...(deploymentMode && {deploymentMode}) } });
    changes.push({ type: 'add', collection: 'organizations', record: { id: requireId('organization'), tenantId: targetId, parentId: null, name, status: '正常' } });
    changes.push({ type: 'add', collection: 'memberships', record: {
      id: requireId('member'), userId: account.id, tenantId: targetId, name: account.name, role: '租户管理员', status: '正常', projectIds: [],
    } });
  } else {
    if (!tenant) throw new Error('企业不存在，请返回列表');
    if (operation === 'edit' || operation === 'edit-unit') {
      if (operation === 'edit-unit' && (typeof data?.name !== 'string' || data.notes !== undefined && typeof data.notes !== 'string')) {
        throw new Error('组织名称或备注格式无效');
      }
      const name = required(data.name, '组织名称', 120);
      if (String(data.notes || '').length > 500) throw new Error('备注不能超过 500 个字符');
      changes.push({ type: 'update', collection: 'tenants', id: tenantId, changes: { name, notes: String(data.notes || '').trim() } });
      const root = name !== tenant.name && state.organizations.find(org => org.tenantId === tenantId && org.parentId === null);
      if (root) changes.push({ type: 'update', collection: 'organizations', id: root.id, changes: { name } });
    } else if (operation === 'delete-unit') {
      const issue = unitArchiveIssue(state, tenant);
      if (issue) throw new Error(issue);
      changes.push({ type: 'update', collection: 'tenants', id: tenantId, changes: {
        status: '停用', archivedAt: new Date().toISOString(),
      } });
    } else if (operation === 'add-admin' || operation === 'add-admins') {
      if (tenant.status === '停用') throw new Error('请先解冻企业账号，再添加管理员');
      const batch = operation === 'add-admins';
      const accounts = batch ? administratorAccounts(data.accounts)
        : data.accountMode === 'existing' && typeof data.userId === 'string' ? [{ userId: data.userId, memberId: ids.member }] : [];
      if (!accounts.length) throw new Error('请选择可添加的已有登录账号');
      const candidates = new Map(enterpriseAdminCandidates(state, tenant).map(account => [account.id, account]));
      const currentMembers = new Map(state.memberships.filter(member => member.tenantId === tenantId).map(member => [member.userId, member]));
      const root = batch && state.organizations.find(row => row.tenantId === tenantId && row.parentId === null);
      for (const { userId, memberId } of accounts) {
        const account = candidates.get(userId);
        if (!account) throw new Error('请选择可添加的已有登录账号');
        const existing = currentMembers.get(userId);
        changes.push(existing
          ? { type: 'update', collection: 'memberships', id: existing.id, changes: { role: '租户管理员' } }
          : { type: 'add', collection: 'memberships', record: {
            id: required(memberId, '事务编号'), userId, tenantId, name: account.name, role: '租户管理员', status: '正常', projectIds: [],
            ...(root && { organizationId: root.id }),
          } });
      }
      if (batch && !tenant.ownerId) changes.push({ type: 'update', collection: 'tenants', id: tenantId,
        changes: { ownerId: accounts[0].userId } });
    } else if (operation === 'remove-admin') {
      const member = enterpriseAdmins(state, tenant).find(item => item.id === command.memberId);
      if (!member) throw new Error('管理员关系不存在');
      const effective = effectiveEnterpriseAdmins(state, tenant);
      const remaining = effective.filter(item => item.id !== member.id);
      if (effective.length && !remaining.length) throw new Error('至少保留一位有效企业管理员，请先添加其他管理员');
      const role = '普通成员';
      const memberships = state.memberships.map(row => row.id === member.id ? { ...row, role } : row);
      assertProjectAdministratorsPreserved(state, { ...state, memberships }, tenantId);
      changes.push({ type: 'update', collection: 'memberships', id: member.id, changes: { role } });
      if (tenant.ownerId === member.userId) changes.push({ type: 'update', collection: 'tenants', id: tenantId,
        changes: { ownerId: remaining[0]?.userId ?? null } });
    } else if (operation === 'toggle-tenant') {
      changes.push({ type: 'update', collection: 'tenants', id: tenantId, changes: { status: tenant.status === '停用' ? '正常' : '停用' } });
    } else if (operation === 'toggle-admin') {
      if (tenant.status === '停用') throw new Error('请先解冻企业账号');
      const member = enterpriseAdmins(state, tenant).find(item => item.id === command.memberId);
      if (!member) throw new Error('管理员关系不存在');
      if (member.status === '停用' && !state.users.some(user => user.id === member.userId && user.status === '正常')) throw new Error('登录账号已停用或不存在，不能启用管理员');
      if (effectiveEnterpriseAdmins(state, tenant).some(item => item.id === member.id) && effectiveEnterpriseAdmins(state, tenant).length <= 1) throw new Error('至少保留一位有效企业管理员，请先添加其他管理员');
      const status = member.status === '停用' ? '正常' : '停用';
      if (status === '停用') {
        const memberships = state.memberships.map(row => row.id === member.id ? { ...row, status } : row);
        assertProjectAdministratorsPreserved(state, { ...state, memberships }, tenantId);
      }
      changes.push({ type: 'update', collection: 'memberships', id: member.id, changes: { status } });
    } else if (operation === 'configure-grant') {
      if (tenant.status === '停用') throw new Error('请先解冻企业账号，再配置授权额度');
      const reason = required(data.reason, '调整原因', 500), limit = Number(data.limit);
      if (String(data.limit).trim() === '' || !Number.isSafeInteger(limit) || limit < 0) throw new Error('总额度必须为非负整数 Token');
      if (!Array.isArray(data.modelIds) || data.modelIds.some(id => !state.models.some(model => model.id === id))) throw new Error('请选择有效模型');
      const grant = enterpriseGrant(state, tenantId), used = grant?.used || 0;
      if (limit < used) throw new Error('总额度不能低于已用额度');
      const modelIds = [...new Set(data.modelIds)];
      if (grant && grant.limit === limit && JSON.stringify([...grant.modelIds].sort()) === JSON.stringify([...modelIds].sort())) throw new Error('授权及额度没有变化');
      const value = { subjectType: 'tenant', subjectId: tenantId, modelIds, limit, used, period: 'total', status: '生效中' };
      changes.push(grant ? { type: 'update', collection: 'grants', id: grant.id, changes: value } : { type: 'add', collection: 'grants', record: { id: requireId('grant'), ...value } });
      changes.push({ type: 'add', collection: 'ledger', record: { id: requireId('ledger'), accountId: tenantId, sourceId: requireId('ledger'), type: '企业授权额度调整', delta: limit - (grant?.limit || 0), balance: limit - used, reason, status: '已完成' } });
    } else throw new Error('未知企业操作');
  }
  return { type: 'batch', objectId: tenantId || ids.tenant, label: ({ create: '创建企业并开通管理员', 'create-unit': '新建组织',
    'add-admin': '添加企业管理员', 'add-admins': '批量添加企业管理员', 'remove-admin': '移除组织管理员',
    edit: '编辑企业信息', 'edit-unit': '编辑组织信息', 'delete-unit': '归档组织',
    'toggle-tenant': tenant?.status === '停用' ? '解冻企业账号' : '冻结企业账号', 'toggle-admin': '变更管理员状态', 'configure-grant': '配置企业授权与额度' })[operation], changes };
}
