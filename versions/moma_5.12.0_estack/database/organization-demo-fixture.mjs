const tenantId = 'zqzh';
const previewId = 'preview-unit-';
const departmentRows = [
  ['technology', '信息科技部', null, 'lu.qingyue'],
  ['model-platform', '模型平台组', 'technology', 'tang.yining'],
  ['data-governance', '数据治理组', 'technology', null],
  ['risk', '风险管理部', null, 'fang.yuan'],
  ['service', '客户服务中心', null, null],
];
const staff = [
  ['lin.zhiyao', '林知遥', null, '租户管理员'],
  ['zhou.wenxi', '周闻溪', null, '租户管理员'],
  ['shen.minghe', '沈明禾', null, '租户管理员'],
  ['lu.qingyue', '陆清越', 'technology', '部门管理员'],
  ['tang.yining', '唐亦宁', 'model-platform', '部门管理员'],
  ['fang.yuan', '方予安', 'risk', '部门管理员'],
  ['cheng.qiao', '程乔', 'model-platform', '普通成员'],
  ['gao.yue', '高悦', 'data-governance', '普通成员'],
  ['xu.zhiheng', '许知衡', 'risk', '普通成员'],
  ['song.yun', '宋昀', 'service', '普通成员'],
];
const userId = login => previewId + 'user-' + login;
const departmentId = code => previewId + 'department-' + code;

export function organizationDemoRoot(state, tenant) {
  if (tenant.id !== tenantId || tenant.type !== '企业' || tenant.demo !== true || tenant.source !== '内置演示') return null;
  return state.organizations.find(row => row.tenantId === tenantId && !row.parentId) || null;
}

export function organizationDemoRecords(tenant, root) {
  const record = { createdAt:tenant.createdAt, updatedAt:tenant.createdAt, status:'正常', demo:true };
  const organizations = departmentRows.map(([code, name, parent, owner]) => ({ ...record, id:departmentId(code),
    tenantId, name, parentId:parent ? departmentId(parent) : root.id, ownerId:owner ? userId(owner) : null }));
  const users = staff.map(([login, name], index) => ({ ...record, id:userId(login), name, login,
    email:login + '@organization-demo.example', phone:'+120255501' + String(index + 1).padStart(2, '0'),
    initialized:true, registeredAt:tenant.createdAt, source:'内置演示' }));
  const memberships = staff.map(([login, name, department, role]) => {
    const organizationId = department ? departmentId(department) : root.id;
    return { ...record, id:previewId + 'member-' + login, tenantId, userId:userId(login), name, organizationId,
      role, scopeId:role === '部门管理员' ? organizationId : null, includeChildren:false, projectIds:[] };
  });
  return { organizations, users, memberships };
}
