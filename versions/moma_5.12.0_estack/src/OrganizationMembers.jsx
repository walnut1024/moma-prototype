import { displayLabel } from './display-label.mjs';
import { ChannelLanguageContext } from './components/admin-ui-context';
import { resourceId } from './resource-id.mjs';
import { DEFAULT_PAGE_SIZE, FilterPagination, PAGE_SIZES } from "./components/FilterControls";
import { displayBusinessCopy } from './display-copy.mjs';
import { useContext, useEffect, useId, useState } from "react";
import { ChevronDown, ChevronRight, Folder, FolderPlus, Layers3, MoreHorizontal, Network, Plus, Search, ShieldCheck, UserPlus, Users, UsersRound } from "lucide-react";
import {
  Button as FrontButton, Checkbox as FrontCheckbox, Dropdown, Input as FrontInput, Select as FrontSelect,
  Table as FrontTable, Tabs as FrontTabs, Tag as FrontTag, TextArea as FrontTextArea,
} from '@douyinfe/semi-ui';
import {
  Button as AdminButton, Checkbox as AdminCheckbox, Input as AdminInput, Select as AdminSelect,
  Pagination as AdminPagination, Table as AdminTable, Tabs as AdminTabs, Tag as AdminTag, TextArea as AdminTextArea, Toast as AdminToast,
} from './admin-v2/xa24/HaloUI.jsx';
import { AdminModal, AdminSideSheet } from './admin-v2/AdminOverlay';
import { approvalSubmissionHandled } from './admin-v2/admin-client.mjs';
import AdminActionMenu from './admin-v2/AdminActionMenu';
import { changeOrganization, departmentParentChoices, departmentPath, descendantIds, existingMemberRoles, roles, statuses } from "./organization-data.mjs";
import { maskMemberPhone, displayMemberAccount } from "./organization-data.mjs";
import { applyMemberBatch } from "./organization-import.mjs";
import OrganizationMemberBatch from "./OrganizationMemberBatch";
import scopeIcon from './admin-v2/xa29-organization/filter.svg';
import departmentIcon from './admin-v2/xa29-organization/folder.svg';
import memberIcon from './admin-v2/xa29-organization/user.svg';
import "./organization-members.css";

function Choice({ admin, label, value, onChange, options, disabled = false, required, placeholder, filter, multiple, showClear, showRequired }) {
  const Select = admin ? AdminSelect : FrontSelect;
  const labelId = useId();
  return <div className="org-field"><span id={labelId}>{label}{showRequired && <b aria-hidden="true"> *</b>}</span>
    <Select aria-labelledby={labelId} aria-required={required} placeholder={placeholder}
      value={value} onChange={onChange} optionList={options} disabled={disabled} filter={filter} multiple={multiple} showClear={showClear} />
  </div>;
}

function memberRoleLabel(role) {
  return role === '企业管理员' ? '单位管理员' : role;
}

function AdminOrganizationMemberBatch({ accounts, initialDepartment, departmentOptions, onAdd, onClose, referenceView, organizationName }) {
  const english = useContext(ChannelLanguageContext);
  const labelId = useId();
  const [userIds, setUserIds] = useState([]);
  const [departmentId, setDepartmentId] = useState(initialDepartment);
  const [role, setRole] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [openPicker, setOpenPicker] = useState(false);
  const close = () => {
    if (saving || userIds.length && !window.confirm('退出后将丢弃本次选择，确认取消？')) return;
    onClose();
  };
  const add = async () => {
    if (saving || !userIds.length) return;
    if (!departmentOptions.some(option => option.value === departmentId)) {
      setError(referenceView ? '请选择部门' : '请选择主部门');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onAdd(userIds, departmentId, role || '普通成员');
      onClose();
    } catch (err) {
      if (err.approval) onClose();
      else if (!approvalSubmissionHandled(err)) setError(err.message);
    } finally {
      setSaving(false);
    }
  };
  const options = accounts.map(({ id, name, login }) => ({ value:id, label:name ? displayLabel(name, login, english) : login }));
  const MemberOverlay = referenceView ? AdminSideSheet : AdminModal;
  return <MemberOverlay visible title={referenceView ? '新增成员' : '批量添加成员'}
    className={`org-dialog org-existing-account-batch${referenceView ? ' org-reference-member-drawer' : ''}`}
    width={referenceView ? 'min(680px, 100vw)' : 'min(560px, calc(100vw - 24px))'}
    onCancel={close} onOk={add} okText="添加" okButtonProps={{ disabled:saving || !userIds.length }}
    cancelButtonProps={{ disabled:saving }} closable={!saving} closeOnEsc={!saving && !openPicker} confirmLoading={saving}>
    <div className="org-form">
      {referenceView && <div className="org-field"><span>所属组织</span><div className="org-drawer-organization">{organizationName}</div></div>}
      <div className="org-field">
        <span id={labelId}>{referenceView ? '选择成员' : '已有平台账号'}{referenceView && <b aria-hidden="true"> *</b>}</span>
        <AdminSelect multiple filter showClear maxTagCount={3} showRestTagsPopover aria-labelledby={labelId} aria-required
          disabled={saving} placeholder="搜索姓名或登录账号" inputProps={{ 'aria-label':'搜索姓名或登录账号' }}
          emptyContent={<span role="status">没有可添加的账号</span>} value={userIds} optionList={options}
          onDropdownVisibleChange={setOpenPicker} onChange={next => { setUserIds(next ?? []); setError(''); }}/>
      </div>
      <Choice admin required showRequired={referenceView} filter={referenceView} label={referenceView ? '所属部门' : '主部门'} placeholder={referenceView ? '请选择部门' : '请选择主部门'} disabled={saving} value={departmentId} options={departmentOptions}
        onChange={next => { setDepartmentId(next); setError(''); if (!existingMemberRoles(next).includes(role)) setRole(''); }}/>
      {referenceView && <Choice admin label="管理角色" placeholder="选填，默认普通成员" disabled={saving}
        value={role} options={existingMemberRoles(departmentId).map(value => ({ value, label: memberRoleLabel(value) }))} onChange={setRole}/>}
      {referenceView && role === '企业管理员' && <p className="org-hint">
        添加为单位管理员后，成员归到一级部门「{departmentOptions.find(option => option.value === departmentId)?.label}」。
      </p>}
    </div>
    {error && <p className="org-form-error" role="alert">{error}</p>}
  </MemberOverlay>;
}

