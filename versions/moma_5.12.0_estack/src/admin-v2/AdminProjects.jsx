import { useEffect } from 'react';
import { Banner, Button, Input } from './xa24/HaloUI.jsx';
import { IconSearch } from './xa24/HaloIcons.jsx';
import { FilterToolbar, normalizePageSize, PAGE_SIZES } from '../components/FilterControls';
import { customerProject } from '../personal-project.mjs';
import { isManagedCustomerAccount } from './account-data-source';
import { adminProjectHref, adminProjectListHref } from './access-control.mjs';
import AdminPageHeading from './AdminPageHeading';
import { useChannelText } from './channel-language';
import CustomerProjectDetails, { AdminProjectTable } from './CustomerProjectDetails';

function organizationProjects(state, tenantId) {
  return state.projects.flatMap(row=>{
    if (row.tenantId!==tenantId) return [];
    try { return customerProject(state,row) || []; }
    catch { return []; }
  });
}

export function OrganizationProjects({ state, tenant, params, navigate }) {
  const t = useChannelText();
  const query = params.get('projectQuery') || '';
  const search = query.trim().toLowerCase();
  const listed = organizationProjects(state, tenant.id)
    .filter(row=>[row.name,row.id].some(value=>String(value || '').toLowerCase().includes(search)))
    .sort((a,b)=>String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  const size = normalizePageSize(params.get('projectSize'));
  const page = Math.max(1,Math.min(Math.floor(Number(params.get('projectPage'))) || 1,Math.ceil(listed.length/size) || 1));
  const openProject = (project, tab) => {
    const target = new URLSearchParams({tenant:tenant.id, project:project.id});
    if (tab) target.set('tab', tab);
    for (const key of ['projectQuery','projectPage','projectSize']) {
      if (params.has(key)) target.set(key, params.get(key));
    }
    location.hash = adminProjectHref(target);
  };
  return <>
    <FilterToolbar>
      <Input className="admin-list-search" aria-label={t('搜索项目')} placeholder={t('搜索项目名称或 ID')} showClear
        prefix={<IconSearch aria-hidden="true"/>} value={query} onChange={projectQuery=>navigate({projectQuery,projectPage:''},true)}/>
    </FilterToolbar>
    <AdminProjectTable state={state} tenants={[tenant]} projects={listed.slice((page-1)*size,page*size)}
      empty={search ? '没有匹配的项目' : '暂无项目'}
      onProject={openProject}
      pagination={{currentPage:page,pageSize:size,total:listed.length,pageSizeOpts:PAGE_SIZES,showTotal:true,showSizeChanger:true,
        onPageChange:projectPage=>navigate({projectPage},true),onPageSizeChange:projectSize=>navigate({projectSize,projectPage:''},true)}}/>
  </>;
}

export default function AdminProjects({ state, params, internal }) {
  const t = useChannelText();
  const tenantId = params.get('tenant') || (internal ? state.spacePolicy.internalTenantId : '');
  const projectId = params.get('project');
  const tab = params.get('tab');
  useEffect(()=>{window.scrollTo({top:0,behavior:'instant'});},[projectId,tab]);
  if (!projectId) return null;
  const tenant = state.tenants.find(row=>row.id===tenantId && isManagedCustomerAccount(row));
  const project = tenant && organizationProjects(state,tenant.id).find(row=>row.id===projectId);
  const back = () => { location.hash=adminProjectListHref(params,tenant); };
  const changeTab = nextTab => {
    const next = new URLSearchParams(params);
    if (nextTab==='overview') next.delete('tab');
    else next.set('tab',nextTab);
    location.hash=adminProjectHref(next);
  };
  return project ? <CustomerProjectDetails key={tenant.id+'/'+project.id} state={state} tenant={tenant} project={project}
    tab={tab} onTabChange={changeTab}/> : <div className="admin-page-stack">
      <AdminPageHeading title={t('项目详情')}><Button onClick={back}>{t('返回项目列表')}</Button></AdminPageHeading>
      <Banner type="warning" closeIcon={null} description={t('项目不存在或不属于当前组织。')}/>
    </div>;
}
