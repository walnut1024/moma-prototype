import { useChannelText } from './channel-language';
import { appBase } from '../prototype-ui.mjs';
import { resourceId } from '../resource-id.mjs';
import { useId, useEffect, useRef, useState } from 'react';
import { Banner, Button, Card, Form, Input, Radio, RadioGroup, Select, Space, TextArea, Toast, Typography } from './xa24/HaloUI.jsx';
import { Avatar } from './xa24/HaloUI.jsx';
import { IconPlus, IconSearch } from './xa24/HaloIcons.jsx';
import { PAGE_SIZES, normalizePageSize, FilterReset, FilterToolbar } from '../components/FilterControls';
import AdminPageHeading from './AdminPageHeading';
import { Choice, Field, serviceOperationsUi } from './ServiceUI';
import { effectiveEnterpriseAdmins, enterpriseAdminCandidates, enterpriseAdmins, enterpriseMetadataFields, managedEnterpriseTenants } from './enterprise';
import { internalSpace } from '../operating-space.mjs';
import { encodeAuthPassword } from '../auth-state.mjs';
import { accountDataSource, accountDataSourceLabel, accountDataSourceOptions } from './account-data-source';
import { EnterpriseDialog, EnterpriseFacts, EnterpriseStatus, EnterpriseTable } from './EnterpriseUI';
import EnterpriseDetails from './EnterpriseDetails';
import { OrganizationProjects } from './AdminProjects';
import { canAccessPage } from './navigation.mjs';
import EnterpriseStatusDialog from './EnterpriseStatusDialog';
import { countries, chinaRegions, industries, changeEnterpriseLocation } from './enterprise-options';

const { Text, Paragraph, Title } = Typography;
const newIds = () => Object.fromEntries(['tenant', 'user', 'member', 'organization'].map(key => [key, resourceId(key)]));

function DropdownField({ label, value, options, onChange, placeholder = '请选择', disabled = false }) {
  const list = options.map(option => [option.value, option.label]);
  if (value && !options.some(option => option.value === value)) list.unshift([value, value + '（原值）']);
  return <Form.Slot label={label}><Choice label={label.replace(/ \*$/, '')} value={value || undefined} options={list}
    onChange={onChange} placeholder={placeholder} disabled={disabled} motion={false}/></Form.Slot>;
}

