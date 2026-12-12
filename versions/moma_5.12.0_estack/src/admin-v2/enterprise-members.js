import { departmentPath } from '../organization-data.mjs';

export function enterpriseProjectDepartment(state, project) {
  if (!project.organizationId) return '未登记部门归属';
  const organizations = state.organizations.filter(org => org.tenantId === project.tenantId);
  const seen = new Set();
  let id = project.organizationId;
  while (id != null) {
    const organization = organizations.find(org => org.id === id);
    if (!organization?.name || seen.has(id)) return '部门归属异常';
    seen.add(id);
    id = organization.parentId;
  }
  return departmentPath(organizations, project.organizationId);
}
