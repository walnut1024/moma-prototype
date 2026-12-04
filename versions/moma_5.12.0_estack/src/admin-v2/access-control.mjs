import { projectRole } from '../project-access.mjs';

export function adminProjectHref(filters = {}) {
  const params = new URLSearchParams(filters);
  return '#/admin-2/projects' + (params.size ? '?' + params : '');
}

export function adminProjectListHref(filters, tenant) {
  if (!tenant) return '#/admin-2/tenants';
  if (tenant.type === '个人') return tenantHref(tenant);
  const params = new URLSearchParams(filters);
  const patch = {tab:'projects'};
  for (const [current, previous] of [['projectQuery','q'],['projectPage','page'],['projectSize','size']]) {
    const value = params.get(current) ?? params.get(previous);
    if (value) patch[current] = value;
  }
  return tenantHref(tenant, patch);
}

function organizationParams(filters) {
  const params = new URLSearchParams(filters);
  for (const key of ['enterprise', 'personal', 'user', 'tab', 'project', 'create', 'organizationView', 'view']) params.delete(key);
  return params;
}

export function adminProjectRouteRedirect(path, filters, enterpriseProjects, findTenant) {
  const params = new URLSearchParams(filters);
  if (!enterpriseProjects && /^#\/admin-2\/tenants\/?$/.test(path) && !params.has('personal') && params.get('tab') === 'projects') {
    for (const key of ['tab', 'projectQuery', 'projectPage', 'projectSize']) params.delete(key);
    return '#/admin-2/tenants' + (params.size ? '?' + params : '');
  }

  const projectRoute = enterpriseProjects ? /^#\/admin-2\/projects\/?$/ : /^#\/admin-2\/projects(?:\/|$)/;
  if (!projectRoute.test(path) || enterpriseProjects && params.get('project')) return null;

  const tenant = findTenant();
  if (!enterpriseProjects && tenant?.type !== '个人') {
    return tenant ? tenantHref(tenant) : '#/admin-2/tenants';
  }
  return params.get('project') ? null : adminProjectListHref(params, tenant);
}

export function tenantListHref(filters) {
  const params = organizationParams(filters);
  for (const key of ['projectQuery', 'projectPage', 'projectSize']) params.delete(key);
  params.set('view', 'list');
  return '#/admin-2/tenants?' + params;
}

export function defaultTenantHref(tenants, params, preferredId) {
  if (['view', 'enterprise', 'personal', 'create', 'q', 'type', 'status', 'source', 'page', 'size'].some(key => params.has(key))) return null;
  const tenant = tenants.find(item => item.id === preferredId) || tenants.find(item => item.type !== '个人') || tenants[0];
  return tenant ? tenantHref(tenant, {}, params) : null;
}

export function tenantHref(tenant, patch = {}, filters) {
  const params = organizationParams(filters);
  params.set(tenant.type === '个人' ? 'personal' : 'enterprise', tenant.type === '个人' ? tenant.ownerId : tenant.id);
  for (const [key, value] of Object.entries(patch)) params.set(key, value);
  return '#/admin-2/tenants?' + params;
}

export function userAffiliations(state, userId) {
  const memberships = state.memberships.filter(member => member.userId === userId);
  return state.tenants.flatMap(tenant => {
    const member = memberships.find(row => row.tenantId === tenant.id);
    const personal = tenant.type === '个人' && tenant.ownerId === userId;
    if (!member && !personal) return [];
    const admin = ['企业管理员', '租户管理员'].includes(member?.role);
    return [{ tenant, member, role:personal ? '本人' : member.role, status:personal ? tenant.status : member.status,
      projects:state.projects.filter(project => project.tenantId === tenant.id && project.status !== '已删除').flatMap(project => {
        const role = personal || admin ? '项目管理员' : projectRole(project, member);
        return role ? [{ project, role }] : [];
      }) }];
  });
}