function EnterpriseEditor({ state, tenant, kind, deploymentMode, apply, close, complete, inline = false, canWrite = true }) {
  const translateLabel = useChannelText();
  const edit = kind === 'edit', addAdmin = kind === 'add-admin', create = kind === 'create';
  const [form, setForm] = useState(() => {
    if (edit) return { name: tenant.name, notes: tenant.notes || '' };
    if (addAdmin) return { userIds: [] };
    return { type: '企业', notes: '', ...Object.fromEntries(enterpriseMetadataFields.map(field =>
      [field.key, field.key === 'countryRegion' ? '中国' : ''])), accountMode: 'new', adminName: '', login: '', email: '', phone: '', userId: '' };
  });
  const [initialPassword,setInitialPassword]=useState('');
  const [dirty, setDirty] = useState(false), [discard, setDiscard] = useState(false), [error, setError] = useState(''), [query, setQuery] = useState(''), [busy, setBusy] = useState(false);
  const [adminPickerOpen, setAdminPickerOpen] = useState(false);
  const pendingLeave = useRef(null);
  useEffect(() => {
    if (!dirty) return;
    const savedHash = location.hash;
    const guardUnload = event => { event.preventDefault(); event.returnValue = ''; };
    const guardNavigation = event => {
      const target = event.target.closest?.('.v2-sidebar button, .v2-sidebar [role="tab"], .v2-module-tabs [role="tab"], a[href^="#/"], .admin-banner-return');
      if (!target || target.target === '_blank' || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault(); event.stopPropagation();
      pendingLeave.current = () => target.click(); setDiscard(true);
    };
    const guardHash = event => {
      if (location.hash === savedHash) return;
      const destination = location.hash;
      history.replaceState(null, '', savedHash); event.stopImmediatePropagation();
      pendingLeave.current = () => { location.hash = destination; }; setDiscard(true);
    };
    addEventListener('beforeunload', guardUnload);
    document.addEventListener('click', guardNavigation, true);
    addEventListener('popstate', guardHash, true);
    addEventListener('hashchange', guardHash, true);
    return () => { removeEventListener('beforeunload', guardUnload); document.removeEventListener('click', guardNavigation, true); removeEventListener('popstate', guardHash, true); removeEventListener('hashchange', guardHash, true); };
  }, [dirty]);
  const update = (key, value) => { setForm(current => ({ ...current, [key]: value })); setDirty(true); setError(''); };
  const [regionState, setRegionState] = useState({ country: '', regions: [], loading: false, error: '' });
  const [regionRetry, setRegionRetry] = useState(0);
  const countryCode = countries.find(country => country.name === form.countryRegion)?.code;
  useEffect(() => {
    if (!countryCode || countryCode === 'CN') return;
    let cancelled = false;
    setRegionState({ country: countryCode, regions: [], loading: true, error: '' });
    fetch(`${appBase}enterprise-regions/${countryCode}.json`).then(response => { if (!response.ok) throw new Error(); return response.json(); }).then(regions => {
      if (!cancelled) setRegionState({ country: countryCode, regions, loading: false, error: '' });
    }).catch(() => { if (!cancelled) setRegionState({ country: countryCode, regions: [], loading: false, error: '地域选项加载失败，请重试。' }); });
    return () => { cancelled = true; };
  }, [countryCode, regionRetry]);
  const regions = countryCode === 'CN' ? chinaRegions : regionState.country === countryCode ? regionState.regions : [];
  const regionLoaded = countryCode === 'CN' || (regionState.country === countryCode && !regionState.loading && !regionState.error);
  const provinceOptions = regions.length ? regions.map(region => ({ value: region.name, label: region.name })) : regionLoaded ? [{ value: '不适用', label: '不适用（无省份/州）' }] : [];
  const cities = regions.find(region => region.name === form.province)?.cities || [];
  const locationChange = (key, value) => { setForm(current => changeEnterpriseLocation(current, key, value)); setDirty(true); setError(''); };
  const accountQuery = query.trim().toLowerCase();
  const availableAccounts = create ? state.users.filter(user => user.status === '正常') : [];
  const candidates = availableAccounts.filter(user => `${user.name} ${user.login}`.toLowerCase().includes(accountQuery));
  const selected = availableAccounts.find(user => user.id === form.userId);
  const adminOptions = addAdmin ? enterpriseAdminCandidates(state, tenant).map(({ id, name, login }) => ({ value: id, label: `${name} · ${login}` })) : [];
  const ready = addAdmin ? form.userIds.length > 0 : form.accountMode !== 'existing' || Boolean(selected);
  const sameName = create && state.tenants.find(item => item.name.trim() === form.companyName.trim());
  const submit = async event => {
    event.preventDefault(); if (busy || !canWrite || !ready) return; setBusy(true); setError('');
    try {
      if (addAdmin) {
        const accounts = form.userIds.map(userId => ({ userId, memberId: resourceId('member') }));
        await apply({ type: 'enterprise', operation: 'add-admins', tenantId: tenant.id, data: { accounts } });
        complete();
        return;
      }
      const ids = newIds();
      const loginProof=create && form.accountMode==='new' ? await encodeAuthPassword(initialPassword) : undefined;
      const next = await apply({ type:'enterprise', operation:kind, tenantId:tenant?.id, deploymentMode:form.deploymentMode || deploymentMode, ids, data:form, loginProof });
      if (!create) complete();
      else complete({ tenant: next.tenants.find(item => item.id === ids.tenant),
        user: next.users.find(user => user.id === (form.accountMode === 'existing' ? form.userId : ids.user)) });
    } catch (err) { setError(err.message); setBusy(false); }
  };
  const requestClose = () => { if (busy) return; pendingLeave.current = null; if (dirty) setDiscard(true); else close(); };
  const abandon = () => { const leave = pendingLeave.current; close(); if (leave) setTimeout(leave, 0); };
  const field = (key, label, props = {}) => <Form.Slot label={{ text: label, name: `ent-${key}` }}>
    <Input id={`ent-${key}`} value={form[key]} onChange={value => update(key, value)} disabled={!canWrite} {...props}/>
  </Form.Slot>;
  const notes = <Form.Slot label={{ text: '备注', name: 'ent-notes' }}>
    <TextArea id="ent-notes" value={form.notes} maxLength={500} disabled={!canWrite} onChange={value => update('notes', value)}/>
  </Form.Slot>;
  const formId = useId();
  const buttons = <>
    <Button disabled={busy} onClick={requestClose}>{translateLabel("取消")}</Button>
    <Button form={formId} htmlType="submit" theme="solid" disabled={!canWrite || !ready} loading={busy}>
      {translateLabel(edit ? '保存修改' : addAdmin ? '添加管理员' : '创建并开通')}
    </Button>
  </>;
  const content = <>
    <form id={formId} className="admin-analytics-fields admin-enterprise-form" onSubmit={submit}
      aria-label={translateLabel(edit ? '编辑政企单位信息' : addAdmin ? '添加单位管理员' : '开通政企单位')}>
      {inline && <div className="admin-page-heading">
        <div><Title heading={5} component="h2">{translateLabel("编辑信息")}</Title><Text type="secondary">单位 ID：{tenant.id}</Text></div>
        <div className="admin-form-actions">{buttons}</div>
      </div>}
      {edit && <div className="admin-enterprise-fields">
        {field('name', '单位名称 *', { maxLength: 120, required: true })}
        {notes}
      </div>}
      {addAdmin && <Field label="已有登录账号" required>
        <Select multiple filter showClear maxTagCount={3} showRestTagsPopover value={form.userIds} optionList={adminOptions}
          style={{ width: '100%' }} disabled={!canWrite || busy}
          placeholder={translateLabel('搜索姓名或登录账号')}
          inputProps={{ 'aria-label': translateLabel('搜索姓名或登录账号') }}
          emptyContent={<span role="status">{translateLabel('未找到可添加的登录账号')}</span>}
          onDropdownVisibleChange={setAdminPickerOpen} onChange={ids => update('userIds', ids ?? [])}/>
      </Field>}
      {create && <section className="admin-enterprise-form-section">
        <Title heading={5} component="h3">企业信息</Title>
        <div className="admin-enterprise-fields">
          <Form.Slot label="部署方式"><Choice label="开户部署方式" value={form.deploymentMode || deploymentMode}
            options={[[ '私有化','私有化' ],[ '私有云','私有云' ]]} onChange={value=>update('deploymentMode',value)} disabled={!canWrite}/></Form.Slot>
          {field('companyName', '公司/机构名称 *', { maxLength: 120, required: true, placeholder: '企业或机构主体全称' })}
          {field('taxId', '税号/统一社会信用代码 *', { maxLength: 32, required: true, placeholder: '填写主体税务标识' })}
        </div>
        {sameName && <Banner type="warning" closeIcon={null} description={`已有同名企业（${sameName.id}），请核对是否需要重复开户。`}/>}
      </section>}
      {create && <section className="admin-enterprise-form-section">
        <Title heading={5} component="h3">首位企业管理员</Title>
        <RadioGroup type="button" aria-label="管理员账号来源" value={form.accountMode}
          onChange={event => update('accountMode', event.target.value)}>
          <Radio value="new">创建新登录账号</Radio><Radio value="existing">选择已有登录账号</Radio>
        </RadioGroup>
        {form.accountMode === 'new' ? <>
          <div className="admin-enterprise-fields">
            {field('adminName', '管理员姓名 *', { maxLength: 40, required: true, placeholder: '请输入姓名' })}
            {field('login', '登录账号 *', { minLength: 3, maxLength: 64, required: true, placeholder: '如 zhangsan' })}
            {field('phone', '手机号码 *', { type: 'tel', maxLength: 24, required: true, placeholder: '中国大陆手机号，或 + 国际区号' })}
            {field('email', '管理员邮箱', { type:'email', placeholder:'选填' })}
            <Form.Slot label={{text:'初始密码 *',name:'ent-initial-password'}}>
              <Input id="ent-initial-password" mode="password" autoComplete="new-password" value={initialPassword} minLength={8}
                maxLength={64} disabled={!canWrite} required onChange={value=>{setInitialPassword(value);setDirty(true);setError('');}}/>
            </Form.Slot>
          </div>
          <Paragraph type="secondary">登录账号支持 3–64 位字母、数字或 . _ @ -，不区分大小写。</Paragraph>
        </> : <>
          <Form.Slot label={{ text: '查找登录账号', name: 'ent-account-search' }}>
            <Input id="ent-account-search" prefix={<IconSearch aria-hidden="true"/>} showClear value={query}
              onChange={setQuery} placeholder="搜索姓名或登录账号"/>
          </Form.Slot>
          <div className="admin-enterprise-accounts admin-enterprise-member-scope" role="group" aria-label={translateLabel('已有登录账号')}>
            {candidates.map(user => <Button key={user.id} htmlType="button" disabled={!canWrite || busy} aria-pressed={form.userId === user.id}
                theme={form.userId === user.id ? 'light' : 'borderless'} type={form.userId === user.id ? 'primary' : 'tertiary'}
                onClick={() => { setForm(current => ({ ...current, userId: user.id, phone: user.phone || '' })); setDirty(true); setError(''); }}>
                {user.name} · {user.login}
              </Button>)}
            {!candidates.length && <Text type="secondary">{translateLabel('没有匹配的账号，请调整搜索或创建新账号。')}</Text>}
          </div>
          {selected && <div className="admin-enterprise-fields">
            <Form.Slot label="已选登录账号"><Text>{selected.name} · {selected.login}</Text></Form.Slot>
            {field('phone', '手机号码 *', { type: 'tel', maxLength: 24, required: true, placeholder: '请补录管理员手机号' })}
          </div>}
          {selected && <Paragraph type="secondary">手机号保存到该登录账号，供其所属企业共用。</Paragraph>}
        </>}
        <Banner type="info" closeIcon={null} description={form.accountMode === 'new'
          ? '企业管理员负责当前企业的组织、成员和项目。开通后请交接账号初始化信息。'
          : '企业管理员负责当前企业的组织、成员和项目。关联后沿用该人员现有登录方式。'}/>
      </section>}
      {create && <>
        <section className="admin-enterprise-form-section">
          <Title heading={5} component="h3">地域与行业</Title>
          <div className="admin-enterprise-fields">
            <DropdownField label="国家/地区 *" value={form.countryRegion} options={countries.map(country => ({ value: country.name, label: country.name }))}
              disabled={!canWrite} onChange={value => locationChange('countryRegion', value)}/>
            <DropdownField label="省份/州 *" value={form.province} options={provinceOptions} disabled={!canWrite || !countryCode || !regionLoaded}
              placeholder={!countryCode ? '请先选择国家/地区' : regionState.country === countryCode && regionState.loading ? '正在加载…'
                : regionLoaded ? '请选择省份/州' : '等待地域选项'} onChange={value => locationChange('province', value)}/>
            <DropdownField label="城市" value={form.city} options={cities.map(city => ({ value: city, label: city }))}
              disabled={!canWrite || !form.province || !cities.length} placeholder={cities.length ? '请选择城市' : '暂无城市选项'}
              onChange={value => locationChange('city', value)}/>
            <DropdownField label="所属行业" value={form.industry} options={industries.map(([code, name]) => ({ value: name, label: code + ' ' + name }))}
              disabled={!canWrite} placeholder="请选择行业门类" onChange={value => update('industry', value)}/>
            <div className="admin-enterprise-wide">{field('address', '详细地址', { maxLength: 200, placeholder: '区县、街道及门牌等' })}</div>
          </div>
          {regionState.country === countryCode && regionState.error && <Banner type="danger" closeIcon={null}
            description={<Space wrap>{regionState.error}<Button size="small" theme="borderless" onClick={() => setRegionRetry(value => value + 1)}>重试</Button></Space>}/>}
          <Paragraph type="secondary">行业采用 GB/T 4754—2017。<Text link={{ href: appBase + 'enterprise-regions/README.txt', target: '_blank', rel: 'noreferrer' }}>地域数据来源</Text>，未覆盖的地址可填入详细地址。</Paragraph>
        </section>
        <section className="admin-enterprise-form-section">
          <Title heading={5} component="h3">业务联系</Title>
          <Paragraph type="secondary">联系人用于企业业务沟通，不自动获得管理员权限。</Paragraph>
          <div className="admin-enterprise-fields">
            {enterpriseMetadataFields.slice(7).map(item => <div key={item.key}>
              {field(item.key, item.label + (item.required ? ' *' : ''),
                { required: item.required, type: item.type || 'text', maxLength: item.max, placeholder: item.placeholder })}
            </div>)}
            <div className="admin-enterprise-wide">{notes}</div>
          </div>
        </section>
      </>}
      {error && <Banner type="danger" closeIcon={null} description={error}/>}
    </form>
    {discard && serviceOperationsUi.renderLeaveDialog({ cancel: () => { pendingLeave.current = null; setDiscard(false); }, discard: abandon })}
  </>;
  return inline ? content : <EnterpriseDialog wide width={create ? 540 : undefined}
    title={translateLabel(addAdmin ? '添加单位管理员' : '开通政企单位')}
    close={requestClose} closeOnEsc={!discard && !busy && !adminPickerOpen} footer={buttons}
    description={create ? '建立政企主体，并开通首位企业管理员。' : undefined}>{content}</EnterpriseDialog>;
}

export default function EnterprisePage({ state, transact, reload, conflict, renderActions, renderSwitcher }) {
  const translateLabel = useChannelText();
  const [params, setParams] = useState(() => new URLSearchParams(location.hash.split('?')[1] || ''));
  const internalSite=state.spacePolicy?.operatingMode==='internal';
  const createRequested = !internalSite && params.get('create') === 'enterprise';
  const [editor, setEditor] = useState(() => createRequested ? { kind: 'create' } : null);
  const [result, setResult] = useState(null);
  const [confirmation, setConfirmation] = useState(null);
  useEffect(() => {
    const sync = () => {
      const next = new URLSearchParams(location.hash.split('?')[1] || '');
      setParams(next);
      setEditor(previous => previous?.tenant && previous.tenant.id !== next.get('enterprise') ? null : previous);
    };
    addEventListener('hashchange', sync);
    return () => removeEventListener('hashchange', sync);
  }, []);
  useEffect(() => {
    setEditor(previous => createRequested ? (previous?.kind === 'create' ? previous : { kind: 'create' })
      : (previous?.kind === 'create' ? null : previous));
  }, [createRequested]);
  const navigate = (patch, replace = false) => {
    const next = new URLSearchParams(location.hash.split('?')[1] || '');
    for (const [key, value] of Object.entries(patch)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    const hash = `#/admin-2/tenants${next.size ? `?${next}` : ''}`;
    if (replace) history.replaceState(null, '', hash);
    else location.hash = hash;
    setParams(next);
  };
  const all=managedEnterpriseTenants(state);
  const companies=internalSite ? all.filter(item=>internalSpace(state.spacePolicy,item)) : all;
  const detailId=internalSite ? state.spacePolicy.internalTenantId || 'unconfigured' : params.get('enterprise');
  const tenant = companies.find(item => item.id === detailId);
  const canViewProjects = tenant && canAccessPage(state.currentRole, 'projects', undefined, new URLSearchParams({tenant:tenant.id}));
  const deploymentMode = tenant?.deploymentMode || '私有化';
  const query = params.get('q') || '';
  const status = params.get('status') || '';
  const source = params.get('source') || '';
  const canWrite = !state.commerceReadOnly && !conflict && !state.storageError && ['平台管理员', '运营人员'].includes(state.currentRole);
  const apply = action => transact(action);
  const rows = companies.filter(item =>
    (!status || item.status === status) && (!source || accountDataSource(item) === source) &&
    [item.id, item.name].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  const size = normalizePageSize(params.get('size'));
  const page = Math.max(1, Math.min(Math.floor(Number(params.get('page'))) || 1, Math.ceil(rows.length / size) || 1));
  const askToggle = (tenant, member) => setConfirmation({ tenant, member });
  const open = (item, tab = '') => navigate({ enterprise: item.id, personal: '', tab, create: '', view: '' });
  const editing = editor?.kind === 'edit';
  const closeCreation = () => {
    if (!createRequested) return;
    const next = new URLSearchParams(location.hash.split('?')[1]);
    next.delete('create');
    location.replace('#/admin-2/tenants' + (next.size ? '?' + next : ''));
  };
  const handover = result ? [
    '【政企单位账号交接信息】', `企业：${result.tenant.name}`, `单位 ID：${result.tenant.id}`, `管理员：${result.user.name}`,
    `登录账号：${result.user.login}`, `手机号码：${result.user.phone || '未填写'}`,
    `账号初始化：${result.user.initialized ? '已完成' : '待设置密码'}`,
  ].join('\n') : '';
  const copy = async () => {
    try { await navigator.clipboard.writeText(handover); Toast.success('已复制账号交接信息'); }
    catch { Toast.error('复制失败，请选择交接信息文本手动复制'); }
  };
  return <div className="admin-page-stack admin-enterprise-page">
    <AdminPageHeading title={detailId ? tenant?.name || '单位详情' : '组织管理'}
      titleControl={tenant && renderSwitcher?.(editing)}>
      {detailId && renderActions?.(editing)}
      {!detailId && !internalSite && <Button theme="solid" icon={<IconPlus aria-hidden="true"/>} disabled={!canWrite}
        title={!canWrite ? '当前角色仅可查看' : undefined}
        onClick={() => setEditor({ kind: 'create' })}>{translateLabel("开通政企单位")}</Button>}
    </AdminPageHeading>
    {!canWrite && (!internalSite || state.storageError) && <Banner type="info" closeIcon={null} description={state.storageError ? '数据读取失败，请恢复数据后再操作。'
      : conflict ? '单位数据已更新，请载入最新版本后再操作。' : '当前角色仅可查看单位信息。'}/>}
    {!detailId ? <Card>
      <FilterToolbar className="admin-list-toolbar">
        <Input className="admin-list-search" aria-label="搜索政企单位" prefix={<IconSearch aria-hidden="true"/>} showClear value={query}
          placeholder="搜索单位名称或单位 ID" onChange={q => navigate({ q, page: '' }, true)}/>
        <Choice label="单位状态" value={status || 'all'} options={[[ 'all', '全部状态' ], [ '正常', '已启用' ], [ '需关注', '需关注' ], [ '停用', '已冻结' ]]}
          onChange={value => navigate({ status: value === 'all' ? '' : value, page: '' }, true)}/>
        <Choice label="数据来源" value={source || 'all'} options={accountDataSourceOptions}
          onChange={value => navigate({ source: value === 'all' ? '' : value, page: '' }, true)}/>
        <FilterReset onClick={() => navigate({ q: '', status: '', source: '', page: '' }, true)}/>
      </FilterToolbar>
      <EnterpriseTable minWidth={1050} columns={[
        { title: '单位名称 / 单位 ID', width: 275 }, { title:'单位类型',width:95 }, { title:'部署方式',width:95 }, { title:'企业管理员', width: 175 },
        { title: '成员数', width: 80, align: 'right' }, { title: '数据来源', width: 100 }, { title: '状态', width: 100 }, { title: '操作', width: 185 },
      ]} rows={rows.slice((page - 1) * size, page * size).map(item => {
        const members = enterpriseAdmins(state, item);
        const primary = effectiveEnterpriseAdmins(state, item)[0] || members[0];
        const user = primary && state.users.find(row => row.id === primary.userId);
        return { id: item.id, cells: [
          <Space><Avatar size="extra-small" aria-hidden="true">{Array.from(item.name)[0]}</Avatar>
            <div className="admin-table-record">
              <Button size="small" theme="borderless" onClick={() => open(item)}>{item.name}</Button>
              <Text size="small" type="secondary" code>{item.id}</Text>
            </div>
          </Space>,
          item.type, item.deploymentMode || '未记录',
          <div className="admin-table-record"><Text>{primary?.name || '待配置'}{members.length > 1 ? ` 等 ${members.length} 人` : ''}</Text>
            <Text type="secondary" size="small">{user?.login || '—'}</Text></div>,
          state.memberships.filter(member => member.tenantId === item.id).length,
          accountDataSourceLabel(item),
          <EnterpriseStatus value={item.status} enterprise/>,
          <Space spacing={4}>
            <Button size="small" theme="borderless" onClick={() => open(item)}>{translateLabel("详情")}</Button>
            <Button size="small" theme="borderless" disabled={!canWrite} onClick={() => { open(item, 'info'); setEditor({ kind: 'edit', tenant: item }); }}>{translateLabel("编辑")}</Button>
            <Button size="small" theme="borderless" disabled={!canWrite} onClick={() => askToggle(item)}>{item.status === '停用' ? '解冻' : '冻结'}</Button>
          </Space>,
        ] };
      })} empty={query || status || source ? '没有匹配的企业，请调整筛选条件。' : '尚未创建企业，点击“开通政企单位”开始开户。'}
        pagination={{ currentPage: page, pageSize: size, total: rows.length, pageSizeOpts: PAGE_SIZES, showTotal: true, showSizeChanger: true,
          onPageChange: value => navigate({ page: String(value) }, true), onPageSizeChange: value => navigate({ size: String(value), page: '' }, true) }}/>
    </Card> : !tenant ? <Banner type="warning" closeIcon={null} description="单位不存在，请返回单位列表。"/> : <>
      {tenant.status === '停用' && <Banner type="warning" closeIcon={null} description="企业账号已冻结，所属成员和资源记录保留。解冻后可继续管理账号。"/>}
      <EnterpriseDetails key={tenant.id} state={state} tenant={tenant} params={params} navigate={navigate} canWrite={canWrite} transact={transact}
        projects={canViewProjects && <OrganizationProjects state={state} tenant={tenant} params={params}
          internal={internalSite} reload={reload} conflict={conflict} navigate={navigate}/>}
        editing={editing} onEdit={() => setEditor({ kind: 'edit', tenant })} onAddAdmin={() => setEditor({ kind: 'add-admin', tenant })}
        editForm={editing && <EnterpriseEditor key={`edit-${tenant.id}`} inline state={state} tenant={tenant} kind="edit" deploymentMode={deploymentMode}
          apply={apply} canWrite={canWrite} close={() => setEditor(null)} complete={() => { setEditor(null); Toast.success('政企单位信息已保存'); }}/>}/>
    </>}
    {editor && !editing && <EnterpriseEditor key={`${editor.kind}-${editor.tenant?.id || 'new'}`} state={state} tenant={editor.tenant}
      kind={editor.kind} deploymentMode={deploymentMode} apply={apply} canWrite={canWrite} close={() => { setEditor(null); closeCreation(); }}
      complete={value => {
        setEditor(null);
        if (editor.kind === 'add-admin') Toast.success(translateLabel('单位管理员已添加'));
        else setResult(value);
      }}/>}
    {result && <EnterpriseDialog title="政企单位已开通"
      description="请核对企业与管理员信息，妥善保管账号交接资料。" close={() => { setResult(null); closeCreation(); }} footer={<>
      <Button onClick={copy}>复制交接信息</Button>
      <Button theme="solid" onClick={() => { open(result.tenant, 'info'); setResult(null); }}>查看企业</Button>
    </>}>
      <EnterpriseFacts rows={[
        ['单位名称', result.tenant.name], ['单位 ID', result.tenant.id], ['管理员', result.user.name],
        ['登录账号', result.user.login], ['手机号码', result.user.phone || '未填写'],
        ['账号初始化', result.user.initialized ? '已完成' : '待设置密码'],
      ]}/>
      <Form.Slot label={{ text: '账号交接信息', name: 'ent-handover' }}><TextArea id="ent-handover" readOnly value={handover}/></Form.Slot>
    </EnterpriseDialog>}
    {confirmation && <EnterpriseStatusDialog key={(confirmation.key || confirmation.member || confirmation.tenant).id} state={state}
      confirmation={confirmation} apply={apply} canWrite={canWrite} close={() => setConfirmation(null)}
      complete={() => { setConfirmation(null); Toast.success('状态已更新'); }}/>}
  </div>;
}
