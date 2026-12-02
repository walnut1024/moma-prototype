import { Button, Card, Input, Modal, Progress, RadioGroup, Switch, Tabs, Tag, TextArea } from '@douyinfe/semi-ui';
import { Settings } from 'lucide-react';
import { useState } from 'react';
import { roleDemoWorkspace } from '../role-demo-data.mjs';
import { shanghaiDate } from '../shanghai-date.mjs';
import ProjectOverview from './ProjectOverview';
import TenantXa26Home from './TenantXa26Home';
import { useProjectDialogAria } from './ProjectConfiguration';
import './role-demo-overview.css';

const num = value => Number(value).toLocaleString('zh-CN');
const money = value => Number(value).toLocaleString('zh-CN', { style: 'currency', currency: 'CNY' });
const compact = value => value >= 1e6 ? (value / 1e6).toFixed(1) + 'M' : value >= 1e3 ? (value / 1e3).toFixed(1) + 'K' : num(value);
const tokens = row => row.input + row.output;
const subscription = row => ['订阅','Token Plan','subscription'].includes(row.billing ?? row.billingType);

function demoTenant(workspace, projectWorkspaces, asOf, projects = workspace.projects, reload) {
  const requests = projectWorkspaces.flatMap(item => [...item.records, ...item.previousRecords].map(row => ({
    id:row.id, createdAt:row.createdAt, modelId:row.model, publicModelId:row.model, projectId:row.projectId,
    keyId:row.keyId, source:row.source, httpStatus:row.status === '成功' ? 200 : 500,
    usage:{input:row.input,output:row.output}, billingType:subscription(row) ? 'Token Plan' : '按量付费',
    ...(subscription(row) ? {planTokens:row.planTokens ?? tokens(row)} : {charge:{micros:Math.round(row.cost * 1e6),currency:'CNY'}}),
  })));
  const models = [...new Set(projects.flatMap(row => row.models || []))].map(name => ({id:name,modelId:name,name,type:'text'}));
  const keys = projectWorkspaces.flatMap(item => item.keys);
  const isAdmin = workspace.canManageTenant;
  const month = shanghaiDate(asOf).slice(0,7);
  const projectBudgets = isAdmin ? Object.fromEntries(projectWorkspaces.map(item => [item.project.id,
    {spent:Math.round(summary([...item.records,...item.previousRecords].filter(row => row.date.startsWith(month))).payg * 1e6)},
  ])) : {};
  return {
    identity:{spaceId:workspace.personal ? 'personal' : 'enterprise'}, canManage:isAdmin || workspace.personal,
    canCreateProject:isAdmin, reload, requests, keys, projectBudgets,
    report:{records:requests,models,keys,asOf},
    projectServices:models.map(row => ({...row,modelKey:row.id,callable:true})),
    plans:projectWorkspaces.flatMap(item => item.plans.map(row=>({
      id:row.id,projectId:item.project.id,entitlement:row.total,used:row.used,expiresAt:row.expiresAt,product:{name:row.name},
    }))),
  };
}

export function RoleDemoWorkbench({ workspace, onPage, english = false }) {
  const [asOf] = useState(() => new Date());
  const amount = workspace.canManageTenant ? workspace.project.budget : null;
  const project = { ...workspace.project, modelPermissions:workspace.project.models.map(modelId=>({modelId})),
    spendBudget:amount > 0 ? {amountMicros:Math.round(amount * 1e6),warnAt:80,stop:false} : undefined };
  const tenant = demoTenant(workspace, [workspace], asOf);
  const target = {market:'model-market',usage:'usage-statistics',route:'smart-route',keys:'api-keys',logs:'call-logs'};
  return <ProjectOverview xa26 project={project} tenant={tenant} balance={workspace.personal ? workspace.balance ?? 238.7 : undefined}
    ownRecords={!workspace.canManageProject}
    onOpenBudget={workspace.canConfigureProject ? () => onPage('projects',{projectId:project.id,tab:'budget'}) : undefined}
    onNavigate={(name,detail) => onPage(target[name],detail)}
    personalPlans={<DemoPlans plans={workspace.plans} english={english} onOrder={() => onPage('model-order')} />} />;
}

