import { Children, cloneElement, use, useContext, useEffect, useId, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import {
  Button as FrontButton, Checkbox as FrontCheckbox, Input as FrontInput, Modal as FrontModal,
  Select as FrontSelect, Switch as FrontSwitch, Table as FrontTable, TextArea as FrontTextArea,
} from '@douyinfe/semi-ui';
import { AdminUIContext } from './admin-ui-context';
import { TenantXa26Context } from '../tenant-xa26-context.mjs';
import { PROJECT_ADMIN, PROJECT_MEMBER, projectRoleLabel, projectServiceEnabled } from '../project-access.mjs';
import { departmentPath } from '../organization-data.mjs';
import { millionTokens, PROJECT_BUDGET_PERIODS } from '../project-token-budget.mjs';
import './tenant-xa26-project.css';

const frontControls = {
  Button: FrontButton, Checkbox: FrontCheckbox, Input: FrontInput, Modal: FrontModal,
  Select: FrontSelect, Table: FrontTable, TextArea: FrontTextArea,
};
let adminControls;

function useProjectControls() {
  if (!useContext(AdminUIContext)) return frontControls;
  // Resolve the kit before mounting the panel so opening an editor does not suspend its form.
  adminControls ??= import('../admin-v2/xa24/HaloUI.jsx');
  return use(adminControls);
}

export function useProjectDialogAria(enabled = true) {
  const id = useId();
  if (!enabled) return undefined;
  // Semi assigns the same title and body IDs to all open dialogs.
  return dialog => {
    const [header, body, footer] = dialog.props.children;
    if (!header || !body) return dialog;
    return cloneElement(dialog, { 'aria-labelledby':id+'-title', 'aria-describedby':id+'-body' },
      cloneElement(header, {}, Children.map(header.props.children, item => item?.props?.id === dialog.props['aria-labelledby']
        ? cloneElement(item, {id:id+'-title'}) : item)),
      cloneElement(body, {id:id+'-body'}), footer);
  };
}

export const projectTime = value => Number.isFinite(Date.parse(value)) ? new Date(value).toLocaleString('zh-CN', { timeZone:'Asia/Shanghai', hour12:false }) : '—';
export const projectMoney = value => value == null ? '—' : value.toLocaleString('zh-CN', {
  style:'currency', currency:'CNY', maximumFractionDigits:6,
});
const budgetValue = value => value == null ? '' : String(value / 1_000_000);
const projectRoleOptions = [PROJECT_MEMBER, PROJECT_ADMIN].map(value => ({ value,label:projectRoleLabel(value) }));
const roleScope = role => role === PROJECT_ADMIN
  ? '管理本项目的成员、模型及日志设置，可编辑本项目预算。'
  : '查看本项目配置、用量和调用元数据。';
const saveOptions = tenant => ({ expectedRevision:tenant.revision, identityKey:tenant.identity.key });
const budgetPeriods = Object.entries(PROJECT_BUDGET_PERIODS).map(([value, label]) => ({ value, label }));

export function ProjectFields({ value, setValue, tenant, xa26 = false, nameInput, nameError }) {
  const { Input, TextArea } = useProjectControls();
  const nameErrorId = useId();
  const change = (key, field) => setValue({ ...value, [key]:field });
  return <>
    <label>{xa26 ? <span><span className="xa27-project-required" aria-hidden="true">* </span>项目名称</span> : '项目名称'}
      <Input ref={nameInput} aria-label="项目名称" required maxLength={60} readonly={tenant.identity.spaceId === 'personal'}
        aria-invalid={nameError ? true : undefined} aria-describedby={nameError ? nameErrorId : undefined}
        placeholder={xa26 ? '请输入项目名称' : undefined} value={value.name} onChange={name => change('name',name)} />
      {nameError && <span id={nameErrorId} className="project-error" role="alert">{nameError}</span>}</label>
    <label>项目描述<TextArea aria-label="项目描述" maxLength={200} rows={3} placeholder={xa26 ? '可填写项目用途' : undefined}
      value={value.description} onChange={description => change('description',description)} /></label>
  </>;
}

export function ProjectCreateDialog({ tenant, onClose, onCreated }) {
  const { Button, Input, Modal, Select } = useProjectControls();
  const xa26 = useContext(TenantXa26Context) && !tenant.systemAdministrator;
  const modalRender = useProjectDialogAria(xa26);
  const [draft,setDraft] = useState({name:'',description:''});
  const [options] = useState(()=>saveOptions(tenant));
  const [error,setError] = useState('');
  const [nameError, setNameError] = useState('');
  const [saving,setSaving] = useState(false);
  const nameInput = useRef(null);
  const administrators = tenant.systemAdministrator ? tenant.organization.members.filter(row=>row.status==='已加入') : [];

  async function submit(event) {
    event.preventDefault();
    if (saving) return;
    if (xa26 && !draft.name.trim()) {
      setNameError('请输入项目名称');
      nameInput.current?.focus();
      return;
    }
    setSaving(true);
    setError('');
    let created;
    try {
      created = await tenant.createProject({name:draft.name,description:draft.description,
        ...(tenant.systemAdministrator && {administratorId:draft.administratorId})},options);
    } catch (issue) { setError(issue.message); }
    finally { setSaving(false); }
    if (created) onCreated(created);
  }

  return <Modal visible title="新建项目" footer={null} maskClosable={false} closeOnEsc={!saving}
    closable={!saving} onCancel={onClose} width={xa26 ? 510 : undefined} modalRender={modalRender}
    maskStyle={xa26 ? { background:'rgba(31,31,33,.4)' } : undefined}
    className={xa26 ? 'project-modal xa26-project-overlay xa27-project-create' : 'project-modal'}>
    {!xa26 && <p className="project-muted">{tenant.systemAdministrator ? '所属租户' : '所属空间'} · {tenant.identity.tenantName}</p>}
    <form className="project-form" noValidate={xa26} onSubmit={submit} onInvalid={event=>{setError('请填写项目名称');event.target.focus();}}>
      {tenant.systemAdministrator && <label>项目管理员
        <Select aria-label="项目管理员" value={draft.administratorId} onChange={administratorId=>setDraft({...draft,administratorId})}
          optionList={administrators.map(row=>({value:row.id,label:row.name+' · '+row.account}))} />
      </label>}
      <ProjectFields tenant={tenant} value={draft} setValue={value => { setDraft(value); if (value.name.trim()) setNameError(''); }}
        xa26={xa26} nameInput={xa26 ? nameInput : undefined} nameError={nameError} />
      {xa26 && <label><span><span className="xa27-project-required" aria-hidden="true">* </span>项目负责人</span>
        <Input aria-label="项目负责人" readonly value={tenant.profile?.name || tenant.identity.name || tenant.identity.tenantName} />
      </label>}
      {error && <p role="alert">{error}</p>}
      <div className="project-dialog-actions">
        <Button disabled={saving} type={xa26 ? 'tertiary' : undefined} theme={xa26 ? 'outline' : undefined} onClick={onClose}>取消</Button>
        <Button htmlType="submit" theme="solid" loading={saving}>{xa26 ? '创建项目' : '创建'}</Button>
      </div>
    </form>
  </Modal>;
}

export function ProjectMembers({ tenant, project, adminMembers }) {
  const { Button, Modal, Select, Table } = useProjectControls();
  const xa26 = useContext(TenantXa26Context) && !adminMembers;
  const modalRender = useProjectDialogAria(xa26);
  const members = tenant.projectMembers[project.id] || [];
  const canManage = project.canManage && project.status !== '已删除';
  const [choice, setChoice] = useState('');
  const [role, setRole] = useState(PROJECT_MEMBER);
  const [editor, setEditor] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [saving, setSaving] = useState(false);
  const save = async (memberId, next, options = saveOptions(tenant)) => {
    if (saving) return;
    setSaving(true);
    try {
      await tenant.updateProject(project.id, 'members', { memberId, role:next }, options);
      setFeedback({ text:'成员已更新' });
      setChoice('');
      setRemoving(null);
      setEditor(null);
    } catch (error) { setFeedback({ error:true, text:error.message }); }
    finally { setSaving(false); }
  };
  const eligible = members.filter(row => !row.role);
  const setMemberEditor = member => {
    setFeedback(null);
    setChoice(member?.id || '');
    setRole(member?.role || PROJECT_MEMBER);
    setEditor({ member, options:saveOptions(tenant) });
  };
  const closeMemberEditor = () => { setEditor(null); setFeedback(null); };
  const owner = tenant.organization.members?.find(row => row.userId === project.ownerId);
  const statuses = new Map(adminMembers?.map(row=>[row.id,row]));
  const memberOptions = eligible.map(row => ({ value:row.id, label:row.name + (row.departmentId ? ' · ' + departmentPath(tenant.organization.departments, row.departmentId === tenant.organization.rootId ? 'root' : row.departmentId) : '') }));
  const columns = [
    { title:'成员', render:(_, row) => <span id={'project-member-' + row.id}>{row.name}{row.self ? '（本人）' : ''}
      {xa26 && owner?.id === row.id && <span className="xa27-project-default">负责人</span>}</span> },
    ...(!xa26 ? [{ title:'所属部门', render:(_, row) => row.departmentId
      ? departmentPath(tenant.organization.departments, row.departmentId === tenant.organization.rootId ? 'root' : row.departmentId) : '—' },
    ] : []),
    { title:<span id="project-member-role">{xa26 ? '角色' : '项目角色'}</span>, dataIndex:'role', render:(value, row) => !xa26 && canManage && !row.inactive
      ? <Select size="small" aria-labelledby={'project-member-' + row.id + ' project-member-role'} value={value}
        optionList={projectRoleOptions} disabled={saving} onChange={value => save(row.id, value)} />
      : projectRoleLabel(value) },
    ...(xa26 ? [{ title:'权限', render:(_, row) => roleScope(row.role) }] : []),
    ...(adminMembers ? [
      { title:'企业成员状态', render:(_,row)=>statuses.get(row.id)?.memberStatus ?? '已启用' },
      { title:'登录身份状态', render:(_,row)=>statuses.get(row.id)?.loginStatus ?? '已启用' },
    ] : []),
    ...(canManage ? [{ title:'操作', render:(_, row) => row.inactive ? '—' : <>
      {xa26 && <Button theme="borderless" disabled={saving} onClick={() => setMemberEditor(row)}>调整角色</Button>}
      <Button theme="borderless" disabled={saving} onClick={() => {
      setFeedback(null);
      setRemoving({ ...row, options:saveOptions(tenant) });
    }}>移除</Button></> }] : []),
  ];
  return <section className="project-panel" aria-label="项目成员">
    {xa26 && <div className="project-controls project-panel-heading"><h3>项目成员</h3>
      {canManage && <Button theme="solid" disabled={saving || !eligible.length} onClick={() => setMemberEditor()}>添加成员</Button>}</div>}
    {!xa26 && canManage && eligible.length > 0 && <form className="project-controls" onSubmit={event => {
      event.preventDefault();
      if (eligible.some(row => row.id === choice)) save(choice, role);
    }}>
      <Select aria-label="选择企业成员" placeholder="选择企业成员" value={choice || undefined} onChange={setChoice} filter disabled={saving}
        optionList={memberOptions} />
      <Select aria-label="新增成员角色" value={role} onChange={setRole} optionList={projectRoleOptions} disabled={saving} />
      <Button htmlType="submit" theme="solid" disabled={saving || !eligible.some(row => row.id === choice)}>添加成员</Button>
    </form>}
    {feedback && !removing && !editor && <p className={feedback.error ? 'project-error' : undefined} role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>}
    <Table columns={columns} dataSource={[
      ...members.filter(row=>row.role),
      ...(adminMembers || []).filter(row=>row.inactive && !members.some(member=>member.id===row.id)),
    ]} rowKey="id" pagination={false} size="small"
      scroll={{x:xa26 ? 'max(100%, 540px)' : 500}} empty="暂无项目成员" />
    {xa26 && <Modal visible={Boolean(editor)} title={editor?.member ? '保存角色' : '添加成员'} width={510} footer={null} modalRender={modalRender}
      className="xa26-project-overlay xa27-project-confirm" maskStyle={{ background:'rgba(31,31,33,.4)' }}
      maskClosable={false} closable={!saving} closeOnEsc={!saving} onCancel={closeMemberEditor}>
      {editor && <form className="project-form" onSubmit={event => { event.preventDefault(); if (choice) void save(choice,role,editor.options); }}>
        {editor.member ? <div><span>成员</span><p>{editor.member.name}</p></div> : <label>成员
          <Select aria-label="选择企业成员" placeholder="选择企业成员" filter value={choice || undefined} onChange={setChoice}
            disabled={saving} optionList={memberOptions} /></label>}
        <label>项目角色<Select aria-label="项目角色" value={role} onChange={setRole} optionList={projectRoleOptions} disabled={saving} /></label>
        <p className="xa27-project-info">{roleScope(role)}</p>
        {feedback?.error && <p className="project-error" role="alert">{feedback.text}</p>}
        <div className="project-dialog-actions"><Button theme="outline" type="tertiary" disabled={saving} onClick={closeMemberEditor}>取消</Button>
          <Button theme="solid" htmlType="submit" disabled={!choice} loading={saving}>{editor.member ? '保存角色' : '添加成员'}</Button></div>
      </form>}
    </Modal>}
    <Modal visible={Boolean(removing)} title={xa26 ? '移除成员' : '移除项目成员'} maskClosable={false} closable={!saving} closeOnEsc={!saving} modalRender={modalRender}
      width={xa26 ? 460 : undefined} className={xa26 ? 'xa26-project-overlay xa27-project-confirm' : undefined}
      maskStyle={xa26 ? {background:'rgba(31,31,33,.4)'} : undefined}
      onCancel={() => setRemoving(null)} onOk={() => save(removing.id,null,removing.options)}
      okText="确认移除" okButtonProps={{type:'danger', ...(xa26 && {'aria-label':'确认移除'})}}
      cancelButtonProps={xa26 ? {'aria-label':'取消'} : undefined} confirmLoading={saving}>
      {removing && <p>{removing.name}的项目成员权限将被撤销。企业成员关系继续有效。</p>}
      {feedback?.error && <p className="project-error" role="alert">{feedback.text}</p>}
    </Modal>
  </section>;
}

export function ProjectModels({ tenant, project, onExperience, dirtyRef, closeAllocation, onCancelAllocation, busyRef, settingsDialog, onAllocate }) {
  const { Button, Checkbox, Input, Modal, Table } = useProjectControls();
  const modalRender = useProjectDialogAria(settingsDialog);
  const personal = tenant.identity.spaceId === 'personal';
  const available = new Map();
  for (const service of tenant.projectServices) {
    if (personal && !service.callable) continue;
    if (!available.get(service.modelKey)?.callable) available.set(service.modelKey,service);
  }
  const saved = personal ? [...new Set([...available.keys(), ...(project.modelPermissions || []).map(row => row.modelId)])]
    .map(modelId => project.modelPermissions?.find(row => row.modelId === modelId) || {modelId,rpm:null,tpm:null})
    : project.modelPermissions ?? [...available.values()].filter(service => projectServiceEnabled(project,service))
      .map(({modelKey:modelId}) => ({ modelId, rpm:null, tpm:null }));
  const [draft, setDraft] = useState(null);
  const [query, setQuery] = useState('');
  const [limitEditor, setLimitEditor] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [saving, setSaving] = useState(false);
  const dirty = Boolean(draft);
  useEffect(()=>{
    if (!dirtyRef || !dirty) return;
    dirtyRef.current=true;
    return ()=>{dirtyRef.current=false;};
  },[dirtyRef,dirty]);
  const permissions = draft?.permissions ?? saved;
  const ids = [...new Set([...available.keys(), ...saved.map(row => row.modelId)])];
  const update = (modelId, permission) => {
    const updated = permissions.filter(row => row.modelId !== modelId);
    if (permission) updated.push({ modelId, ...permission });
    setDraft({ options:draft?.options ?? saveOptions(tenant), permissions:updated });
    setFeedback(null);
  };
  const savePermissions = async (next, options) => {
    if (saving || !project.canEdit) return false;
    if (busyRef) busyRef.current = true;
    setSaving(true);
    try {
      await tenant.updateProject(project.id, 'models', next.map(row => ({
        ...row, rpm:row.rpm === '' || row.rpm == null ? null : Number(row.rpm),
        tpm:row.tpm === '' || row.tpm == null ? null : Number(row.tpm),
      })), options);
      setDraft(null);
      setFeedback({ text:'模型权限已保存' });
      closeAllocation?.();
      return true;
    } catch (error) { setFeedback({ error:true, text:error.message }); return false; }
    finally { if (busyRef) busyRef.current = false; setSaving(false); }
  };
  const submit = event => {
    event.preventDefault();
    if (draft) void savePermissions(permissions, draft.options);
  };
  const models = ids.map(id => {
    const permission = permissions.find(item => item.modelId === id);
    const service = available.get(id);
    return { id,permission,service,name:service?.name || tenant.models.find(model => model.id === id)?.name || id };
  }).filter(row => project.canEdit || row.permission);
  if (closeAllocation) return <form className="xa26-project-allocation" aria-label="分配资源" onSubmit={submit}>
    <p>归属项目 <strong>{project.name}</strong></p>
    <ProjectAllocationLists models={models} plans={tenant.plans.filter(plan => plan.projectId === project.id)} disabled={saving || !project.canEdit}
      onModelChange={(id, enabled) => update(id, enabled ? saved.find(row => row.modelId === id) || { rpm:null, tpm:null } : null)} />
    {feedback && <p className={feedback.error ? 'project-error' : undefined} role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>}
    <div className="project-dialog-actions">
      <Button type="tertiary" theme="outline" disabled={saving} onClick={onCancelAllocation}>取消</Button>
      <Button htmlType="submit" theme="solid" disabled={!draft || saving} loading={saving}>保存分配</Button>
    </div>
  </form>;
  if (settingsDialog) {
    const assigned = models.filter(row => row.permission);
    const shown = assigned.filter(row => row.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
    const columns = [
      {title:'模型展示名称', dataIndex:'name', width:130},
      {title:'服务商', width:95, render:(_,row) => row.service?.providerName || row.service?.provider || '—'},
      {title:'模型说明', width:135, render:(_,row) => row.service?.description || '—'},
      {title:'资源池', width:105, render:() => '—'},
      {title:'状态', width:68, render:(_,row) => <span className="xa27-project-model-status" data-enabled={Boolean(row.service?.callable)}>{row.service?.callable ? '已启用' : '不可调用'}</span>},
      {title:'RPM / TPM', width:105, render:(_,row) => [row.permission.rpm,row.permission.tpm].map(value => value?.toLocaleString('zh-CN') || '不限').join(' / ')},
      ...(project.canEdit ? [{title:'操作', width:140, render:(_,row) => row.service && <div className="xa27-project-model-actions"><Button theme="borderless" onClick={() => {
        setFeedback(null);
        setLimitEditor({ id:row.id, name:row.name, tokenBased:['text','multimodal','embedding','rerank'].includes(row.service.type),
          rpm:row.permission.rpm ?? '', tpm:row.permission.tpm ?? '', options:saveOptions(tenant) });
      }}>限流设置</Button>
        {onExperience && project.status === '正常' && row.service.callable &&
          (!(row.service.internal && row.service.independentService) || row.service.tasks?.length) &&
          <Button theme="borderless" onClick={() => onExperience(row.service)}>在线体验</Button>}
      </div>}] : []),
    ];
    return <section className="project-panel" aria-label="模型权限">
      <div className="project-controls project-panel-heading"><h3>已分配 ({assigned.length})</h3>
        <div className="xa27-project-model-actions">
          {onAllocate && <Button theme="outline" onClick={() => onAllocate(project)}>分配资源</Button>}
          <Input value={query} onChange={setQuery} placeholder="搜索模型展示名称" aria-label="搜索模型展示名称" showClear suffix={<Search size={15} />} />
        </div>
      </div>
      {feedback && !limitEditor && <p role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>}
      <Table columns={columns} dataSource={shown} rowKey="id" pagination={false} size="small" scroll={{x:'max(100%, 778px)'}}
        empty={assigned.length ? '暂无匹配的模型' : '暂无已分配的模型'} />
      <Modal visible={Boolean(limitEditor)} title="项目模型限流" width={460} className="xa26-project-overlay xa27-project-confirm" modalRender={modalRender}
        maskStyle={{ background:'rgba(31,31,33,.4)' }} footer={null} maskClosable={false} closable={!saving}
        closeOnEsc={!saving} onCancel={() => setLimitEditor(null)}>
        {limitEditor && <form className="project-form" noValidate onSubmit={async event => {
          event.preventDefault();
          const { id, rpm, tpm, options } = limitEditor;
          if ([rpm,tpm].some(value => value !== '' && !(Number.isSafeInteger(Number(value)) && Number(value) > 0))) {
            setFeedback({error:true,text:'RPM 和 TPM 须为正整数'});
            return;
          }
          const next = permissions.map(row => row.modelId === id ? {...row,rpm,tpm} : row);
          if (await savePermissions(next, options)) setLimitEditor(null);
        }}>
          <p className="project-muted">{project.name} · {limitEditor.name}</p>
          <p className="xa27-project-info">同一项目内的在线体验和 API 调用共享模型限额，按最近 60 秒计算。</p>
          {[['rpm','每分钟请求数（RPM）'], ['tpm','每分钟 Token 数（TPM）']].map(([key,label]) => (key !== 'tpm' || limitEditor.tokenBased) &&
            <label key={key}>{label}<Input aria-label={label} type="number" min="1" step="1" placeholder="不限"
              value={limitEditor[key]} disabled={saving} onChange={value => setLimitEditor({...limitEditor,[key]:value})} /></label>)}
          {feedback?.error && <p role="alert" className="project-error">{feedback.text}</p>}
          <div className="project-dialog-actions"><Button theme="outline" type="tertiary" disabled={saving} onClick={() => setLimitEditor(null)}>取消</Button>
            <Button theme="solid" htmlType="submit" loading={saving}>保存限流设置</Button></div>
        </form>}
      </Modal>
    </section>;
  }
  const columns = [
    { title:'模型', render:(_,row) => <>{row.name}{row.service && <small>{row.service.modelId}</small>}</> },
    { title:'项目权限', render:(_, {id,name,permission,service}) => {
      const label = !service ? '空间订购或授权不可用' : permission ? service.callable ? '已开通' : '待空间订购' : '未开通';
      return !personal && project.canEdit ? <Checkbox aria-label={'开通 ' + name} checked={Boolean(permission)}
        disabled={saving || !service && !permission} onChange={event => update(id,event.target.checked ? {rpm:null,tpm:null} : null)}>{label}</Checkbox> : label;
    } },
    ...['rpm','tpm'].map(key => ({
      title:key.toUpperCase(), render:(_, {id,name,permission,service}) =>
        project.canEdit && permission && service && (key === 'rpm' || ['text','multimodal','embedding','rerank'].includes(service.type))
          ? <Input className="project-limit" aria-label={name + ' ' + key.toUpperCase()} type="number" min="1" step="1" placeholder="不限"
              disabled={saving} value={permission[key] ?? ''} onChange={value => update(id,{...permission,[key]:value})} />
          : permission?.[key] ?? (permission ? '不限' : '—'),
    })),
    { title:'操作', render:(_, {id,service}) => onExperience && project.status === '正常' && service?.callable &&
      (!(service.internal && service.independentService) || service.tasks?.length) && saved.some(item => item.modelId === id)
      ? <Button theme="borderless" onClick={() => onExperience(service)}>在线体验</Button> : '—' },
  ];
  return <form className="project-panel" aria-label="模型权限" onSubmit={submit}>
    {personal && <p className="project-muted">模型范围随个人空间的订购和授权生效。</p>}
    {project.canEdit && <div className="project-controls">
      <Button htmlType="submit" theme="solid" disabled={!draft || saving}>{personal ? '保存模型限流' : '保存模型权限'}</Button>
      {draft && <Button disabled={saving} onClick={() => { setDraft(null); setFeedback(null); }}>放弃修改</Button>}
    </div>}
    {feedback && <p className={feedback.error ? 'project-error' : undefined} role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>}
    <Table columns={columns} dataSource={models} rowKey="id" pagination={false} size="small" scroll={{x:580}}
      empty={ids.length ? '暂无已开通模型' : '当前空间暂无可开通的模型'} />
  </form>;
}

function ProjectAllocationLists({ models, plans, disabled, onModelChange }) {
  const [modelQuery, setModelQuery] = useState('');
  const [planQuery, setPlanQuery] = useState('');
  const { Checkbox, Input } = useProjectControls();
  const match = (label, query) => label.toLowerCase().includes(query.trim().toLowerCase());
  const matchingModels = models.filter(row => match(row.name, modelQuery) || match(row.service?.modelId || '', modelQuery));
  const matchingPlans = plans.filter(plan => match(plan.product?.name || 'Token Plan', planQuery));
  return <div className="xa26-allocation-columns">
    <section aria-label="模型">
      <div className="xa26-allocation-heading"><h3>模型</h3>
        <span aria-live="polite">已选 {models.filter(model => model.permission).length} / {models.length}</span></div>
      <Input value={modelQuery} onChange={setModelQuery} aria-label="搜索模型" placeholder="搜索模型" showClear suffix={<Search size={15} />} />
      <div className="xa26-allocation-list">
        {matchingModels.map(({ id, name, service, permission }) => <Checkbox key={id} checked={Boolean(permission)}
          aria-label={'开通 ' + name} disabled={disabled || !service && !permission}
          onChange={event => onModelChange(id, event.target.checked)}>
          <span className="xa26-allocation-model-copy"><strong>{name}</strong><small>{service?.modelId || '空间订购或授权不可用'}</small></span>
        </Checkbox>)}
        {!matchingModels.length && <p>暂无匹配的模型</p>}
      </div>
    </section>
    <section aria-label="Token Plan">
      <div className="xa26-allocation-heading"><h3>Token Plan</h3><span>当前项目 · {plans.length} 个</span></div>
      <Input value={planQuery} onChange={setPlanQuery} aria-label="搜索 Token Plan" placeholder="搜索 Token Plan" showClear suffix={<Search size={15} />} />
      <div className="xa26-allocation-list">
        {matchingPlans.map(plan => <div className="xa26-allocation-plan" key={plan.id}><strong>{plan.product?.name || 'Token Plan'}</strong>
          <small>{plan.expiresAt ? '有效期至 ' + projectTime(plan.expiresAt) : plan.status}</small></div>)}
        {!matchingPlans.length && <p>{plans.length ? '暂无匹配的 Token Plan' : '当前项目暂无 Token Plan'}</p>}
      </div>
    </section>
  </div>;
}

export function ProjectAllocationDialog({ tenant, project, onClose }) {
  const renderAllocation = useProjectDialogAria();
  const renderConfirm = useProjectDialogAria();
  const dirty = useRef(false);
  const busy = useRef(false);
  const [confirming, setConfirming] = useState(false);
  function requestClose() {
    if (busy.current) return;
    if (dirty.current) setConfirming(true);
    else onClose();
  }
  return <>
    <FrontModal visible title="分配资源" width={820} footer={null} maskClosable={false} motion={false} modalRender={renderAllocation}
      maskStyle={{ background:'rgba(31,31,33,.4)' }} className="project-modal xa26-project-overlay" onCancel={requestClose}>
      <ProjectModels tenant={tenant} project={project} dirtyRef={dirty} busyRef={busy} closeAllocation={onClose} onCancelAllocation={requestClose} />
    </FrontModal>
    <FrontModal visible={confirming} title="放弃未保存的分配？" width={360} okText="放弃修改" cancelText="继续编辑" modalRender={renderConfirm}
      className="xa26-project-overlay xa27-project-confirm" maskStyle={{ background:'rgba(31,31,33,.4)' }}
      okButtonProps={{ 'aria-label':'放弃修改' }} cancelButtonProps={{ 'aria-label':'继续编辑' }}
      onOk={onClose} onCancel={() => setConfirming(false)} />
  </>;
}

export const projectLifecycle = {
  exit:{label:'退出项目',type:'exit',input:{},detail:'退出后失去本项目的成员权限，企业成员关系和历史调用保留。'},
  start:{label:'启用项目',type:'status',input:{status:'正常'},detail:'项目将恢复接收通过权限与额度校验的调用。'},
  delete:{label:'删除项目',type:'status',input:{status:'已删除'},detail:'项目将停止调用，历史用量和审计保留。此操作不可撤销。'},
};

export function ProjectLifecycleDialog({ tenant, project, intent, onClose, onDone }) {
  const { Modal } = useProjectControls();
  const xa26 = useContext(TenantXa26Context);
  const modalRender = useProjectDialogAria(xa26);
  const [options] = useState(() => saveOptions(tenant));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const action = projectLifecycle[intent];
  const canExit = project.canManage && tenant.projectMembers[project.id]?.some(row=>row.self && row.role);
  if (!action || tenant.identity.spaceId==='personal' || project.status==='已删除' ||
    !(intent==='exit' ? canExit : tenant.canCreateProject)) return null;
  async function confirm() {
    if (saving) return;
    setSaving(true);
    try {
      await tenant.updateProject(project.id,action.type,action.input,options);
      onDone();
    } catch(issue) { setError(issue.message); }
    finally { setSaving(false); }
  }
  return <Modal visible title={action.label} maskClosable={false} closable={!saving} closeOnEsc={!saving} modalRender={modalRender}
    onCancel={onClose} onOk={confirm} confirmLoading={saving} okText={'确认'+action.label}
    width={xa26 ? 480 : undefined} className={xa26 ? 'xa26-project-overlay xa27-project-confirm' : undefined}
    maskStyle={xa26 ? { background:'rgba(31,31,33,.4)' } : undefined}
    okButtonProps={{type:intent==='delete' ? 'danger' : 'primary', ...(xa26 && {'aria-label':'确认'+action.label})}}
    cancelButtonProps={{disabled:saving, ...(xa26 && {'aria-label':'取消'})}}>
    <p>「{project.name}」 · {action.detail}</p>
    {error && <p className="project-error" role="alert">{error}</p>}
  </Modal>;
}

export function ProjectTokenBudget({ tenant, project, renderSummary }) {
  const { Button, Input, Modal, Select } = useProjectControls();
  const xa26 = useContext(TenantXa26Context);
  const modalRender = useProjectDialogAria(xa26);
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const budget = project.tokenBudget;
  const used = tenant.projectBudgets[project.id]?.tokens;
  const period = budget?.period ?? 'total';
  const canSetBudget = project.canManage && project.status !== '已删除';
  const fields = [
    ['Token 预算', budget?.limit ? millionTokens(budget.limit) + ' 百万 Tokens' : '不限'],
    ['预算周期', PROJECT_BUDGET_PERIODS[period]],
    ...(budget?.limit && used != null ? [['本周期已用', millionTokens(used) + ' 百万 Tokens']] : []),
    ['TPM', budget?.tpm ? budget.tpm.toLocaleString('zh-CN') + ' Tokens/分钟' : '不限'],
    ['RPM', budget?.rpm ? budget.rpm.toLocaleString('zh-CN') + ' 次/分钟' : '不限'],
    ['每日批处理 Token 限额', budget?.dailyBatchLimit ? millionTokens(budget.dailyBatchLimit) + ' 百万 Tokens' : '不限'],
  ];
  function edit() {
    setError('');
    setSaved(false);
    setDraft({
      options:saveOptions(tenant),
      values:{ limit:millionTokens(budget?.limit), period, tpm:String(budget?.tpm ?? ''),
        rpm:String(budget?.rpm ?? ''), dailyBatchLimit:millionTokens(budget?.dailyBatchLimit) },
    });
  }
  function change(key, value) {
    setDraft(previous => ({ ...previous, values:{ ...previous.values, [key]:value } }));
  }
  async function save(event) {
    event.preventDefault();
    if (!draft || saving) return;
    setSaving(true);
    setError('');
    try {
      await tenant.updateProject(project.id, 'tokenBudget', draft.values, draft.options);
      setDraft(null);
      setSaved(true);
    } catch (issue) { setError(issue.message); }
    finally { setSaving(false); }
  }
  function limitInput(key, label, inputMode, placeholder = '不限') {
    return <label>{label}
      <Input aria-label={label} inputMode={inputMode} placeholder={placeholder} value={draft.values[key]}
        disabled={saving} onChange={value => change(key, value)} />
    </label>;
  }
  const feedback = saved && <p role="status" className={renderSummary ? 'sr-only' : undefined}>项目额度已保存</p>;
  const budgetPeriod = draft && <label><span id="project-budget-period-label">预算周期</span>
    <Select aria-labelledby="project-budget-period-label" value={draft.values.period} optionList={budgetPeriods} disabled={saving}
      onChange={value => change('period', value)} />
  </label>;
  const rateLimits = draft && <section aria-labelledby="project-budget-rate">
          <h3 id="project-budget-rate">速率限制</h3>
          <div className="project-budget-fields">
            {limitInput('tpm', 'TPM（Tokens/分钟）', 'numeric')}
            {limitInput('rpm', 'RPM（次/分钟）', 'numeric')}
            <div className="project-budget-batch">
              {limitInput('dailyBatchLimit', '每日批处理 Token 限额（百万 Tokens）', 'decimal')}
              <p className="project-muted">批处理接入后生效</p>
            </div>
          </div>
        </section>;
  const editor = <Modal visible={Boolean(draft)} title={renderSummary || xa26 ? '编辑项目预算' : '设置额度'} width={renderSummary || xa26 ? 520 : 452} footer={null} modalRender={modalRender}
      className={renderSummary || xa26 ? 'project-modal xa26-project-overlay xa26-budget-overlay' : 'project-modal'}
      maskStyle={xa26 ? { background:'rgba(31,31,33,.4)' } : renderSummary ? { background:'rgba(0,0,0,.2)' } : undefined}
      maskClosable={false} closable={!saving} closeOnEsc={!saving} onCancel={() => setDraft(null)}>
      {draft && <form className="project-form project-budget-form" onSubmit={save}>
        {xa26 ? <>
          <dl className="xa27-project-budget-facts">
            <div><dt>本周期已用</dt><dd>{used == null ? '—' : `${millionTokens(used)} 百万 Tokens`}</dd></div>
            <div><dt>{PROJECT_BUDGET_PERIODS[period]}预算</dt><dd>{budget?.limit ? `${millionTokens(budget.limit)} 百万 Tokens` : '不限额'}</dd></div>
            <div><dt>当前状态</dt><dd>{budget?.limit ? '已开启' : '未开启'}</dd></div>
          </dl>
          {limitInput('limit', '预算（百万 Tokens）', 'decimal', '留空表示不限额')}
          <details className="xa27-project-budget-options"><summary>高级设置</summary>{budgetPeriod}{rateLimits}</details>
        </> : <>
          <label>当前项目<Input aria-label="当前项目名称" readonly value={project.name} /></label>
          <section aria-labelledby="project-budget-limit">
            <h3 id="project-budget-limit">预算</h3>
            <div className="project-budget-fields">
              {limitInput('limit', '预算（百万 Tokens）', 'decimal', '如 10，留空不限')}
              {budgetPeriod}
            </div>
          </section>
          {rateLimits}
        </>}
        {error && <p className="project-error" role="alert">{error}</p>}
        <div className="project-dialog-actions">
          <Button disabled={saving} type={renderSummary ? 'tertiary' : undefined} theme={renderSummary ? 'outline' : undefined} onClick={() => setDraft(null)}>取消</Button>
          <Button htmlType="submit" theme="solid" loading={saving}>{renderSummary || xa26 ? '保存预算' : '确认'}</Button>
        </div>
      </form>}
    </Modal>;
  if (renderSummary) return <>{renderSummary(canSetBudget ? edit : undefined)}{feedback}{editor}</>;
  return <section className="project-panel" aria-label="项目预算">
    <div className="project-controls project-panel-heading">
      <h2>项目预算</h2>
      {canSetBudget && <Button theme="solid" onClick={edit}>设置额度</Button>}
    </div>
    <dl className="project-facts">{fields.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    {feedback}{editor}
  </section>;
}

export function ProjectSettings({ tenant, project, mode = 'personal', showAudit = true }) {
  const { Button, Checkbox, Input, Modal, Table } = useProjectControls();
  const xa26 = useContext(TenantXa26Context);
  const modalRender = useProjectDialogAria(xa26);
  const editable = project.canManage && project.status !== '已删除';
  const editingDetails = mode === 'details';
  const fields = mode === 'personal' || editingDetails;
  const budget = mode === 'personal';
  const logs = mode === 'personal' || mode === 'logs';
  const title = {details:'项目信息',logs:'日志留存',personal:'项目设置'}[mode];
  const config = {
    name:project.name, description:project.description || '',
    amount:budgetValue(project.spendBudget?.amountMicros), warnAt:project.spendBudget?.warnAt ?? 80,
    stop:project.spendBudget?.stop === true, retainContent:project.retainContent === true,
  };
  const [draft, setDraft] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [saving, setSaving] = useState(false);
  async function save() {
    if (saving) return;
    setSaving(true);
    try {
      await tenant.updateProject(project.id,'settings',draft.values,draft.options);
      setDraft(null);
      if (!editingDetails) setFeedback({ text:xa26 && mode === 'logs' ? '日志设置已保存' : '项目配置已更新' });
    } catch (error) { setFeedback({ error:true, text:error.message }); }
    finally { setSaving(false); }
  }
  function cancel() {
    if (saving) return;
    setDraft(null);
    setFeedback(null);
  }
  function edit() {
    setFeedback(null);
    setDraft({ values:config, options:saveOptions(tenant) });
  }
  const audits = tenant.projectAudits.filter(row => row.projectId === project.id);
  const auditColumns = [
    {title:'时间',dataIndex:'createdAt',render:projectTime},
    {title:'操作人',dataIndex:'actor'},
    {title:'操作',dataIndex:'action'},
    {title:'对象 ID',dataIndex:'objectId'},
    {title:'结果',dataIndex:'result'},
  ];
  const message = feedback && <p className={feedback.error ? 'project-error' : undefined} role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>;
  if (xa26 && mode === 'logs') return <section className="project-panel xa27-project-logs" aria-label="日志留存">
    <form onSubmit={event => { event.preventDefault(); if (draft) void save(); }}>
      <div className="xa27-project-switch-row">
        <div><h3 id="xa27-project-log-capture">调用 Prompt 等全文采集</h3>
          <p id="xa27-project-log-description">默认仅记录元数据。开启后，记录新请求的输入和输出，正文仅向具有查看权限的人员展示。</p></div>
        <FrontSwitch aria-labelledby="xa27-project-log-capture" aria-describedby="xa27-project-log-description" checked={(draft?.values ?? config).retainContent}
          disabled={!editable || saving} onChange={retainContent => {
            setFeedback(null);
            setDraft(previous => ({ values:{ ...(previous?.values ?? config), retainContent }, options:previous?.options ?? saveOptions(tenant) }));
          }} />
      </div>
      {editable && <div className="project-dialog-actions"><Button htmlType="submit" theme="solid" loading={saving} disabled={!draft}>保存日志设置</Button></div>}
      {message}
    </form>
  </section>;
  const form = draft && <form className="project-form project-settings-form" onSubmit={event => { event.preventDefault(); save(); }}>
        {fields && <ProjectFields tenant={tenant} value={draft.values} xa26={xa26} setValue={values => setDraft({ ...draft, values })} />}
        {budget && <><div className="project-fields">
          <label>累计消费预算（人民币）<Input inputMode="decimal" value={draft.values.amount} placeholder="留空表示不限"
            onChange={amount => setDraft({ ...draft, values:{ ...draft.values, amount } })} /></label>
          <label>预算预警阈值（%）<Input type="number" min="1" max="100" value={draft.values.warnAt} disabled={!draft.values.amount}
            onChange={warnAt => setDraft({ ...draft, values:{ ...draft.values, warnAt } })} /></label>
        </div>
        <Checkbox checked={draft.values.stop} disabled={!draft.values.amount}
          onChange={event => setDraft({ ...draft, values:{ ...draft.values, stop:event.target.checked } })} >达到预算上限时停止按量调用</Checkbox></>}
        {logs && <><Checkbox checked={draft.values.retainContent}
          onChange={event => setDraft({ ...draft, values:{ ...draft.values, retainContent:event.target.checked } })} >记录新请求的输入输出</Checkbox>
        {draft.values.retainContent && <p className="project-muted">输入输出仅向项目管理员展示。</p>}</>}
        <div className="project-controls"><Button htmlType="submit" theme="solid" disabled={saving}>保存{title}</Button>
          <Button disabled={saving} onClick={cancel}>取消</Button></div>
      </form>;
  if (editingDetails) return <>
    <Button theme="outline" onClick={edit}>编辑项目</Button>
    <Modal visible={Boolean(draft)} title="编辑项目" footer={null} maskClosable={false} modalRender={modalRender}
      closable={!saving} closeOnEsc={!saving} onCancel={cancel} width={xa26 ? 510 : undefined}
      maskStyle={xa26 ? { background:'rgba(31,31,33,.4)' } : undefined}
      className={xa26 ? 'project-modal xa26-project-overlay xa27-project-edit' : 'project-modal'}>
      {form}
      {message}
    </Modal>
  </>;
  return <>
    {mode !== 'audit' && <section className="project-panel" aria-label={title}>
      {form || <>
        <dl className="project-facts">
          {budget && <>
            <div><dt>累计消费预算</dt><dd>{config.amount ? projectMoney(Number(config.amount)) : '不限'}</dd></div>
            <div><dt>预算处理</dt><dd>{config.amount ? `${config.warnAt}% 预警 · ${config.stop ? '超限停服' : '仅预警'}` : '—'}</dd></div>
          </>}
          {logs && <div><dt>调用日志</dt><dd>{config.retainContent ? '记录输入输出及元数据' : '仅记录元数据'}</dd></div>}
        </dl>
        {editable && <div className="project-controls project-lifecycle">
            <Button onClick={edit}>编辑{title}</Button>
        </div>}
      </>}
      {message}
    </section>}
    {showAudit && project.canManage && (mode === 'personal' || mode === 'audit') && <section className="project-panel" aria-label="项目操作记录">
      <h2>项目操作记录</h2>
      <Table columns={auditColumns} dataSource={audits.slice(0,30)} rowKey="id" pagination={false} size="small"
        scroll={{x:500}} empty="暂无项目操作记录" />
    </section>}
  </>;
}
