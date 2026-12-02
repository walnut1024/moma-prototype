import { useEffect, useState } from 'react';
import { ArrowLeft, ChevronRight, Folder, FolderKanban, Plus, Search, Settings } from 'lucide-react';
import { Button, Input, Modal, Select, Table, Tabs } from '@douyinfe/semi-ui';
import AdminStatus from '../admin-v2/AdminStatus';
import FrontPageHeader from './FrontPageHeader';
import { projectServiceEnabled, projectRoleLabel } from '../project-access.mjs';
import { departmentPath } from '../organization-data.mjs';
import ProjectOverview from './ProjectOverview';
import ProjectBudgetNotice from './ProjectBudgetNotice';
import { ProjectCreateDialog, ProjectLifecycleDialog, ProjectMembers, ProjectModels, ProjectSettings, ProjectTokenBudget, projectLifecycle, projectTime, useProjectDialogAria } from './ProjectConfiguration';
import './project-workspace.css';

export default function ProjectWorkspace({ tenant, projectId, currentProjectId, onSelect, onOpen, onList, onListModeChange, onExperience, onAllocate,
  onNavigate, view, initialTab, listMode, initialAction, onActionClose, renderRoutes, xa26, xa26Dialog, onBack }) {
  const { identity, projects, organization, canCreateProject } = tenant;
  const modalRender = useProjectDialogAria(xa26Dialog);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [creating, setCreating] = useState(false);
  const [dialogTab, setDialogTab] = useState(() => initialTab || 'general');
  const [dialogAction, setDialogAction] = useState(null);
  const personal = identity?.spaceId === 'personal';
  const mine = listMode === 'my-projects';
  const allowCreate = canCreateProject && !mine;
  const spaceName = personal ? '个人空间' : identity?.tenantName;
  const rows = mine ? tenant.accountProjects : projects;
  const localRows = rows.filter(row => !row.tenantId || row.tenantId === identity?.tenantId);
  const shownId = projectId || (personal ? currentProjectId
    : (localRows.find(row => row.id === currentProjectId) || localRows.find(row => row.status === '正常') || localRows[0])?.id);
  const projectRef = localRows.find(row => row.id === shownId);
  const project = projects.find(row => row.id === shownId && (personal || projectRef));
  const defaultProjectId = !personal && !projectId && project?.status === '正常' && project.id !== currentProjectId ? project.id : undefined;
  useEffect(() => { if (defaultProjectId) onSelect(defaultProjectId); }, [defaultProjectId, onSelect]);
  const department = row => row.organizationId
    ? departmentPath(organization.departments, row.organizationId === organization.rootId ? 'root' : row.organizationId)
    : '未分配';
  const search = query.trim().toLowerCase();
  const visible = rows.filter(row => (!status || row.status === status) &&
    [row.name, row.id, row.tenantName].some(value => value?.toLowerCase().includes(search)));
  const defaultProject = project?.isDefault === true || Boolean(project && project.id === identity?.defaultProjectId);
  const actions = !project ? [] : mine ? (projectRef?.canExit ? ['exit'] : [])
    : canCreateProject && project.status !== '已删除' ? (project.status === '停用' ? ['start', 'delete'] : ['delete']) : [];

  if (!identity) return <div className="project-workspace">
    <FrontPageHeader title="项目管理" icon={FolderKanban} />
    <div className="project-panel project-empty">
      {tenant.error ? <><p role="alert">{tenant.error}</p><Button onClick={tenant.reload}>重试</Button></>
        : <p role="status">正在加载项目…</p>}
    </div>
  </div>;

  const canConfigure = project?.canManage && project.status !== '已删除';
  const available = personal ? ['settings','models','routes'] : canConfigure ? ['members','budget','models'] : ['members'];
  const tab = available.includes(initialTab) ? initialTab : available[0];
  const openTab = value => xa26Dialog ? setDialogTab(value) : onNavigate(project,'tab',{ view:value });
  const experience = project && tenant.projectServices.find(row => row.callable && projectServiceEnabled(project,row));
  const online = personal && !tenant.systemAdministrator && project?.status === '正常' && <Button theme="solid" onClick={() => experience ? onExperience(project,experience) : openTab('models')}>在线体验</Button>;
  const overview = (personal || xa26) && project && <ProjectOverview xa26={xa26} tenant={tenant} project={project} department={personal ? '' : department(project)}
    openTab={openTab} onNavigate={(page,params) => onNavigate(project,page,params)} />;
  const unavailable = projectId ? '当前项目不可用，请重新选择。' : rows.length ? '请选择项目' : '暂无可访问的项目';
  const empty = <p className="project-empty" role="status">{unavailable}</p>;
  if (xa26 && view === 'overview') return <div className="project-workspace xa26-project-workspace">{overview || empty}</div>;

  if (xa26 && (xa26Dialog || (!personal && (projectId || tenant.systemAdministrator)))) {
    const detailTab = xa26Dialog ? dialogTab : initialTab;
    const owner = organization.members?.find(row => row.userId === project?.ownerId);
    const general = project && <section className="project-panel" aria-label="基本信息">
      <div className="xa26-project-facts-heading"><h3>项目信息</h3>
        {canConfigure && <ProjectSettings key={project.id} tenant={tenant} project={project} mode="details" />}
      </div>
      <dl className="project-facts">
        <div><dt>项目名称</dt><dd>{project.name} {defaultProject && <span className="xa27-project-default">默认</span>}</dd></div>
        <div><dt>项目 ID</dt><dd><code>{project.id}</code></dd></div>
        <div><dt>项目描述</dt><dd>{project.description || '—'}</dd></div>
        {!personal && <div><dt>项目负责人</dt><dd>{owner?.name || '—'}</dd></div>}
        <div><dt>当前角色</dt><dd>{projectRoleLabel(projectRef?.role || project.role) || '—'}</dd></div>
        <div><dt>项目状态</dt><dd><AdminStatus value={project.status} /></dd></div>
        <div><dt>创建时间</dt><dd>{projectTime(project.createdAt)}</dd></div>
        {!personal && <div><dt>主责部门</dt><dd>{department(project)}</dd></div>}
      </dl>
      {defaultProject && tenant.canCreateProject && <p className="project-muted">默认项目不可删除。</p>}
      {actions.some(intent => intent !== 'delete' || !defaultProject) && <div className="project-detail-actions">
        {actions.filter(intent => intent !== 'delete' || !defaultProject).map(intent => <Button key={intent} theme="outline" type={intent === 'delete' ? 'danger' : 'primary'}
          onClick={() => xa26Dialog ? setDialogAction(intent) : onOpen(projectRef,intent)}>{projectLifecycle[intent].label}</Button>)}
      </div>}
    </section>;
    const detailTabs = [
      ['general','基本信息',general],
      canConfigure && ['models','模型权限',<ProjectModels tenant={tenant} project={project} settingsDialog={Boolean(onAllocate)}
        onAllocate={onAllocate} onExperience={onExperience ? service => onExperience(project,service) : undefined} />],
      ['members','成员与权限',<ProjectMembers tenant={tenant} project={project} />],
      canConfigure && ['budget','预算',<ProjectTokenBudget tenant={tenant} project={project} />],
      canConfigure && ['logs','日志设置',<ProjectSettings tenant={tenant} project={project} mode="logs" />],
    ].filter(Boolean);
    const settings = project ? <Tabs key={project.id} className="xa26-project-detail-tabs" aria-label="项目详情" tabPosition="left"
      activeKey={detailTabs.some(([id]) => id === detailTab) ? detailTab : 'general'}
      renderTabBar={(props, TabBar) => <div className="xa26-project-settings-sidebar"><p>项目设置</p><TabBar {...props} /></div>}
      onChange={openTab} keepDOM={false} tabPaneMotion={false}>
      {detailTabs.map(([id,label,content]) => <Tabs.TabPane key={id} itemKey={id} tab={label}>
        <div className="xa26-project-detail-heading"><h2>{label}</h2>
          {project.status === '正常' && <Button theme="outline" type="tertiary" onClick={() => onNavigate(project,'overview')}>进入项目</Button>}
        </div>
        <div className="xa26-project-settings-content">{content}</div>
      </Tabs.TabPane>)}
    </Tabs> : empty;
    const action = xa26Dialog ? dialogAction : initialAction;
    const lifecycle = project && action && <ProjectLifecycleDialog tenant={tenant} project={project} intent={action}
      onClose={xa26Dialog ? () => setDialogAction(null) : onActionClose} onDone={onList} />;
    if (xa26Dialog) return <>
      <Modal visible centered title={<span className="xa26-project-dialog-title"><Settings size={16} aria-hidden="true" />{project?.name || '项目详情'}</span>}
        width={1040} footer={null} className="xa26-project-settings-dialog" modalRender={modalRender}
        maskStyle={{background:'rgba(31,31,33,.4)'}} motion={false} onCancel={onBack}>
        {settings}
      </Modal>{lifecycle}
    </>;
    return <div className="project-workspace xa26-project-management">
      <FrontPageHeader title={project?.name || '项目详情'} icon={FolderKanban} actions={<Button theme="borderless" icon={<ArrowLeft size={16} />} onClick={onList}>返回项目管理</Button>} />
      <div className="xa26-project-settings">{settings}</div>{lifecycle}
    </div>;
  }

  const detail = project ? <>
    {personal ? <FrontPageHeader title={view === 'overview' ? '概览' : '使用设置'}
      description={[spaceName, project.description].filter(Boolean).join(' · ')} icon={FolderKanban} actions={online} />
      : <div className="project-detail-header">
        <div className="project-detail-heading">
          <h2 id="project-detail-name"><Folder aria-hidden="true" />{project.name}</h2>
          <AdminStatus value={project.status} />
          {project.description && <p>{project.description}</p>}
          <dl className="project-header-facts">
            <div><dt>项目 ID</dt><dd>{project.id}</dd></div>
            <div><dt>创建时间</dt><dd>{projectTime(project.createdAt)}</dd></div>
            {mine && <div><dt>我的角色</dt><dd>{projectRoleLabel(projectRef.role)}</dd></div>}
          </dl>
        </div>
        <div className="project-detail-actions">
          {canConfigure && <ProjectSettings key={project.id} tenant={tenant} project={project} mode="details" />}
          {actions.map(intent => <Button key={intent} theme="outline" type={intent==='delete' ? 'danger' : 'primary'}
            onClick={()=>onOpen(projectRef,intent)}>{projectLifecycle[intent].label}</Button>)}
        </div>
      </div>}
    {initialAction && <ProjectLifecycleDialog tenant={tenant} project={project} intent={initialAction} onClose={onActionClose} onDone={onList} />}
    {personal ? view === 'overview' ? overview : <>
      <ProjectBudgetNotice project={project} spend={tenant.projectBudgets?.[project.id]} />
      <Tabs key={project.id} className="project-tabs" aria-label="使用设置" activeKey={tab} onChange={openTab} keepDOM={false} tabPaneMotion={false}>
        <Tabs.TabPane itemKey="settings" tab="预算与日志"><ProjectSettings tenant={tenant} project={project} /></Tabs.TabPane>
        <Tabs.TabPane itemKey="models" tab="模型限流"><ProjectModels tenant={tenant} project={project} onExperience={onExperience ? service => onExperience(project, service) : undefined} /></Tabs.TabPane>
        {renderRoutes && <Tabs.TabPane itemKey="routes" tab="项目分流">{renderRoutes(project)}</Tabs.TabPane>}
      </Tabs>
    </> : <Tabs key={project.id} className="project-tabs" aria-label="项目详情" activeKey={tab} onChange={openTab} keepDOM={false} tabPaneMotion={false}>
      <Tabs.TabPane itemKey="members" tab="项目成员"><ProjectMembers tenant={tenant} project={project} /></Tabs.TabPane>
      {canConfigure && <Tabs.TabPane itemKey="budget" tab="项目预算"><ProjectTokenBudget tenant={tenant} project={project} /></Tabs.TabPane>}
      {canConfigure && <Tabs.TabPane itemKey="models" tab="模型限流">
        <ProjectModels tenant={tenant} project={project} onExperience={onExperience ? service => onExperience(project,service) : undefined} />
      </Tabs.TabPane>}
    </Tabs>}
  </> : empty;

  if (personal || tenant.systemAdministrator) return <div className="project-workspace">{detail}</div>;

  const createButton = allowCreate && <Button theme="solid" icon={xa26 ? <Plus size={16} /> : undefined} onClick={()=>setCreating(true)}>新建项目</Button>;
  const scopeTabs = <Tabs className="project-scope-tabs" aria-label="项目范围" activeKey={listMode} onChange={onListModeChange}
    tabList={[{itemKey:'my-projects',tab:'我的项目'}, ...(canCreateProject ? [{itemKey:'projects',tab:'全部项目'}] : [])]}/>;
  const filters = <>
    <Input prefix={<Search size={15} />} aria-label="搜索项目" placeholder="搜索项目" showClear value={query} onChange={setQuery} />
    <Select aria-label="项目状态" value={status} onChange={setStatus}
      optionList={[{ value:'', label:'全部状态' }, ...['正常','停用',...(!mine ? ['已删除'] : [])].map(value => ({ value, label:value }))]} />
  </>;
  const createDialog = creating && <ProjectCreateDialog tenant={tenant} onClose={()=>setCreating(false)}
    onCreated={row=>{setCreating(false);onOpen(row);}}/>;

  if (xa26) {
    const columns = [
      { title:'项目名称', width:240, render:(_,row) => <Button theme="borderless" onClick={() => onOpen(row)}>{row.name}</Button> },
      { title:'状态', width:100, render:(_,row) => <AdminStatus value={row.status} /> },
      { title:'所属空间', width:140, render:(_,row) => row.tenantName || spaceName || '—' },
      { title:'主责部门', width:160, render:(_,row) => (!row.tenantId || row.tenantId === identity.tenantId) ? department(row) : '—' },
      { title:'我的角色', width:120, render:(_,row) => row.role ? projectRoleLabel(row.role) : '—' },
      { title:'创建时间', width:160, render:(_,row) => projectTime(row.createdAt) },
      { title:'操作', width:190, render:(_,row) => <div className="xa26-project-list-actions">
        {row.status === '正常' && (!row.tenantId || row.tenantId === identity.tenantId) && <Button theme="borderless" onClick={() => onNavigate(row,'overview')}>进入项目</Button>}
        <Button theme="borderless" onClick={() => onOpen(row)}>详情</Button>
      </div> },
    ];
    return <div className="project-workspace xa26-project-management">
      <FrontPageHeader title="项目管理" icon={FolderKanban} />
      <section className="xa26-project-list" aria-label="项目管理">
        {scopeTabs}
        <div className="xa26-project-list-toolbar">{createButton}<div className="xa26-project-list-filters">{filters}</div></div>
        <Table columns={columns} dataSource={visible} rowKey={row => `${row.tenantId || identity.tenantId}:${row.id}`}
          pagination={{ pageSize:10 }} scroll={{ x:1110 }} empty={rows.length ? '没有匹配的项目' : '暂无可访问的项目'} />
      </section>
      {createDialog}
    </div>;
  }

  const groups = Map.groupBy(visible, row => mine ? (row.tenantId || identity?.tenantId) : (row.organizationId || ''));
  return <div className="project-workspace project-split-workspace">
    <FrontPageHeader title="项目管理" icon={FolderKanban} actions={createButton}/>
    {scopeTabs}
    <div className="project-split">
      <aside className="project-directory" aria-label="项目树">
        <div className="project-directory-filters">{filters}</div>
        <div className="project-tree">
          {[...groups].map(([groupId, group]) => {
            const label = mine ? group[0].tenantName || spaceName : department(group[0]).replace(spaceName + ' / ', '');
            return <details key={groupId + ':' + Boolean(search)} className="project-tree-group" open>
              <summary><ChevronRight size={15} aria-hidden="true" /><span>{label}</span><small>{group.length}</small></summary>
              <ul>{group.map(row => <li key={row.id}>
                <Button className="project-tree-item" theme="borderless" type="tertiary" icon={<Folder size={15} aria-hidden="true" />}
                  title={row.name} aria-current={row.id === project?.id ? 'true' : undefined} onClick={() => onOpen(row)}>
                  <span>{row.name}</span>{row.status !== '正常' && <small>{row.status}</small>}
                </Button>
              </li>)}</ul>
            </details>;
          })}
          {!visible.length && <p className="project-empty" role="status">{rows.length ? '没有匹配的项目' : '暂无可访问的项目'}</p>}
        </div>
      </aside>
      <section className="project-split-detail" aria-labelledby={project ? 'project-detail-name' : undefined} aria-label={project ? undefined : '项目详情'}>{detail}</section>
    </div>
    {createDialog}
  </div>;
}