function RoleFields({ admin, form, setForm, departments }) {
  const Checkbox = admin ? AdminCheckbox : FrontCheckbox;
  return <>
    <Choice admin={admin} label="管理角色" value={form.role} onChange={role => setForm({ ...form, role, scopeId: form.scopeId || (form.departmentId !== "unassigned" ? form.departmentId : "root") })} options={roles.map(role => ({ value: role, label: role }))} />
    <p className="org-hint">{({ 企业管理员: "管理企业全部部门、成员及平台配置。", 部门管理员: "在指定部门范围内管理组织与成员。", 普通成员: "使用已授权的项目与模型服务。", 财务审计: "查看企业用量与费用，不管理组织及成员。" })[form.role]}</p>
    {form.role === "部门管理员" && <>
      <Choice admin={admin} label="管理范围" value={form.scopeId || "root"} onChange={scopeId => setForm({ ...form, scopeId })} options={departments.map(d => ({ value: d.id, label: departmentPath(departments, d.id) }))} />
      <Checkbox className="org-check" checked={!!form.includeChildren} onChange={({target}) => setForm({ ...form, includeChildren: target.checked })}>包含该部门的子部门</Checkbox>
      <p className="org-hint">主部门用于组织归属；管理范围单独配置，移动主部门不会自动改变管理范围。</p>
    </>}
  </>;
}