function summary(records) {
  return records.reduce((total, row) => {
    total.count += 1;
    total.tokens += tokens(row);
    total.cost += row.cost;
    total.success += Number(row.status === '成功');
    if (subscription(row)) total.plan += row.planTokens ?? tokens(row);
    else total.payg += row.cost;
    return total;
  }, { count: 0, tokens: 0, cost: 0, success: 0, plan: 0, payg: 0 });
}

function Panel({ title, actions, children }) {
  return <Card className="role-demo-card" bordered={false} header={<div className="role-demo-card-heading"><h2>{title}</h2>{actions}</div>}>
    {children}
  </Card>;
}

function DataTable({ headings, rows, label, className = '' }) {
  return <div className="role-demo-table-scroll" role="region" aria-label={label} tabIndex={0}>
    <table className={'role-demo-project-table ' + className}>
      <thead><tr>{headings.map(name => <th key={name} scope="col">{name}</th>)}</tr></thead>
      <tbody>{rows.map(({ id, cells }) => <tr key={id}><th scope="row">{cells[0]}</th>
        {cells.slice(1).map((cell, index) => <td key={index}>{cell}</td>)}
      </tr>)}</tbody>
    </table>
    {!rows.length && <p className="role-demo-empty">暂无记录</p>}
  </div>;
}

function DemoPlans({ plans, onOrder, english }) {
  const [detail, setDetail] = useState(false);
  const heading = english ? 'My Token Plan' : '我的 Token Plan';
  return <Panel title={<>{heading} <Tag size="small" color="grey">{plans.length}</Tag></>}
    actions={<div className="role-demo-overview-actions">
      <Button theme="borderless" size="small" onClick={onOrder}>{english ? 'Subscribe to Token Plan' : '订购 Token Plan'} ↗</Button>
      <Button size="small" onClick={() => setDetail(true)}>{english ? 'View More' : '查看全部'}</Button>
    </div>}>
    {plans.length ? <ul className="role-demo-plan-list">{plans.map(plan => {
      const remaining = Math.max(0, plan.total - plan.used);
      const expired = Boolean(plan.expiresAt && plan.expiresAt < shanghaiDate(new Date()));
      const balance = `${compact(remaining)} / ${compact(plan.total)}`;
      return <li key={plan.id}>
        <strong>{plan.name}</strong>
        <p className="role-demo-muted">{english ? 'Remain' : '余量'} {balance}</p>
        <Progress percent={plan.total ? remaining / plan.total * 100 : 0} size="small" aria-label={`${plan.name}剩余 Token`} aria-valuetext={`${balance} Token`} />
        <p className="role-demo-muted">{english ? 'Expiry' : '到期时间'} {plan.expiresAt || '—'}</p>
        <div className="role-demo-plan-status" data-plan-state={expired || !remaining ? 'inactive' : 'active'}>{expired ? '已到期' : remaining ? '已启用' : '额度耗尽'}</div>
        <span className="role-demo-muted">账户级套餐</span>
      </li>;
    })}</ul> : <p className="role-demo-empty">暂无 Token Plan</p>}
    {detail && <Modal visible title={heading} footer={null} onCancel={() => setDetail(false)}>
      <ul>{plans.map(plan => <li key={plan.id}>{plan.name} · 到期时间 {plan.expiresAt || '—'}</li>)}</ul>
    </Modal>}
  </Panel>;
}

function callTime(row) {
  const time = row.createdAt || row.date;
  return String(time).replace(/^\d{4}-/, '').replace('-', '/').replace('T', ' ').slice(0, 14);
}

