import { useEffect, useId, useState } from 'react';
import { Banner, Button, Input, Spin, Toast, Typography } from './xa24/HaloUI.jsx';
import { IconPlus, IconSearch } from './xa24/HaloIcons.jsx';
import { FilterToolbar, normalizePageSize, PAGE_SIZES } from '../components/FilterControls';
import { ProjectFields } from '../components/ProjectConfiguration';
import { activeProjectMembers } from '../project-access.mjs';
import { internalSpace } from '../operating-space.mjs';
import { customerProject } from '../personal-project.mjs';
import { activeCustomer } from '../service-access.mjs';
import { useTenantData } from '../useTenantData';
import { isManagedCustomerAccount } from './account-data-source';
import { adminProjectHref, adminProjectListHref } from './access-control.mjs';
import AdminPageHeading from './AdminPageHeading';
import { useChannelText } from './channel-language';
import CustomerProjectDetails, { AdminProjectTable } from './CustomerProjectDetails';
import { EnterpriseDialog } from './EnterpriseUI';
import { Choice } from './ServiceUI';

function CreateProject({ organization, state, close, onCreated }) {
  const t = useChannelText();
  const formId = useId();
  const tenantId = organization.id;
  const [fields, setFields] = useState({name:'',description:''});
  const [admin, setAdmin] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const tenant = useTenantData({enabled:Boolean(tenantId),adminTenantId:tenantId});
  const ready = tenant.identity?.tenantId===tenantId && tenant.canCreateProject;
  const active = new Set(activeProjectMembers(state,tenantId).map(member=>member.id));
  const members = ready ? tenant.organization.members.filter(row=>row.status==='已加入' && active.has(row.id)) : [];
  const dismiss = () => { if (!busy) close(); };
  const selected = members.some(row=>row.id===admin?.id);
  async function submit(event) {
    event.preventDefault();
    if (!selected || busy) return;
    setBusy(true);
    setError('');
    try {
      await tenant.createProject({...fields,administratorId:admin.id},admin.options);
    } catch (issue) {
      setError(issue.message);
      setBusy(false);
      return;
    }
    onCreated();
  }
  return <EnterpriseDialog title={t('新建项目')} close={dismiss} closeOnEsc={!busy} footer={<>
    <Button onClick={dismiss} disabled={busy}>{t('取消')}</Button>
    <Button form={formId} htmlType="submit" theme="solid" loading={busy} disabled={!selected}>{t('创建')}</Button>
  </>}>
    <form id={formId} className="project-form" onSubmit={submit}>
      <Choice label="所属单位" disabled value={tenantId} options={[[tenantId, organization.name + ' · ' + tenantId]]}/>
      {ready ? <>
        {members.length ? <Choice label="项目管理员" placeholder={t('请选择首位项目管理员')} disabled={busy} filter
          options={members.map(row=>[row.id,[row.name,row.account].filter(Boolean).join(' · ')])}
          value={admin?.id} onChange={id=>{setAdmin({id,options:{expectedRevision:tenant.revision,identityKey:tenant.identity.key}});setError('');}}/>
          : <Typography.Text type="secondary">{t('暂无可指定的企业成员')}</Typography.Text>}
        <ProjectFields value={fields} setValue={setFields} tenant={tenant}/>
      </> : tenantId && (tenant.error || tenant.identity?.tenantId===tenantId
        ? <Banner type="warning" closeIcon={null} description={tenant.error || t('当前单位不可新建项目')}/>
        : <Spin spinning aria-label={t('正在加载项目成员')}/>)}
      {error && <Banner type="danger" closeIcon={null} description={error}/>}
    </form>
  </EnterpriseDialog>;
}

function canWriteProjects(state, tenant, internal, conflict) {
  return !internal && !internalSpace(state.spacePolicy,tenant) && state.currentRole==='平台管理员' &&
    !state.commerceReadOnly && !state.storageError && !conflict;
}

function organizationProjects(state, tenantId) {
  return state.projects.flatMap(row=>{
    if (row.tenantId!==tenantId) return [];
    try { return customerProject(state,row) || []; }
    catch { return []; }
  });
}

export function OrganizationProjects({ state, tenant, params, internal, reload, conflict, navigate }) {
  const t = useChannelText();
  const [creating, setCreating] = useState(false);
  const query = params.get('projectQuery') || '';
  const search = query.trim().toLowerCase();
  const listed = organizationProjects(state, tenant.id)
    .filter(row=>[row.name,row.id].some(value=>String(value || '').toLowerCase().includes(search)))
    .sort((a,b)=>String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  const size = normalizePageSize(params.get('projectSize'));
  const page = Math.max(1,Math.min(Math.floor(Number(params.get('projectPage'))) || 1,Math.ceil(listed.length/size) || 1));
  const canCreate = canWriteProjects(state,tenant,internal,conflict) && activeCustomer(tenant);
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
      {canCreate &&
        <Button theme="solid" icon={<IconPlus aria-hidden="true"/>} onClick={()=>setCreating(true)}>{t('新建项目')}</Button>}
      <Input className="admin-list-search" aria-label={t('搜索项目')} placeholder={t('搜索项目名称或 ID')} showClear
        prefix={<IconSearch aria-hidden="true"/>} value={query} onChange={projectQuery=>navigate({projectQuery,projectPage:''},true)}/>
    </FilterToolbar>
    <AdminProjectTable state={state} tenants={[tenant]} projects={listed.slice((page-1)*size,page*size)}
      empty={search ? '没有匹配的项目' : '暂无项目'}
      onProject={openProject}
      pagination={{currentPage:page,pageSize:size,total:listed.length,pageSizeOpts:PAGE_SIZES,showTotal:true,showSizeChanger:true,
        onPageChange:projectPage=>navigate({projectPage},true),onPageSizeChange:projectSize=>navigate({projectSize,projectPage:''},true)}}/>
    {creating && canCreate && <CreateProject state={state} organization={tenant}
      close={()=>setCreating(false)} onCreated={()=>{
        setCreating(false);
        navigate({projectQuery:'',projectPage:''},true);
        Toast.success(t('项目已创建'));
        void reload();
      }}/>}
  </>;
}

export default function AdminProjects({ state, params, internal, reload, conflict, dirtyRef }) {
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
    tab={tab} onTabChange={changeTab} back={back} canWrite={canWriteProjects(state,tenant,internal,conflict)}
    reload={reload} dirtyRef={dirtyRef}/> : <div className="admin-page-stack">
      <AdminPageHeading title={t('项目详情')}><Button onClick={back}>{t('返回项目列表')}</Button></AdminPageHeading>
      <Banner type="warning" closeIcon={null} description={t('项目不存在或不属于当前单位。')}/>
    </div>;
}