export default function OrganizationMembers({ tenant, admin, organizationView = false }) {
  const english = useContext(ChannelLanguageContext);
  const Button = admin ? AdminButton : FrontButton;
  const Checkbox = admin ? AdminCheckbox : FrontCheckbox;
  const Input = admin ? AdminInput : FrontInput;
  const Table = admin ? AdminTable : FrontTable;
  const Tabs = admin ? AdminTabs : FrontTabs;
  const Tag = admin ? AdminTag : FrontTag;
  const TextArea = admin ? AdminTextArea : FrontTextArea;
  const referenceView = admin && organizationView;
  const canManage = tenant.canManageOrganization ?? tenant.canManage;
  const departmentOnly = canManage && !tenant.canManage;
  const canEditMember = member => canManage && (!departmentOnly || member.role === '普通成员');
  const platformAccounts=tenant.organization.platformAccounts || [];
  const [data,setData]=useState(tenant.organization);
  useEffect(()=>setData(tenant.organization),[tenant.revision,tenant.identity?.key]);
  const storageError=!!tenant.error;
  const [departmentSelection, setSelectedDepartment] = useState("all");
  const selectedDepartment = admin && departmentSelection === "unassigned" ? "all" : departmentSelection;
  const [treeQuery, setTreeQuery] = useState("");
  const [collapsed, setCollapsed] = useState([]);
  const [includeChildren, setIncludeChildren] = useState(true);
  const [filters, setFilters] = useState({ query: "", role: "all", status: "all" });
  const [applied, setApplied] = useState(filters);
  const [selectedMembers, setSelectedMembers] = useState([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(referenceView ? 20 : DEFAULT_PAGE_SIZE);
  const [modal, setModal] = useState(null);
  const [draftRevision,setDraftRevision]=useState(null);
  const [form, setForm] = useState({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [inviteMode, setInviteMode] = useState("existing");
  const [batchOpen, setBatchOpen] = useState(false);
  const [inviteLink,setInviteLink]=useState(''),[inviteError,setInviteError]=useState('');
  const notify = message => referenceView ? AdminToast.success(message) : setNotice(message);
  const { departments: storedDepartments, members } = data;
  const departments = storedDepartments.map(item => ({ ...item, name: displayBusinessCopy(item.name), description: displayBusinessCopy(item.description) }));
  const department = departments.find(d => d.id === selectedDepartment);
  const title = department?.name || (selectedDepartment === "unassigned" ? "未分配部门" : selectedDepartment === "admins" ? "企业管理员" : "全部成员");
  const scopedIds = includeChildren ? descendantIds(departments, selectedDepartment) : new Set([selectedDepartment]);
  const scopedMembers = members.filter(m => selectedDepartment === "all" || (selectedDepartment === "admins" ? m.role === "企业管理员" : scopedIds.has(m.departmentId)));
  const activeFilters = referenceView ? filters : applied;
  const filtered = scopedMembers.filter(m =>
    (!activeFilters.query || `${m.name} ${m.phone || ""} ${m.account}`.toLowerCase().includes(activeFilters.query.trim().toLowerCase())) &&
    (activeFilters.role === "all" || m.role === activeFilters.role) && (activeFilters.status === "all" || m.status === activeFilters.status));
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const visible = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const checked = members.filter(m => selectedMembers.includes(m.id));
  const selectableDepartments = admin ? departments.filter(d => d.status !== '停用') : departments;
  const departmentOptions = [
    ...(!admin && !departmentOnly ? [{ value: 'unassigned', label: '未分配部门' }] : []),
    ...selectableDepartments.map(d => ({ value: d.id, label: departmentPath(departments, d.id) })),
  ];
  const defaultDepartment = admin
    ? (selectableDepartments.find(d => d.id === department?.id) ?? selectableDepartments.find(d => d.id === 'root'))?.id
    : department?.id || (departmentOnly ? departments[0]?.id : 'unassigned');
  const missingAdminDepartment = admin && !departmentOptions.some(option => option.value === form.departmentId);
  const editingWithoutPhone = admin && modal?.type === 'member' && !modal.isNew &&
    !members.find(member => member.id === form.id)?.phone;
  const selectDepartment = id => { setSelectedDepartment(id); setSelectedMembers([]); setPage(1); };
  const open = (nextModal, nextForm = {}) => { if(nextModal.type!=='detail'&&!canManage){setError('只有企业管理员可以维护组织成员');return;} setDraftRevision(tenant.revision); setModal(nextModal); setForm(nextForm); setError(""); };
  const close = () => { setModal(null); setDraftRevision(null); setError(""); };
  const commit = async (action, success) => {
    if (saving) return false;
    setSaving(true);
    try {
      const next=changeOrganization({ ...data, projects:tenant.projects }, {...action,logId:resourceId('audit-event')});
      await tenant.command('organization', next, draftRevision ?? tenant.revision);setData(next);
      setSelectedMembers([]); notify(success); close(); return true;
    } catch (e) {
      if (admin && e.approval) { setSelectedMembers([]); close(); }
      else if (!admin || !approvalSubmissionHandled(e)) setError(e.message);
      return false;
    }
    finally { setSaving(false); }
  };
  const canAddSubdepartment = !referenceView || departmentParentChoices(departments, null).some(row => row.id === department?.id);
  const newDepartment = parentId => open({ type: "department", title: "新建部门" }, {
    id: resourceId('department'), name: "", parentId: parentId || (canAddSubdepartment ? department?.id : null) || "root",
    ownerId: "none", description: "", grantAdmin: false, ...(referenceView && { administratorIds: [] }),
  });
  const departmentAdministrators = id => members.filter(member => member.role === '部门管理员' && member.scopeId === id);
  const editDepartment = d => open({ type: "department", title: referenceView ? "部门编辑" : "部门设置" }, {
    ...d, ownerId: d.ownerId || "none", grantAdmin: false,
    ...(referenceView && { administratorIds: departmentAdministrators(d.id).map(member => member.id) }),
  });
  const addMember = () => {
    setInviteMode("existing");
    open({ type: "member", title: "添加成员", isNew: true }, { id: resourceId('membership'), name: "", phone: "", account: "", departmentId: defaultDepartment, role: "普通成员", scopeId: department?.id || "root", includeChildren: true, status: "已加入", source: "平台账号" });
  };
  const confirm = (title, description, action, success) => open({ type: "confirm", title, description, action, success });
  const move = ids => open({ type: "move", title: "移动部门", ids }, { departmentId: defaultDepartment });
  const roleScope = m => m.role === "部门管理员" ? `${departmentPath(departments, m.scopeId)}${m.includeChildren ? "（含子部门）" : "（仅本部门）"}` : m.role === "普通成员" ? "按项目授权" : "全企业";
  const submit = async e => {
    e.preventDefault();
    if ((modal.type === 'member' || modal.type === 'move') && missingAdminDepartment) {
      setError(referenceView ? '请选择部门' : modal.type === 'move' ? '请选择目标部门' : '请选择主部门');
      return;
    }
    if (modal.type === "department") {
      const { grantAdmin, administratorIds, ...draft } = form;
      if (await commit({ type: "department.save", department: { ...draft, ownerId: draft.ownerId === "none" ? null : draft.ownerId }, grantAdmin, administratorIds }, "部门已保存")) selectDepartment(draft.id);
    } else if (modal.type === 'member' && referenceView) {
      commit({ type:'member.move', ids:[form.id], departmentId:form.departmentId, clearDepartmentAdmin:true }, '成员信息已保存');
    } else if (modal.type === "member") {
      commit({ type: "member.save", allowUnchangedMissingPhone:editingWithoutPhone, member: { ...form, status: modal.isNew ? inviteMode === "invite" ? "待加入" : "已加入" : form.status, source: modal.isNew ? inviteMode === "invite" ? "邀请加入" : "平台账号" : form.source } }, modal.isNew && inviteMode === "invite" ? "邀请已创建，成员状态为待加入" : "成员信息已保存");
    } else if (modal.type === "move") commit({ type: "member.move", ids: modal.ids, departmentId: form.departmentId }, "成员主部门已更新，管理范围保持原设置");
  };
  const shareInvite=async member=>{
    setInviteError('');
    try{
      const invite=await tenant.inviteMember(member.id);
      const url=new URL(location.href);
      url.search='';
      url.hash='/auth/invite?'+new URLSearchParams({token:invite.token});
      setInviteLink(url.href);
    }catch(error){setInviteError(error.message);}
  };
  const tree = id => {
    const node=departments.find(d=>d.id===id);
    if(!node)return null;
    const children = departments.filter(d => d.parentId === id);
    const ids = descendantIds(departments, id);
    if (treeQuery && !departments.some(d => ids.has(d.id) && d.name.includes(treeQuery.trim()))) return null;
    const expanded = treeQuery || !collapsed.includes(id);
    const count = members.filter(m => ids.has(m.departmentId)).length;
    const Icon = referenceView ? id === "root" ? Users : Folder : id === "root" ? Network : children.length ? Layers3 : UsersRound;
    return <div key={id} className="org-branch">
      <div className={`org-tree-row ${id === "root" ? "org-root" : ""} ${children.length ? "org-parent" : ""} ${selectedDepartment === id ? "is-selected" : ""}`}>
        <Button type="tertiary" theme="borderless" className="org-tree-select" aria-label={`查看部门：${node.name}`} aria-current={selectedDepartment === id ? "true" : undefined} onClick={() => selectDepartment(id)} title={departmentPath(departments, id)}><Icon aria-hidden="true" /><span>{node.name}</span><small title="本部门及子部门成员数，含待加入成员">{count}</small></Button>
        {children.length > 0 && <Button theme="borderless" type="tertiary" size="small" disabled={Boolean(treeQuery)} className="org-expand" aria-label={`${expanded ? "收起" : "展开"}${node.name}`} aria-expanded={!!expanded} onClick={() => setCollapsed(collapsed.includes(id) ? collapsed.filter(i => i !== id) : [...collapsed, id])}>{expanded ? <ChevronDown /> : <ChevronRight />}</Button>}
        {!admin && id !== "root" && tenant.canManage && <Dropdown trigger="click" clickToHide menu={[
          { node: 'item', name: '新建子部门', onClick: () => newDepartment(id) },
          { node: 'item', name: '部门设置', onClick: () => editDepartment(node) },
        ]}><Button size="small" theme="borderless" type="tertiary" className="org-tree-more" aria-label={node.name + '操作'} icon={<MoreHorizontal size={14}/>}/></Dropdown>}
      </div>
      {expanded && children.length > 0 && <div className="org-children" role="group" aria-label={`${node.name}的子部门`}>{children.map(child => tree(child.id))}</div>}
    </div>;
  };

  const roleLabel = role => referenceView ? memberRoleLabel(role) : role;
  const roleOptions = [...(!referenceView ? [{ value: 'all', label: '全部角色' }] : []),
    ...(referenceView ? ['普通成员', ...(members.some(member => member.role === '部门管理员') ? ['部门管理员'] : []), '企业管理员'] : roles)
      .map(role => ({ value: role, label: roleLabel(role) }))];
  const departmentAdministratorOptions = members.filter(member => member.status === '已加入' &&
    (form.administratorIds?.includes(member.id) || member.departmentId !== 'root' && departments.some(row => row.id === member.departmentId) &&
      (member.role === '普通成员' || member.role === '部门管理员' && member.scopeId === form.id)))
    .map(member => ({ value: member.id, label: displayLabel(member.name, displayMemberAccount(member.account), english) }));
  const updateFilter = (key, value) => {
    setFilters(current => ({ ...current, [key]: value }));
    if (referenceView) setPage(1);
  };
  const resetFilters = () => {
    const reset = { query: '', status: 'all', role: 'all' };
    setFilters(reset);
    setApplied(reset);
    setPage(1);
    setSelectedMembers([]);
  };

  const closeInvite = () => { setInviteLink(''); setInviteError(''); };
  const copyInvite = async () => {
    try { await navigator.clipboard.writeText(inviteLink); setNotice('邀请链接已复制'); closeInvite(); }
    catch { setInviteError('无法访问剪贴板，请手动复制链接'); }
  };

  const modalFooter = modal?.type === 'detail'
    ? <Button theme="solid" disabled={!canEditMember(modal.member)} onClick={() => open({ type: 'member', title: '编辑成员' }, { ...modal.member })}>编辑成员</Button>
    : <><Button theme="outline" disabled={saving} onClick={close}>取消</Button>
      {modal?.type === 'confirm' ? <Button theme="solid" loading={saving}
        type={['删除部门', '移除成员', '撤销邀请', '停用成员', '批量停用成员'].includes(modal.title) ? 'danger' : 'primary'}
        onClick={async () => { if (await commit(modal.action, modal.success) && modal.action.type === 'department.remove') selectDepartment('all'); }}>
        {referenceView && modal.action.type === 'member.remove' ? '确认移除' : '确认'}
      </Button>
        : <Button theme="solid" htmlType="submit" form="org-edit-form" loading={saving}>{modal?.isNew && inviteMode === 'invite' ? '创建邀请' : '保存'}</Button>}
    </>;
  const memberProjects = modal?.type==='detail' ? tenant.projects.flatMap(project => {
    const assignment = tenant.projectMembers?.[project.id]?.find(row=>row.id===modal.member.id);
    return assignment?.role ? [{id:project.id,name:project.name,role:assignment.role}] : [];
  }) : [];
  const modalContent = modal && <>
    {modal.type === 'confirm' && <p>{modal.description}</p>}
      <div className="org-dialog-body">
        {modal?.type === "department" && <form id="org-edit-form" onSubmit={submit} className="org-form">
          <label className="org-field"><span>部门名称 <b>*</b></span><Input aria-label="部门名称" placeholder="输入部门名称" maxLength={30} value={form.name} onChange={value => setForm({ ...form, name: value })} required /></label>
          <Choice admin={admin} filter={referenceView} label="上级部门" value={form.parentId} onChange={parentId => setForm({ ...form, parentId })}
            options={(referenceView ? departmentParentChoices(departments, form.id) : departments.filter(d => !descendantIds(departments, form.id).has(d.id)))
              .map(d => ({ value: d.id, label: departmentPath(departments, d.id) }))}/>
          {referenceView ? <Choice admin filter multiple showClear label="部门管理员" value={form.administratorIds}
            placeholder="请选择部门管理员" onChange={administratorIds => setForm({ ...form, administratorIds: administratorIds ?? [] })}
            options={departmentAdministratorOptions}/>
            : <>
              <Choice admin={admin} label="部门负责人" value={form.ownerId}
                onChange={ownerId => setForm({ ...form, ownerId, grantAdmin: false })}
                options={[{ value: "none", label: "暂不设置" }, ...members.filter(m => m.status === "已加入").map(m => ({ value: m.id, label: displayLabel(m.name, m.account, english) }))]}/>
              <Checkbox className="org-check" disabled={form.ownerId === "none"} checked={!!form.grantAdmin} onChange={({target}) => setForm({ ...form, grantAdmin: target.checked })}>同时授权负责人为部门管理员</Checkbox>
              <p className="org-hint">负责人是业务归属；勾选后授予该部门及子部门的管理范围。已有企业管理员保留企业角色。</p>
            </>}
          <label className="org-field"><span>部门描述</span><TextArea aria-label="部门描述" placeholder="说明部门职责（选填）" maxLength={200} value={form.description} onChange={value => setForm({ ...form, description: value })} /></label>
          {departments.some(d => d.id === form.id) && <div className="org-delete-department"><p>删除部门前，请先迁移成员、调整项目归属并处理子部门和相关管理范围。</p><Button htmlType="button" type="danger" theme="outline" onClick={() => confirm("删除部门", `确认删除“${form.name}”？`, { type: "department.remove", id: form.id }, "部门已删除")}>删除部门</Button></div>}
        </form>}
        {modal?.type === 'member' && referenceView && <form id="org-edit-form" onSubmit={submit} className="org-form">
          <p className="org-reference-member-identity">{displayLabel(form.name, displayMemberAccount(form.account), english)}</p>
          <Choice admin required showRequired filter label="所属部门" placeholder="请选择部门"
            value={missingAdminDepartment ? '' : form.departmentId} options={departmentOptions}
            onChange={departmentId => { setForm({ ...form, departmentId }); setError(''); }}/>
        </form>}
        {modal?.type === "member" && !referenceView && <form id="org-edit-form" onSubmit={submit} className="org-form">
          {modal.isNew && <Tabs activeKey={inviteMode} onChange={value => { setInviteMode(value); setForm({ ...form, name: "", phone: "", account: "" }); setError(""); }} tabList={[{ itemKey: 'existing', tab: '已有平台账号' }, { itemKey: 'invite', tab: '邀请新成员' }]}/>}
          {modal.isNew && inviteMode === "existing" ? <><Choice admin={admin} label="选择平台账号" value={form.account || "none"} onChange={account => { const identity = platformAccounts.find(a => a.account === account); if (identity) setForm({ ...form, ...identity, phone: identity.phone || "" }); }} options={[{ value: "none", label: "请选择已有平台账号" }, ...platformAccounts.filter(a => !members.some(m => m.account === a.account)).map(a => ({ value: a.account, label: displayLabel(a.name, a.account, english) }))]} /><p className="org-hint">选择已有平台账号，加入当前企业。</p></> : <><label className="org-field"><span>成员姓名 <b>*</b></span><Input aria-label="成员姓名" value={form.name} maxLength={30} required onChange={value => setForm({ ...form, name: value })} placeholder="输入成员姓名" /></label><label className="org-field"><span>{modal.isNew ? "邮箱（选填）" : "登录账号"}</span><Input aria-label={modal.isNew ? "成员邮箱" : "登录账号"} type={modal.isNew ? "email" : "text"} value={form.account} readonly={!modal.isNew} onChange={value => setForm({ ...form, account: value })} placeholder="选填，不填写时使用手机号作为账号" /></label>{modal.isNew && <p className="org-hint">创建后为“待加入”，可在列表中确认加入。</p>}</>}
          <label className="org-field"><span>手机号 {!editingWithoutPhone && <b>*</b>}</span><Input aria-label="手机号" type="tel" autoComplete="tel" required={!editingWithoutPhone} value={form.phone || ""} onChange={value => setForm({ ...form, phone: value })} placeholder="11 位大陆手机号或 +国家区号号码" /></label>
          {!editingWithoutPhone && <p className="org-hint">手机号用于识别成员，必须填写；列表和详情中脱敏展示。</p>}
          <Choice admin={admin} required={admin} label="主部门" placeholder={admin ? '请选择主部门' : undefined}
            value={missingAdminDepartment ? '' : form.departmentId} options={departmentOptions}
            onChange={departmentId => { setForm({ ...form, departmentId }); setError(''); }} />
          {!departmentOnly && <RoleFields admin={admin} form={form} setForm={setForm} departments={departments} />}
        </form>}
        {modal?.type === "move" && <form id="org-edit-form" onSubmit={submit} className="org-form">
          <p>将 {members.filter(m => modal.ids.includes(m.id)).map(m => m.name).join("、")} 的主部门调整为：</p>
          <Choice admin={admin} required={admin} label="目标部门" placeholder={admin ? '请选择目标部门' : undefined}
            value={missingAdminDepartment ? '' : form.departmentId} options={departmentOptions}
            onChange={departmentId => { setForm({ ...form, departmentId }); setError(''); }} />
          <p className="org-hint">管理角色与管理范围保持不变。此操作会保留操作记录。</p>
        </form>}
        {modal?.type === "detail" && <><div className="org-profile"><span className="org-avatar">{modal.member.name.slice(-2)}</span><div><strong>{modal.member.name}</strong><p>{displayMemberAccount(modal.member.account)}</p></div></div><dl className="org-detail">{[["手机号", maskMemberPhone(modal.member.phone)], ["成员 ID", modal.member.id], ["主部门", departmentPath(departments, modal.member.departmentId)], ["管理角色", modal.member.role], ["管理范围", roleScope(modal.member)], ["成员状态", modal.member.status], ["成员来源", modal.member.source], ["邀请时间", modal.member.invitedAt], ["加入时间", modal.member.joinedAt || "尚未加入"]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>{memberProjects.length>0 && <section aria-label="项目归属"><h3>项目归属</h3><ul>{memberProjects.map(row=><li key={row.id}>{displayLabel(row.name, row.role, english)}</li>)}</ul></section>}</>}

      </div>
      {error && <p className="org-form-error" role="alert">{error}</p>}
  </>;
  const centerModal = referenceView || modal?.type === 'confirm' || modal?.isNew;
  const batchAdd = () => { setDraftRevision(tenant.revision); setBatchOpen(true); };
  const closeBatch = () => { setBatchOpen(false); setDraftRevision(null); };
  const addExistingMembers = async (userIds, departmentId, role) => {
    await tenant.command('organization', { type:'addExistingMembers', userIds, departmentId, ...(referenceView && { role }) }, draftRevision ?? tenant.revision);
    setSelectedMembers([]); setPage(1); notify(`已添加 ${userIds.length} 位成员`);
  };
  const changePageSize = size => { setPageSize(size); setPage(1); setSelectedMembers([]); };

  return <div className={`org-page ${referenceView ? 'admin-members-workspace org-reference-workspace' : `front-members-workspace${admin ? ' admin-members-workspace' : ''}`}`}>
    {!canManage&&!tenant.error&&<p className="org-demo-note">当前身份可查看组织；成员和部门由企业管理员维护。</p>}
    {tenant.error&&<p role="alert">{tenant.error}</p>}
    {storageError && <div className="org-demo-note" role="alert"><strong>数据保存失败，本次修改无法保存，请稍后重试。</strong></div>}
    {notice && <div className="org-notice" role="status">{notice}<Button theme="borderless" type="tertiary" size="small" onClick={() => setNotice("")}>关闭</Button></div>}
    <div className="org-workspace">
      <aside className="org-directory" aria-label="部门导航">
        <div className="org-directory-group" role="group" aria-label="成员范围"><h3 className="org-directory-title">
          {referenceView && <img src={scopeIcon} alt=""/>}成员范围
        </h3>
        {[["all", "全部成员", members.length, Users],
          ...(!referenceView ? [["admins", "企业管理员", members.filter(m => m.role === "企业管理员").length, ShieldCheck]] : []),
          ...(!admin ? [["unassigned", "未分配部门", members.filter(m => m.departmentId === "unassigned").length, Users]] : [])]
          .map(([id, label, count, Icon]) => <Button key={id} type="tertiary" theme="borderless" className={`org-directory-view ${selectedDepartment === id ? "is-selected" : ""}`} aria-current={selectedDepartment === id ? "true" : undefined} onClick={() => selectDepartment(id)}>{!referenceView && <Icon aria-hidden="true"/>}<span>{label}</span><small>{count}</small></Button>)}
        </div>
        <div className="org-directory-group" role="group" aria-label="组织架构"><div className="org-directory-heading"><h3 className="org-directory-title">
          {referenceView && <img src={departmentIcon} alt=""/>}组织架构
        </h3><Button size="small" theme="borderless" type={referenceView ? 'primary' : 'tertiary'} disabled={!tenant.canManage} aria-label="新建部门" title="新建部门" onClick={() => newDepartment()}>{referenceView ? <><Plus size={12} aria-hidden="true"/>新建部门</> : <FolderPlus aria-hidden="true"/>}</Button></div>
        <div className="org-tree-tools"><div className="org-search"><Input prefix={!referenceView && <Search size={14} aria-hidden="true"/>} suffix={referenceView && <Search size={14} aria-hidden="true"/>} aria-label="搜索部门" placeholder="搜索部门" value={treeQuery} onChange={setTreeQuery} /></div></div>
        <div className="org-tree">{departments.filter(row=>!departments.some(parent=>parent.id===row.parentId)).map(row=>tree(row.id))}{treeQuery && !departments.some(d => d.name.includes(treeQuery.trim())) && <p className="org-hint">未找到匹配部门</p>}</div>
        </div>
      </aside>
      <section className="org-members-panel" aria-label="成员列表">
        <div className="org-department-head">
          {!referenceView && <div className="org-department-icon">{department ? <Folder /> : selectedDepartment === "admins" ? <ShieldCheck /> : <Users />}</div>}
          <div className="org-department-info">
            <h2>{referenceView && <img src={memberIcon} alt=""/>}{title}</h2>
            {!referenceView && department?.id !== "root" && (!admin || selectedDepartment !== "all") && <p>{department ? departmentPath(departments, department.id) : selectedDepartment === "all" ? "查看企业内所有部门及未分配部门的成员" : selectedDepartment === "admins" ? "查看企业管理员及成员状态" : "已加入企业，尚未设置主部门的成员"}</p>}
            {!referenceView && (department || !admin) && <small>
              {department && <>负责人：{members.find(m => m.id === department.ownerId)?.name || "未设置"}</>}
              {!admin && <>{department && <i />}已加入 {scopedMembers.filter(m => m.status === "已加入").length} 人 <i />待加入 {scopedMembers.filter(m => m.status === "待加入").length} 人 <i />已停用 {scopedMembers.filter(m => m.status === "已停用").length} 人</>}
            </small>}
          </div>
          <div className="org-head-actions">
            {department && department.id !== "root" && tenant.canManage && <>
              {admin && <Button disabled={!canAddSubdepartment} title={!canAddSubdepartment ? '最多五级（含单位）' : undefined}
                onClick={() => newDepartment(department.id)}>新建子部门</Button>}
              <Button theme="outline" onClick={() => editDepartment(department)}>{referenceView ? '部门编辑' : '部门设置'}</Button>
            </>}
            {referenceView ? <Button theme="solid" className="org-reference-add" disabled={!canManage} icon={<Plus size={14} aria-hidden="true"/>} onClick={batchAdd}>新增成员</Button>
              : admin ? <Button disabled={!canManage} onClick={batchAdd}>批量添加成员</Button>
              : <Dropdown trigger="click" clickToHide position="bottomRight" menu={[
              { node: 'item', name: '单个添加', onClick: addMember },
              { node: 'item', name: '批量添加', onClick: batchAdd },
            ]}><Button disabled={!canManage} theme="solid" icon={<UserPlus size={15}/>}>添加成员<ChevronDown size={14}/></Button></Dropdown>}
          </div>
        </div>
        <form className="org-filters" onSubmit={e => { e.preventDefault(); setApplied(filters); setPage(1); setSelectedMembers([]); }}>
          <div className="org-search"><Input prefix={!referenceView && <Search size={14} aria-hidden="true"/>} suffix={referenceView && <Search size={14} aria-hidden="true"/>} aria-label="搜索成员" placeholder="姓名、手机号或登录账号" value={filters.query} onChange={value => updateFilter('query', value)} /></div>
          {!referenceView && <Choice admin={admin} label="成员状态" value={filters.status} onChange={status => updateFilter('status', status)} options={[{ value: "all", label: "全部状态" }, ...statuses.map(s => ({ value: s, label: s }))]} />}
          <Choice admin={admin} label="管理角色筛选" value={referenceView && filters.role === 'all' ? '' : filters.role}
            placeholder={referenceView ? '全部角色' : undefined} onChange={role => updateFilter('role', role || 'all')} options={roleOptions} />
          {!referenceView && department && <Checkbox className="org-check" checked={includeChildren} onChange={({target}) => { setIncludeChildren(target.checked); setSelectedMembers([]); setPage(1); }}>包含子部门</Checkbox>}
          {!referenceView && <Button htmlType="submit" theme="outline">查询</Button>}
          <Button htmlType="button" theme="borderless" type={referenceView ? 'primary' : 'tertiary'} onClick={resetFilters}>重置</Button>
          {!referenceView && <small className="org-filter-count">共 {filtered.length} 人</small>}
        </form>
        {checked.length > 0 && <div className="org-member-tools"><div><small>已选择 {checked.length} 人</small><Button theme="outline" onClick={() => move(selectedMembers)}>移动部门</Button><Button theme="outline" disabled={checked.some(m => m.status !== "已加入")} onClick={() => confirm("批量停用成员", `停用所选 ${checked.length} 位成员？成员归属与历史操作记录会保留。`, { type: "member.status", ids: selectedMembers, status: "已停用" }, "所选成员已停用")}>批量停用</Button><Button theme="borderless" type="tertiary" onClick={() => setSelectedMembers([])}>取消选择</Button></div></div>}
        <div className="org-member-scroll">
          <Table className="org-member-table" rowKey="id" size="small" pagination={false} dataSource={visible}
            scroll={admin ? { x: referenceView ? 'max(100%, 660px)' : 'max(100%, 1060px)' } : undefined} aria-label={admin ? '成员列表' : undefined}
            empty={<div className="org-empty"><Users /><strong>{members.length ? "当前范围内没有匹配成员" : "企业暂无成员"}</strong>
              {!admin && <><p>调整筛选条件，或添加成员到当前部门。</p><Button theme="outline" disabled={!canManage} onClick={addMember}>添加成员</Button></>}
            </div>}
            columns={[
              ...(!referenceView ? [{ key: 'selection', width: 46, title: <Checkbox aria-label="选择当前页全部成员"
                checked={visible.some(canEditMember) && visible.filter(canEditMember).every(m => selectedMembers.includes(m.id))}
                indeterminate={visible.some(m => selectedMembers.includes(m.id)) && !visible.filter(canEditMember).every(m => selectedMembers.includes(m.id))}
                disabled={!visible.some(canEditMember)} onChange={({target}) => setSelectedMembers(target.checked
                  ? [...new Set([...selectedMembers, ...visible.filter(canEditMember).map(m => m.id)])]
                  : selectedMembers.filter(id => !visible.some(m => m.id === id)))}/>,
              render: (_, m) => <Checkbox aria-label={'选择' + m.name} disabled={!canEditMember(m)} checked={selectedMembers.includes(m.id)}
                onChange={({target}) => setSelectedMembers(target.checked ? [...selectedMembers, m.id] : selectedMembers.filter(id => id !== m.id))}/> }] : []),
              { title: '成员', key: 'member', width: referenceView ? 102 : admin ? 172 : undefined, render: (_, m) => {
                if (referenceView) return m.name;
                const label = <><span className="org-avatar">{m.name.slice(-2)}</span><span>{m.name}{m.userId === tenant.backendUserId && <small>当前账号</small>}</span></>;
                return admin ? <span className="org-member-name">{label}</span> : <Button className="org-member-name" size="small" theme="borderless" type="tertiary"
                  onClick={() => open({ type: 'detail', title: '成员详情', member: m })}>{label}</Button>;
              } },
              { title: '手机号', dataIndex: 'phone', width: referenceView ? 105 : admin ? 112 : undefined, className: 'org-phone', render: maskMemberPhone },
              { title: '登录账号', dataIndex: 'account', width: referenceView ? 108 : admin ? 122 : undefined, className: 'org-account', render: displayMemberAccount },
              { title: referenceView ? '所属部门' : '主部门', dataIndex: 'departmentId', width: referenceView ? 122 : admin ? 126 : undefined, render: id => {
                const name = departments.find(d => d.id === id)?.name;
                return <span title={name || !admin ? departmentPath(departments, id) : undefined}>{name || (admin ? '—' : '未分配部门')}</span>;
              } },
              { title: '管理角色', dataIndex: 'role', width: referenceView ? 100 : admin ? 125 : undefined, render: (role, m) => referenceView ? roleLabel(role) : <><span className="org-role">{role !== '普通成员' && <ShieldCheck/>}{role}</span>
                {role === '部门管理员' && <small className="org-cell-sub" title={roleScope(m)}>{displayLabel(departments.find(d => d.id === m.scopeId)?.name, m.includeChildren ? '含子部门' : '仅本部门', english)}</small>}</> },
              ...(!referenceView ? [{ title: '状态', dataIndex: 'status', width: admin ? 86 : undefined, render: status => <Tag color={status === '已加入' ? 'green' : status === '待加入' ? 'amber' : 'grey'}>{status}</Tag> }] : []),
              { title: '操作', key: 'actions', width: referenceView ? 123 : admin ? 270 : undefined, render: (_, m) => {
                const editable = canEditMember(m);
                const pending = m.status === '待加入';
                const items = [];
                if (!admin) {
                  items.push({ node: 'item', name: '成员详情', onClick: () => open({ type: 'detail', title: '成员详情', member: m }) });
                }
                if (editable) {
                  if (!admin) items.push({ node: 'item', name: '移动部门', onClick: () => move([m.id]) });
                  if (pending && !referenceView) items.push({ node: 'item', name: '生成邀请链接', onClick: () => shareInvite(m) });
                  else if (!admin) {
                    const restore = m.status === '已停用';
                    const name = restore ? '恢复成员' : '停用成员';
                    items.push({ node: 'item', name, onClick: () => confirm(name, (restore ? '恢复 ' : '停用 ') + m.name + '？成员归属和历史记录会保留。',
                      { type: 'member.status', ids: [m.id], status: restore ? '已加入' : '已停用' }, restore ? '成员已恢复' : '成员已停用') });
                  }
                  const actionLabel = pending && !referenceView ? '撤销邀请' : '移除成员';
                  items.push({ node: 'item', name: actionLabel, type: 'danger', onClick: () => {
                    const description = referenceView ? `移除「${m.name}」后，该成员将退出当前单位。`
                      : (pending ? '撤销 ' : '移除 ') + m.name + ' 的企业成员关系？操作记录会保留，平台账号不会被删除。';
                    confirm(actionLabel, description,
                      { type: 'member.remove', ids: [m.id] }, pending ? '邀请已撤销' : '成员已移除');
                  } });
                }
                return <div className="org-row-actions">
                  {(!referenceView || m.role !== '企业管理员') && <Button theme="borderless" type={referenceView ? 'primary' : undefined} size="small" disabled={!editable} onClick={() => open({ type: 'member', title: '编辑成员' }, { ...m })}>编辑</Button>}
                  {admin ? items.map(({ name, type, onClick }) => <Button key={name} theme="borderless" type={type || 'tertiary'}
                    size="small" onClick={onClick}>{name}</Button>) : <AdminActionMenu label={m.name + '更多操作'} items={items}/>}
                </div>;
              } },
            ]}/>
        </div>
        <div className="org-pagination">
          {admin ? <AdminPagination total={filtered.length} currentPage={currentPage} pageSize={pageSize}
            pageSizeOpts={referenceView ? [20, 50, 100] : PAGE_SIZES} showSizeChanger={referenceView || filtered.length > 0} hideOnSinglePage={!referenceView}
            onPageChange={setPage} onPageSizeChange={changePageSize}/>
            : <FilterPagination total={filtered.length} page={currentPage} size={pageSize}
              onPageChange={setPage} onSizeChange={changePageSize}/>}
        </div>
      </section>
    </div>
    {inviteError && !inviteLink && <p className="org-form-error" role="alert">{inviteError}</p>}
    {inviteLink && <AdminModal visible title="成员邀请链接" onCancel={closeInvite} okText="复制链接" onOk={copyInvite}>
      <p className="org-hint">链接 7 天内有效，生成新链接会替换旧链接。</p>
      <Input aria-label="成员邀请链接" value={inviteLink} readonly onFocus={event => event.currentTarget.select()}/>
      {inviteError && <p className="org-form-error" role="alert">{inviteError}</p>}
    </AdminModal>}
    {batchOpen && (admin ? <AdminOrganizationMemberBatch accounts={tenant.organization.existingAccounts || []}
      initialDepartment={referenceView && !department ? '' : defaultDepartment} departmentOptions={departmentOptions}
      onAdd={addExistingMembers} onClose={closeBatch} referenceView={referenceView} organizationName={tenant.name}/>
      : <OrganizationMemberBatch data={data} initialDepartment={defaultDepartment} scoped={departmentOnly} onClose={closeBatch}
        onApply={async (rows, mode, defaultDepartment) => {
          const outcome = applyMemberBatch(data, rows, mode, defaultDepartment, () => resourceId('membership'));
          await tenant.command('organization', outcome.state, draftRevision ?? tenant.revision);
          setData(outcome.state); setSelectedMembers([]); setPage(1);
          return outcome.results;
        }}/>)}
    {modal && (centerModal
      ? <AdminModal visible closeOnEsc={!saving} closable={!saving}
        className={referenceView ? 'org-dialog org-reference-dialog' : 'org-dialog'}
        width={referenceView || modal.isNew ? 'min(560px, calc(100vw - 24px))' : undefined}
        title={modal.title} onCancel={() => { if (!saving) close(); }} footer={modalFooter}>{modalContent}</AdminModal>
      : <AdminSideSheet visible closeOnEsc={!saving} closable={!saving} className="org-dialog" width="min(480px, 100vw)" title={modal.title}
        onCancel={() => { if (!saving) close(); }} footer={modalFooter}>{modalContent}</AdminSideSheet>)}
    {!modal && error && <p className="org-form-error" role="alert">{error}</p>}
  </div>;
}