const projectTabs = [['general','基本信息'],['models','资源权限'],['members','成员与权限'],['budget','预算'],['logs','日志设置']];
const departmentRoles = ['项目管理员','普通成员'];
const roleNotes = {
  租户管理员:'管理租户下的全部项目空间。',
  项目管理员:'管理本项目的普通成员、模型与 API 密钥。',
  普通成员:'查看本项目配置、本人用量与调用元数据，维护自己的密钥。',
};
const roleFor = (workspace, project) => workspace.canManageTenant ? '租户管理员' : project.role || (workspace.canManageProject ? '项目管理员' : '普通成员');
const modelName = model => typeof model === 'string' ? model : model.name;

function ProjectResources({ detail, settings, canManage, update }) {
  const models = (detail.project?.models || [...new Set(detail.records.map(row => row.model))]).map(modelName);
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState('models');
  return <Tabs activeKey={tab} onChange={setTab}>
    <Tabs.TabPane itemKey="models" tab="模型">
      <div className="role-demo-trend-controls"><p className="role-demo-muted">已分配的模型可在本项目启用或停用。</p>
        <Input value={query} onChange={setQuery} placeholder="搜索规格名称或供应商" aria-label="搜索项目模型" /></div>
      <DataTable label="项目模型" headings={['规格名称','供应商','模型类别','启用']} rows={models.map(name => {
        const supplier = name.startsWith('GLM') ? '智谱 AI' : 'DeepSeek';
        return {id:name,name,supplier};
      }).filter(row => `${row.name} ${row.supplier}`.toLowerCase().includes(query.trim().toLowerCase())).map(row => ({id:row.id,cells:[
        row.name,row.supplier,'文本生成',<Switch checked={settings.models?.[row.name] ?? true} disabled={!canManage} aria-label={'启用 ' + row.name}
          onChange={value => update({models:{...settings.models,[row.name]:value}})} />,
      ]}))} />
    </Tabs.TabPane>
    <Tabs.TabPane itemKey="plans" tab="Token Plan">
      <DataTable label="项目 Token Plan" headings={['套餐名称','剩余额度','到期时间','启用']} rows={detail.plans.map(row => ({id:row.id,cells:[row.name,
        num(Math.max(0,row.total-row.used)) + ' Token',row.expiresAt || '—',<Switch checked={settings.plans?.[row.id] ?? true} disabled={!canManage}
          aria-label={'启用 ' + row.name} onChange={value => update({plans:{...settings.plans,[row.id]:value}})} />,
      ]}))} />
    </Tabs.TabPane>
  </Tabs>;
}

function ProjectBudget({ project, used, settings, canManage, update }) {
  const configured = settings.budget || (typeof project.budget === 'object' ? project.budget : {enabled:true,amount:project.budget ?? 5000,stop:false,threshold:80});
  const [draft, setDraft] = useState(configured);
  const [saved, setSaved] = useState(false);
  const set = change => { setSaved(false); setDraft(next => ({...next,...change})); };
  const valid = !draft.enabled || (String(draft.amount ?? '').trim() !== '' && Number(draft.amount) >= 0 && Number.isFinite(Number(draft.amount)) && /^\d+(?:\.\d{1,6})?$/.test(String(draft.amount)) &&
    (!draft.stop || Number.isInteger(Number(draft.threshold)) && Number(draft.threshold) > 0 && Number(draft.threshold) <= 100));
  return <>
    <h3>项目预算</h3><p className="role-demo-muted">北京时间自然月</p>
    <dl className="role-demo-metrics"><div><dt>本月已消耗</dt><dd>{money(used)}</dd></div>
      <div><dt>月预算</dt><dd>{configured.enabled ? money(configured.amount) : '不限额'}</dd></div>
      <div><dt>当前状态</dt><dd>{configured.enabled && used > Number(configured.amount) ? '已超出' : '正常'}</dd></div></dl>
    {canManage ? <form className="role-demo-project-form" onSubmit={event => {
      event.preventDefault(); if (valid) { update({budget:draft}); setSaved(true); }
    }}>
      <h3>预算设置</h3>
      <label className="role-demo-switch-row">月预算<Switch aria-label="月预算" checked={draft.enabled} onChange={enabled => set({enabled})} /></label>
      {draft.enabled && <><label>月预算（元）<Input aria-label="月预算（元）" value={String(draft.amount ?? '')} inputMode="decimal" onChange={amount => set({amount})} /></label>
        <label className="role-demo-switch-row">超限停服<Switch aria-label="超限停服" checked={draft.stop} onChange={stop => set({stop})} /></label>
        {draft.stop && <label>超限阈值（%）<Input aria-label="超限阈值" value={String(draft.threshold ?? 80)} inputMode="numeric" onChange={threshold => set({threshold})} /></label>}</>}
      <Button htmlType="submit" theme="solid" disabled={!valid}>保存预算</Button>{saved && <span role="status">预算已保存</span>}
    </form> : <p className="role-demo-muted">预算设置仅租户管理员可修改，当前为只读视图。</p>}
  </>;
}

