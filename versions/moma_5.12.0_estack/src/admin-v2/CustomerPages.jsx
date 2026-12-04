import { useChannelText } from './channel-language';
import { useEffect, useRef, useState } from 'react';
import { Banner, Button, Card, Input, Space, Spin, Typography } from './xa24/HaloUI.jsx';
import { IconPlus } from './xa24/HaloIcons.jsx';
import { PAGE_SIZES, normalizePageSize, FilterReset, FilterToolbar } from '../components/FilterControls';
import AdminPageHeading from './AdminPageHeading';
import tenantsArtwork from './xa27-artwork/xaTenants.png';
import { Choice } from './ServiceUI';
import { EnterpriseTable } from './EnterpriseUI';
import EnterprisePage from './EnterprisePage';
import IndividualUsersPage from './IndividualUsersPage';
import { isManagedCustomerAccount, accountDataSource, accountDataSourceOptions } from './account-data-source';
import { defaultTenantHref, tenantHref, tenantListHref } from './access-control.mjs';
import { appProfile } from '../prototype-ui.mjs';

export default function CustomerPage(props) {
  const translateLabel = useChannelText();
  const { state, internal, transactIndividual, conflict } = props;
  const search = useRef(null);
  const [params, setParams] = useState(() => new URLSearchParams(location.hash.split('?')[1] || ''));
  useEffect(() => { const sync = () => setParams(new URLSearchParams(location.hash.split('?')[1] || '')); addEventListener('hashchange', sync); return () => removeEventListener('hashchange', sync); }, []);
  const organizations = state.tenants.filter(isManagedCustomerAccount);
  const selectable = organizations.filter(tenant => ['企业', '政府'].includes(tenant.type) || (tenant.type === '个人' && tenant.ownerId));
  const entryHref = internal || state.storageError ? null : defaultTenantHref(selectable, params, state.spacePolicy?.internalTenantId);
  useEffect(() => {
    const [route, query] = location.hash.split('?');
    if (entryHref && /^#\/admin-2\/tenants\/?$/.test(route) && new URLSearchParams(query).toString() === params.toString()) {
      location.replace(entryHref);
    }
  }, [entryHref, params]);
  const update = patch => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(patch)) { if (value) next.set(key, value); else next.delete(key); }
    next.set('view', 'list');
    history.replaceState(null, '', '#/admin-2/tenants?' + next); setParams(next);
  };
  const canWrite = !state.commerceReadOnly && !conflict && !state.storageError && ['平台管理员', '运营人员'].includes(state.currentRole);
  const selected = selectable.find(tenant => tenant.type === '个人'
    ? tenant.ownerId === params.get('personal')
    : tenant.id === params.get('enterprise'));
  const listHref = tenantListHref(params);
  const switchFilters = new URLSearchParams(listHref.split('?')[1]);
  const openCreation = type => {
    const next = new URLSearchParams(selected ? params : switchFilters);
    next.set('create', type);
    location.hash = '#/admin-2/tenants?' + next;
  };
  const renderActions = (disabled = false) => !internal && <Space wrap>
    {selectable.length > 1 && <Choice label="切换组织" showClear={false}
      value={selected?.id} disabled={disabled} style={{ width: 212, maxWidth: '100%' }}
      options={selectable.map(tenant => [tenant.id, tenant.name])}
      onChange={id => {
        const tenant = selectable.find(item => item.id === id);
        if (tenant && id !== selected?.id) location.hash = tenantHref(tenant, {}, switchFilters);
      }}/>}
    <Button disabled={disabled} onClick={() => { location.hash = listHref; }}>{translateLabel('全部组织')}</Button>
    <Button theme="solid" icon={<IconPlus size={12} aria-hidden="true"/>} disabled={disabled || !canWrite}
      onClick={() => openCreation('enterprise')}>{translateLabel('新建组织')}</Button>
  </Space>;

  if (entryHref) return <Spin spinning aria-label={translateLabel('正在打开组织', 'Opening organization')}/>;
  if (internal || params.has('enterprise') || params.get('create') === 'enterprise') return <EnterprisePage {...props} renderActions={renderActions}/>;
  const canOpenPersonal = appProfile.features.personalTenantCreation;
  if (params.has('personal') || canOpenPersonal && params.get('create') === 'personal') return <IndividualUsersPage
    state={state} transact={transactIndividual} conflict={conflict} renderActions={renderActions}/>;
  const q = params.get('q') || '', type = params.get('type') || '', status = params.get('status') || '';
  const rows = organizations.filter(tenant => (!params.get("source") || accountDataSource(tenant) === params.get("source")) && (!type || (type === '个人' ? tenant.type === '个人' : ['企业', '政府'].includes(tenant.type))) && (!status || tenant.status === status) && `${tenant.name} ${tenant.id}`.toLowerCase().includes(q.trim().toLowerCase()));
  const size = normalizePageSize(params.get('size')), page = Math.max(1, Math.min(Number(params.get('page')) || 1, Math.ceil(rows.length / size) || 1));
  const columns = [{ title: '单位名称 / ID', width: 486 }, { title: '单位类型', width: 233 },
    { title: '开户时间', width: 274 }, { title: '操作', width: 184 }];
  return <div className="admin-page-stack admin-enterprise-page">
    <AdminPageHeading title={translateLabel("组织管理")} className="xa24-entry-header" artwork={tenantsArtwork}
      description={translateLabel('查看单位信息和模型服务授权。', 'Review unit information and model service authorizations.')}/>
    {(conflict || state.storageError) && <Banner type="warning" closeIcon={null} description={conflict ? '数据已变化，请载入新版本后再操作。' : '数据读取失败，请恢复数据后再操作。'}/>}
    <Card><FilterToolbar className="enterprise-list-toolbar">
      {canOpenPersonal && state.spacePolicy?.personalEnabled !== false && <Button disabled={!canWrite}
        onClick={() => openCreation('personal')}>{translateLabel("开通个人单位")}</Button>}
      <Button theme="solid" icon={<IconPlus size={12} aria-hidden="true"/>} disabled={!canWrite}
        onClick={() => openCreation('enterprise')}>{translateLabel("开通政企单位")}</Button>
      <Choice translateOptions label="单位类型" value={type} options={[[ '', '全部类型' ], [ '政企', '政企' ], [ '个人', '个人' ]]} onChange={type => update({ type, page: '' })}/>
      <Choice translateOptions label="单位状态" value={status} options={[[ '', '全部状态' ], [ '正常', '已启用' ], [ '需关注', '需关注' ], [ '停用', '已冻结' ]]} onChange={status => update({ status, page: '' })}/>
      <Choice translateOptions label="数据来源" value={params.get("source") || "all"} options={accountDataSourceOptions} onChange={source => update({ source:source === "all" ? "" : source, page:"" })}/>
      {(q || type || status || params.get('source')) && <FilterReset onClick={() => {
        update({ q:'', type:'', status:'', source:'', page:'' });
        search.current?.focus();
      }}/>}
      <Input ref={search} className="admin-list-search" aria-label="搜索单位" icon="search" showClear value={q}
        placeholder="搜索单位名称或单位 ID" onChange={q => update({ q, page: '' })}/>
    </FilterToolbar>
    <EnterpriseTable columns={columns} rows={rows.slice((page - 1) * size, page * size).map(tenant => ({ id:tenant.id, cells:[
      <div className="admin-table-record"><Typography.Text link={{ href:tenantHref(tenant, {}, params) }}>{tenant.name}</Typography.Text><Typography.Text code size="small" type="secondary">{tenant.id}</Typography.Text></div>,
      translateLabel(tenant.type), tenant.createdAt ? new Date(tenant.createdAt).toLocaleDateString('zh-CN',{timeZone:'Asia/Shanghai'}) : '—', <Typography.Text link={{ href:tenantHref(tenant, {}, params) }}>{translateLabel("详情")}</Typography.Text>,
    ] }))} empty="暂无匹配的单位" pagination={{ currentPage:page, pageSize:size, total:rows.length, pageSizeOpts:PAGE_SIZES, showTotal:true, showSizeChanger:true, onPageChange:page => update({ page:String(page) }), onPageSizeChange:size => update({ size:String(size), page:'' }) }}/></Card>
  </div>;
}
