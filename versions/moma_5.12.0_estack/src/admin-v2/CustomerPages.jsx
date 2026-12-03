import { useChannelText } from './channel-language';
import { uiModified } from '../prototype-ui.mjs';
import { useEffect, useRef, useState } from 'react';
import { Banner, Button, Card, Input, Typography } from './xa24/HaloUI.jsx';
import { IconPlus, IconSearch } from './xa24/HaloIcons.jsx';
import { PAGE_SIZES, normalizePageSize, FilterReset, FilterToolbar } from '../components/FilterControls';
import AdminPageHeading from './AdminPageHeading';
import tenantsArtwork from './xa27-artwork/xaTenants.png';
import { Choice } from './ServiceUI';
import { EnterpriseTable } from './EnterpriseUI';
import EnterprisePage from './EnterprisePage';
import IndividualUsersPage from './IndividualUsersPage';
import { isManagedCustomerAccount, accountDataSource, accountDataSourceOptions } from './account-data-source';
import { tenantHref } from './access-control.mjs';

export default function CustomerPage(props) {
  const translateLabel = useChannelText();
  const { state, internal, transactIndividual, conflict, dirtyRef } = props;
  const search = useRef(null);
  const [params, setParams] = useState(() => new URLSearchParams(location.hash.split('?')[1] || ''));
  useEffect(() => { const sync = () => setParams(new URLSearchParams(location.hash.split('?')[1] || '')); addEventListener('hashchange', sync); return () => removeEventListener('hashchange', sync); }, []);
  const update = patch => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(patch)) { if (value) next.set(key, value); else next.delete(key); }
    history.replaceState(null, '', '#/admin-2/tenants' + (next.size ? '?' + next : '')); setParams(next);
  };
  if (internal || params.has('enterprise') || params.get('create') === 'enterprise') return <EnterprisePage {...props}/>;
  if (params.has('personal') || params.get('create') === 'personal') return <IndividualUsersPage state={state} transact={transactIndividual} conflict={conflict} dirtyRef={dirtyRef}/>;
  const q = params.get('q') || '', type = params.get('type') || '', status = params.get('status') || '';
  const rows = state.tenants.filter(tenant => isManagedCustomerAccount(tenant) && (!params.get("source") || accountDataSource(tenant) === params.get("source")) && (!type || (type === '个人' ? tenant.type === '个人' : ['企业', '政府'].includes(tenant.type))) && (!status || tenant.status === status) && `${tenant.name} ${tenant.id}`.toLowerCase().includes(q.trim().toLowerCase()));
  const size = normalizePageSize(params.get('size')), page = Math.max(1, Math.min(Number(params.get('page')) || 1, Math.ceil(rows.length / size) || 1));
  const canWrite = !state.commerceReadOnly && !conflict && !state.storageError && ['平台管理员', '运营人员'].includes(state.currentRole);
  const createTenant = <Button theme="solid" icon={uiModified ? <IconPlus size={12} aria-hidden="true"/> : undefined}
    disabled={!canWrite} onClick={() => { location.hash = '#/admin-2/tenants?create=enterprise'; }}>{translateLabel("开通政企租户")}</Button>;
  const searchFilter = <Input ref={search} className="admin-list-search" aria-label="搜索租户" {...(uiModified
    ? { icon: 'search' } : { prefix: <IconSearch/> })} showClear value={q} placeholder="搜索租户名称或租户 ID" onChange={q => update({ q, page: '' })}/>;
  const columns = uiModified
    ? [{ title: '租户名称 / ID', width: 486 }, { title: '租户类型', width: 233 }, { title: '开户时间', width: 274 }, { title: '操作', width: 184 }]
    : ['租户名称 / ID', '租户类型', '开户时间', '操作'];
  return <div className="admin-page-stack admin-enterprise-page">
    <AdminPageHeading title={translateLabel("租户管理")} className="xa24-entry-header" artwork={tenantsArtwork}
      description={translateLabel('查看租户信息和模型服务授权。', 'Review tenant information and model service authorizations.')}>
      {!uiModified && createTenant}
    </AdminPageHeading>
    {(conflict || state.storageError) && <Banner type="warning" closeIcon={null} description={conflict ? '数据已变化，请载入新版本后再操作。' : '数据读取失败，请恢复数据后再操作。'}/>}
    <Card><FilterToolbar className="enterprise-list-toolbar">
      {uiModified ? createTenant : searchFilter}
      <Choice translateOptions label="租户类型" value={type} options={[[ '', '全部类型' ], [ '政企', '政企' ], [ '个人', '个人' ]]} onChange={type => update({ type, page: '' })}/>
      <Choice translateOptions label="租户状态" value={status} options={[[ '', '全部状态' ], [ '正常', '已启用' ], [ '需关注', '需关注' ], [ '停用', '已冻结' ]]} onChange={status => update({ status, page: '' })}/>
      <Choice translateOptions label="数据来源" value={params.get("source") || "all"} options={accountDataSourceOptions} onChange={source => update({ source:source === "all" ? "" : source, page:"" })}/>
      {(!uiModified || Boolean(q || type || status || params.get('source'))) && <FilterReset onClick={() => {
        update({ q:'', type:'', status:'', source:'', page:'' });
        if (uiModified) search.current?.focus();
      }}/>}
      {uiModified && searchFilter}
    </FilterToolbar>
    <EnterpriseTable columns={columns} rows={rows.slice((page - 1) * size, page * size).map(tenant => ({ id:tenant.id, cells:[
      <div className="admin-table-record"><Typography.Text link={{ href:tenantHref(tenant, {}, params) }}>{tenant.name}</Typography.Text><Typography.Text code size="small" type="secondary">{tenant.id}</Typography.Text></div>,
      translateLabel(tenant.type), tenant.createdAt ? new Date(tenant.createdAt).toLocaleDateString('zh-CN',{timeZone:'Asia/Shanghai'}) : '—', <Typography.Text link={{ href:tenantHref(tenant, {}, params) }}>{translateLabel("详情")}</Typography.Text>,
    ] }))} empty="暂无匹配的租户" pagination={{ currentPage:page, pageSize:size, total:rows.length, pageSizeOpts:PAGE_SIZES, showTotal:true, showSizeChanger:true, onPageChange:page => update({ page:String(page) }), onPageSizeChange:size => update({ size:String(size), page:'' }) }}/></Card>
  </div>;
}