function ProjectLogs({ project, settings, canManage, update }) {
  const [capture, setCapture] = useState(settings.capture ?? project.logCapture ?? false);
  const [saved, setSaved] = useState(false);
  return <>
    <label className="role-demo-switch-row">调用 Prompt 等全文采集<Switch aria-label="调用 Prompt 等全文采集" checked={capture}
      disabled={!canManage} onChange={value => { setSaved(false); setCapture(value); }} /></label>
    <p className="role-demo-muted">默认仅记录元数据。开启后，新产生的请求和响应用于详情核对，全文保留 7 天。</p>
    {canManage ? <Button theme="solid" onClick={() => { update({capture}); setSaved(true); }}>保存日志设置</Button>
      : <p className="role-demo-muted">日志设置仅租户管理员可修改。</p>}
    {saved && <span role="status" className="role-demo-save-status">日志设置已保存</span>}
  </>;
}

export function RoleDemoProjects({ workspace, onPage, initialProjectId, initialTab, overview = false, onClose }) {
  const [detailId, setDetailId] = useState(initialProjectId || '');
  const [tab, setTab] = useState(initialTab || 'general');
  const [query, setQuery] = useState('');
  const [custom, setCustom] = useState([]);
  const [overrides, setOverrides] = useState({});
  const [removed, setRemoved] = useState([]);
  const [edit, setEdit] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [memberEdit, setMemberEdit] = useState(null);
  const [scope, setScope] = useState([]);
  const [asOf, setAsOf] = useState(() => new Date());
  const detailRender = useProjectDialogAria(true);
  const editRender = useProjectDialogAria(true);
  const memberRender = useProjectDialogAria(true);
  const confirmRender = useProjectDialogAria(true);
  const updateFor = (id, change) => setOverrides(current => ({...current,[id]:{...current[id],...change}}));
  const { actorId, role, canManageTenant } = workspace;
  const projects = [...workspace.projects,...custom].filter(row => !removed.includes(row.id)).map(row => ({...row,...overrides[row.id]?.info}));
  const project = projects.find(row => row.id === detailId);
  const detail = project && (workspace.projects.some(row => row.id === detailId) ? roleDemoWorkspace(actorId || role, detailId)
    : {project,people:[],records:[],plans:[],canManageProject:true});
  const canManage = canManageTenant || detail?.canManageProject;
  const canBudget = canManageTenant || (workspace.canConfigureBudget ?? workspace.canConfigureProject);
  const canLogs = canManageTenant || (workspace.canConfigureLogs ?? workspace.canConfigureProject);
  const settings = overrides[detailId] || {};
  const joined = settings.people || detail?.people || [];
  const currentRole = project ? roleFor(detail,project) : '';
  const search = query.trim().toLowerCase();
  const open = (id, nextTab = 'general') => { setDetailId(id); setTab(nextTab); };
  const startEdit = row => setEdit(row ? {id:row.id,name:row.name,description:row.description} : {name:'',description:''});
  const createOrSave = () => {
    const name = edit.name.trim();
    if (!name || projects.some(row => row.id !== edit.id && row.name === name)) return;
    const info = { name, description:edit.description.trim() };
    if (edit.id) updateFor(edit.id,{info});
    else setCustom(rows => [...rows,{id:'demo-'+crypto.randomUUID(),...info,owner:workspace.actor.name,
      role:'租户管理员',memberCount:0,createdAt:new Date().toISOString()}]);
    setEdit(null);
  };
  const saveMember = () => {
    const name = memberEdit.name.trim();
    if (!name || joined.some(row => row.id !== memberEdit.id && row.name === name)) return;
    const people = memberEdit.id ? joined.map(row => row.id === memberEdit.id ? {...row,role:memberEdit.role} : row)
      : [...joined,{id:'demo-'+crypto.randomUUID(), name, role:memberEdit.role}];
    updateFor(detailId,{people});
    setMemberEdit(null);
  };
  const canDelete = row => canManageTenant && row.id !== 'company-default' && !row.isDefault;
  const closeDetail = () => { setDetailId(''); if (!overview) onClose?.(); };
  const projectDetail = project && <div className="role-demo-project-detail">
    {tab === 'general' && canManage && <>
      <div className="role-demo-card-heading"><h2>项目信息</h2><Button onClick={() => startEdit(project)}>编辑项目</Button></div>
      <dl className="role-demo-project-fields">{Object.entries({'项目名称':<>{project.name}{project.id === 'company-default' && <span className="xa27-project-default">默认</span>}</>,
        '项目 ID':<code>{project.id}</code>,'项目描述':project.description || '—',
        '项目负责人':project.owner || '—','当前角色':currentRole,'所属资源池':'华北 · 雄安资源池'})
        .map(([label,value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      {canDelete(project) && <Button theme="outline" type="danger" onClick={() => setConfirm({project})}>删除项目</Button>}
    </>}
    {tab === 'models' && <ProjectResources detail={detail} settings={settings} canManage={canManage} update={change => updateFor(detailId,change)} />}
    {tab === 'members' && <>
      <div className="role-demo-card-heading"><h2>项目成员</h2>{canManage && <Button onClick={() => setMemberEdit({name:'',role:'普通成员'})}>添加成员</Button>}</div>
      <DataTable label="项目成员" headings={['成员','角色','权限',...(canManage ? ['操作'] : [])]} rows={joined.map(row => ({id:row.id,cells:[row.name,
        <Tag size="small" color="blue">{row.role}</Tag>,roleNotes[row.role] || '—',...(canManage ? [row.name !== project.owner && (canManageTenant || row.role === '普通成员')
          ? <div className="role-demo-table-actions">{canManageTenant && <Button theme="borderless" size="small" onClick={() => setMemberEdit(row)}>调整角色</Button>}
            <Button theme="borderless" type="danger" size="small" onClick={() => setConfirm({member:row})}>移除</Button></div> : '—'] : []),
      ]}))} />
    </>}
    {tab === 'budget' && (!canManage ? <p className="role-demo-muted">预算设置仅租户管理员可修改。</p>
      : <ProjectBudget key={detailId} project={project} used={summary(detail.records).cost} settings={settings}
        canManage={canBudget} update={change => updateFor(detailId,change)} />)}
    {tab === 'logs' && <ProjectLogs key={detailId} project={project} settings={settings} canManage={canLogs} update={change => updateFor(detailId,change)} />}
  </div>;
  const overlayStyle = {background:'rgba(31,31,33,.4)'};
  const overlays = <>
    {project && <Modal visible centered title={<span className="xa26-project-dialog-title"><Settings size={16} aria-hidden="true" />{project.name}</span>}
      width={1040} footer={null} className="xa26-project-settings-dialog" modalRender={detailRender} maskStyle={overlayStyle}
      motion={false} onCancel={closeDetail}>
      <Tabs key={project.id} tabPosition="left" aria-label="项目详情" className="xa26-project-detail-tabs"
        renderTabBar={(props, TabBar) => <div className="xa26-project-settings-sidebar"><p>项目设置</p><TabBar {...props} /></div>}
        activeKey={tab} onChange={setTab} keepDOM={false} tabPaneMotion={false}>
        {projectTabs.map(([id,label]) => <Tabs.TabPane key={id} itemKey={id} tab={id === 'models' ? '模型权限' : label}>
          <div className="xa26-project-detail-heading"><h2>{id === 'models' ? '模型权限' : label}</h2>
            {workspace.projects.some(row=>row.id === project.id) && <Button theme="outline" type="tertiary" onClick={() => {
              setDetailId(''); onPage?.('home',{projectId:project.id,scope:'project'});
            }}>进入项目</Button>}
          </div>
          <div className="xa26-project-settings-content">{projectDetail}</div>
        </Tabs.TabPane>)}
      </Tabs>
    </Modal>}
    {edit && <Modal visible title={edit.id ? '编辑项目' : '新建项目'} onCancel={() => setEdit(null)} onOk={createOrSave}
      width={510} maskStyle={overlayStyle} modalRender={editRender}
      className="xa26-project-overlay role-demo-project-form-overlay"
      okText={edit.id ? '保存' : '创建项目'} cancelText="取消"
      cancelButtonProps={{'aria-label':'取消'}}
      okButtonProps={{disabled:!edit.name.trim() || projects.some(row => row.id !== edit.id && row.name === edit.name.trim()),
        'aria-label':edit.id ? '保存' : '创建项目'}}>
      <div className="role-demo-project-form"><label>项目名称<Input value={edit.name} aria-label="项目名称" required maxLength={60} placeholder="请输入项目名称"
        onChange={name => setEdit({...edit,name})} /></label>
        <label>项目描述<TextArea value={edit.description} aria-label="项目描述" rows={3} placeholder="可填写项目用途"
          onChange={description => setEdit({...edit,description})} /></label>
        {!edit.id && <label>项目负责人<Input aria-label="项目负责人" value={workspace.actor.name} readonly /></label>}
        {edit.name.trim() && projects.some(row => row.id !== edit.id && row.name === edit.name.trim()) &&
          <p className="project-error" role="alert">项目名称已存在</p>}
      </div>
    </Modal>}
    {memberEdit && <Modal visible title={memberEdit.id ? '保存角色' : '添加成员'} onCancel={() => setMemberEdit(null)} onOk={saveMember}
      width={510} maskStyle={overlayStyle} modalRender={memberRender}
      className="xa26-project-overlay role-demo-project-form-overlay"
      okText={memberEdit.id ? '保存角色' : '添加成员'} cancelText="取消"
      cancelButtonProps={{'aria-label':'取消'}}
      okButtonProps={{disabled:!memberEdit.name.trim() || joined.some(row => row.id !== memberEdit.id && row.name === memberEdit.name.trim()),
        'aria-label':memberEdit.id ? '保存角色' : '添加成员'}}>
      <div className="role-demo-project-form"><label>成员名称<Input aria-label="成员名称" value={memberEdit.name} disabled={Boolean(memberEdit.id)}
        onChange={name => setMemberEdit({...memberEdit,name})} /></label>
        <RadioGroup aria-label="项目角色" options={(canManageTenant ? departmentRoles : ['普通成员']).map(value => ({value,label:value}))}
          value={memberEdit.role} onChange={event => setMemberEdit({...memberEdit,role:event.target.value})} />
        <p className="xa27-project-info">{roleNotes[memberEdit.role]}</p>
      </div>
    </Modal>}
    {confirm && <Modal visible title={confirm.project ? '删除项目' : '移除成员'} okType="danger" onCancel={() => setConfirm(null)}
      width={460} maskStyle={overlayStyle} modalRender={confirmRender}
      className="xa26-project-overlay xa27-project-confirm"
      cancelButtonProps={{'aria-label':'取消'}}
      okButtonProps={{'aria-label':confirm.project ? '确认删除' : '确认移除'}}
      okText={confirm.project ? '确认删除' : '确认移除'} cancelText="取消" onOk={() => {
        if (confirm.project) { setRemoved(current => [...current,confirm.project.id]); if (detailId === confirm.project.id) closeDetail(); }
        else updateFor(detailId,{people:joined.filter(row => row.id !== confirm.member.id)});
        setConfirm(null);
      }}><p>确认{confirm.project ? '删除项目' : '移除成员'}「{(confirm.project || confirm.member).name}」？</p></Modal>}
  </>;
  if (overview) {
    const projectsForHome = projects.map(row=>({...row,status:'正常', isDefault:row.id === 'company-default',
      canManage:row.role !== '普通成员', modelPermissions:(row.models ?? []).map(modelId=>({modelId}))}));
    const workspaces = workspace.projects.filter(row=>!removed.includes(row.id)).map(row=>roleDemoWorkspace(actorId,row.id));
    const tenant = demoTenant(workspace,workspaces,asOf,projectsForHome,()=>setAsOf(new Date()));
    return <><TenantXa26Home tenant={tenant} projects={projectsForHome} projectIds={scope} onProjectFilterChange={setScope}
      balance={workspace.balance ?? 1280.5} canSeePlans
      onCreateProject={() => startEdit(null)} onOpenProject={row => {
        if (workspace.projects.some(item=>item.id === row.id)) onPage('home',{projectId:row.id,scope:'project'});
        else open(row.id);
      }} onProjectSettings={row=>open(row.id)} onOrder={workspace.canOrder ? row=>onPage('model-order',{projectId:row.id}) : undefined}
      onDeleteProject={row=>setConfirm({project:row})} onPage={onPage} />{overlays}</>;
  }
  if (project) return overlays;
  return <div className="role-demo-overview role-demo-projects">
    <div className="role-demo-overview-title">
      <h1>项目管理</h1>
      <div className="role-demo-overview-actions">
        {canManageTenant && <Button theme="solid" onClick={() => startEdit(null)}>新建项目</Button>}
      </div>
    </div>
    <Card className="role-demo-card" bordered={false}>
      <Input className="role-demo-project-search" aria-label="搜索项目" placeholder="搜索项目空间名称" value={query} onChange={setQuery} />
      <DataTable label="项目管理" headings={['项目空间名称','负责人','当前角色','成员数','创建时间',...(canManageTenant ? ['操作'] : [])]}
        rows={projects.filter(row => !search || `${row.name} ${row.owner}`.toLowerCase().includes(search)).map(row => ({id:row.id,cells:[
          <div className="role-demo-project-name"><Button className="role-demo-text-button" size="small" theme="borderless" onClick={() => open(row.id)}>{row.name}</Button>
            {(row.id === 'company-default' || row.isDefault) && <Tag size="small" color="grey">默认</Tag>}</div>,
          row.owner || '—',<Tag size="small" color="blue">{roleFor(workspace,row)}</Tag>,num(overrides[row.id]?.people?.length ?? row.memberCount),
          row.createdAt ? callTime(row) : '—',
          ...(canManageTenant ? [<div className="role-demo-table-actions">
            <Button size="small" theme="borderless" onClick={() => open(row.id,'models')}>资源分配</Button>
            {canDelete(row) && <Button type="danger" size="small" theme="borderless" onClick={() => setConfirm({project:row})}>删除项目</Button>}
          </div>] : []),
        ]}))} />
    </Card>
    {overlays}
  </div>;
}
