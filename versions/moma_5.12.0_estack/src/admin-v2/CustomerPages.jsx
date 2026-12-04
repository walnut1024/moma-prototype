import { useChannelText } from './channel-language';
import { useEffect, useRef, useState } from 'react';
import { Banner, Button, Card, Input, Space, Spin, Typography } from './xa24/HaloUI.jsx';
import { IconPlus } from './xa24/HaloIcons.jsx';
import { PAGE_SIZES, normalizePageSize, FilterReset, FilterToolbar } from '../components/FilterControls';
import AdminPageHeading from './AdminPageHeading';
import { AdminSideSheet } from './AdminOverlay';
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
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerFilters, setDrawerFilters] = useState(null);
  useEffect(() => {
    const sync = () => {
      setParams(new URLSearchParams(location.hash.split('?')[1] || ''));
      setDrawerOpen(false);
    };
    addEventListener('hashchange', sync);
    return () => removeEventListener('hashchange', sync);
  }, []);
  const organizations = state.tenants.filter(isManagedCustomerAccount);
  const selectable = organizations.filter(tenant => ['企业', '政府'].includes(tenant.type) || (tenant.type === '个人' && tenant.ownerId));
  const entryHref = internal || state.storageError ? null : defaultTenantHref(selectable, params, state.spacePolicy?.internalTenantId);
  useEffect(() => {
    const [route, query] = location.hash.split('?');
    if (entryHref && /^#\/admin-2\/tenants\/?$/.test(route) && new URLSearchParams(query).toString() === params.toString()) {
      location.replace(entryHref);
    }
  }, [entryHref, params]);
  const canWrite = !state.commerceReadOnly && !conflict && !state.storageError && ['平台管理员', '运营人员'].includes(state.currentRole);
  const selected = selectable.find(tenant => tenant.type === '个人'
    ? tenant.ownerId === params.get('personal')
    : tenant.id === params.get('enterprise'));
  const listHref = tenantListHref(params);
  const switchFilters = new URLSearchParams(listHref.split('?')[1]);
  const listParams = drawerOpen ? drawerFilters ?? switchFilters : params;
  const update = patch => {
    const next = new URLSearchParams(listParams);
    for (const [key, value] of Object.entries(patch)) { if (value) next.set(key, value); else next.delete(key); }
    if (drawerOpen) {
      setDrawerFilters(next);
      return;
    }
    next.set('view', 'list');
    history.replaceState(null, '', '#/admin-2/tenants?' + next); setParams(next);
  };
  const openCreation = type => {
    const next = new URLSearchParams(selected ? params : switchFilters);
    next.set('create', type);
    location.hash = '#/admin-2/tenants?' + next;
  };
  const renderSwitcher = (disabled = false) => !internal && selected && selectable.length > 1 &&
    <div className="organization-heading-switcher"><Choice label="切换组织" showClear={false}
      value={selected.id} disabled={disabled}
      options={selectable.map(tenant => [tenant.id, tenant.name])}
      onChange={id => {
        const tenant = selectable.find(item => item.id === id);
        if (tenant && id !== selected.id) location.hash = tenantHref(tenant, {}, switchFilters);
      }}/></div>;
  const renderActions = (disabled = false) => !internal && <Space wrap>
    <Button disabled={disabled} aria-haspopup="dialog" aria-expanded={drawerOpen}
      onClick={() => setDrawerOpen(true)}>{translateLabel('全部组织')}</Button>
    <Button theme="solid" icon={<IconPlus size={12} aria-hidden="true"/>} disabled={disabled || !canWrite}
      onClick={() => openCreation('enterprise')}>{translateLabel('新建组织')}</Button>
  </Space>;

  const canOpenPersonal = appProfile.features.personalTenantCreation;
  const creating = params.get('create');
  const personalPage = !internal && (canOpenPersonal && creating === 'personal' || params.has('personal') && creating !== 'enterprise');
  const enterprisePage = internal || params.has('enterprise') || creating === 'enterprise';
  const detail = personalPage ? <IndividualUsersPage state={state} transact={transactIndividual} conflict={conflict}
    renderActions={renderActions} renderSwitcher={renderSwitcher}/> : enterprisePage
    ? <EnterprisePage {...props} renderActions={renderActions} renderSwitcher={renderSwitcher}/> : null;
  if (entryHref) return <Spin spinning aria-label={translateLabel('正在打开组织', 'Opening organization')}/>;
  if (detail && !drawerOpen) return <>{detail}</>;

  const q = listParams.get('q') || '', type = listParams.get('type') || '', status = listParams.get('status') || '';
  const source = listParams.get('source') || '';
  const rows = organizations.filter(tenant => (!source || accountDataSource(tenant) === source) && (!type || (type === '个人' ? tenant.type === '个人' : ['企业', '政府'].includes(tenant.type))) && (!status || tenant.status === status) && `${tenant.name} ${tenant.id}`.toLowerCase().includes(q.trim().toLowerCase()));
  const size = normalizePageSize(listParams.get('size')), page = Math.max(1, Math.min(Number(listParams.get('page')) || 1, Math.ceil(rows.length / size) || 1));
  const columns = [
    { title: '组织名称 / ID', width: drawerOpen ? 320 : 486 },
    { title: '组织类型', width: drawerOpen ? 132 : 233 },
    { title: '开户时间', width: drawerOpen ? 180 : 274 },
    { title: '操作', width: drawerOpen ? 112 : 184 },
  ];
  const organizationLink = tenant => ({
    href: tenantHref(tenant, {}, listParams),
    onClick: event => {
      if (drawerOpen && tenant.id === selected?.id && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
        event.preventDefault();
        setDrawerOpen(false);
      }
    },
  });
  const list = <><FilterToolbar className="enterprise-list-toolbar">
      {canOpenPersonal && state.spacePolicy?.personalEnabled !== false && <Button disabled={!canWrite}
        onClick={() => openCreation('personal')}>{translateLabel("开通个人组织")}</Button>}
      <Button theme="solid" icon={<IconPlus size={12} aria-hidden="true"/>} disabled={!canWrite}
        onClick={() => openCreation('enterprise')}>{translateLabel("新建组织")}</Button>
      <Choice translateOptions label="组织类型" value={type} options={[[ '', '全部类型' ], [ '政企', '政企' ], [ '个人', '个人' ]]} onChange={type => update({ type, page: '' })}/>
      <Choice translateOptions label="组织状态" value={status} options={[[ '', '全部状态' ], [ '正常', '已启用' ], [ '需关注', '需关注' ], [ '停用', '已冻结' ]]} onChange={status => update({ status, page: '' })}/>
      <Choice translateOptions label="数据来源" value={source || 'all'} options={accountDataSourceOptions} onChange={source => update({ source:source === "all" ? "" : source, page:"" })}/>
      {(q || type || status || source) && <FilterReset onClick={() => {
        update({ q:'', type:'', status:'', source:'', page:'' });
        search.current?.focus();
      }}/>}
      <Input ref={search} className="admin-list-search" aria-label="搜索组织" icon="search" showClear value={q}
        placeholder="搜索组织名称或组织 ID" onChange={q => update({ q, page: '' })}/>
    </FilterToolbar>
    <EnterpriseTable columns={columns} rows={rows.slice((page - 1) * size, page * size).map(tenant => ({ id:tenant.id, cells:[
      <div className="admin-table-record"><Typography.Text link={organizationLink(tenant)}>{tenant.name}</Typography.Text><Typography.Text code size="small" type="secondary">{tenant.id}</Typography.Text></div>,
      translateLabel(tenant.type), tenant.createdAt ? new Date(tenant.createdAt).toLocaleDateString('zh-CN',{timeZone:'Asia/Shanghai'}) : '—', <Typography.Text link={organizationLink(tenant)}>{translateLabel("详情")}</Typography.Text>,
    ] }))} empty="暂无匹配的组织" pagination={{ currentPage:page, pageSize:size, total:rows.length, pageSizeOpts:PAGE_SIZES, showTotal:true, showSizeChanger:true, onPageChange:page => update({ page:String(page) }), onPageSizeChange:size => update({ size:String(size), page:'' }) }}/></>;
  if (detail) return <>
    {detail}
    <AdminSideSheet visible title={translateLabel('全部组织')} placement="right" width={900}
      footer={null} closeOnEsc maskClosable onCancel={() => setDrawerOpen(false)}>
      {list}
    </AdminSideSheet>
  </>;
  return <div className="admin-page-stack admin-enterprise-page">
    <AdminPageHeading title={translateLabel("组织管理")} className="xa24-entry-header" artwork={tenantsArtwork}
      description={translateLabel('查看组织信息和模型服务授权。', 'Review organization information and model service authorizations.')}/>
    {(conflict || state.storageError) && <Banner type="warning" closeIcon={null} description={conflict ? '数据已变化，请载入新版本后再操作。' : '数据读取失败，请恢复数据后再操作。'}/>}
    <Card>{list}</Card>
  </div>;
}
