import { useEffect, useState } from 'react';
import { Banner, Button, Card, Input, Toast, Typography } from './xa24/HaloUI.jsx';
import { IconPlus, IconSearch } from './xa24/HaloIcons.jsx';
import { PAGE_SIZES, normalizePageSize } from '../components/FilterControls';
import AdminPageHeading from './AdminPageHeading';
import AdminPageLoading from './AdminPageLoading';
import { EnterpriseTable } from './EnterpriseUI';
import EnterpriseDetails from './EnterpriseDetails';
import IndividualUsersPage from './IndividualUsersPage';
import UnitEditor from './UnitEditor';
import { unitArchiveIssue } from './enterprise';
import { OrganizationProjects } from './AdminProjects';
import { isManagedCustomerAccount } from './account-data-source';
import { defaultTenantHref, tenantHref, tenantListHref } from './access-control.mjs';
import { tenantModelCatalogue, tenantModelRules } from './tenant-service-settings.mjs';
import { canAccessPage } from './navigation.mjs';
import { useChannelText } from './channel-language';
import tenantsArtwork from './xa27-artwork/xaTenants.png';
import directoryIcon from './xa29-organization/overview.svg';
import launchIcon from './xa29-organization/jump.svg';

const currentParams = () => new URLSearchParams(location.hash.split('?')[1] || '');
const searchLabel = '搜索单位名称或单位 ID';

export default function CustomerPage({ state, internal, transact, transactIndividual, conflict, dirtyRef, modelApprovalEnabled }) {
  const t = useChannelText();
  const [params, setParams] = useState(currentParams);
  const [editor, setEditor] = useState(null);
  useEffect(() => {
    const sync = () => { setParams(currentParams()); setEditor(null); };
    addEventListener('hashchange', sync);
    return () => removeEventListener('hashchange', sync);
  }, []);

  const units = state.tenants.filter(unit => isManagedCustomerAccount(unit) && !unit.archivedAt);
  const entryHash = location.hash;
  const defaultHref = editor ? null : defaultTenantHref(entryHash, units[0]);
  useEffect(() => {
    if (defaultHref && location.hash === entryHash) location.replace(defaultHref);
  }, [defaultHref, entryHash]);

  const detailId = params.get('enterprise') || params.get('personal');
  const canWrite = !state.commerceReadOnly && !conflict && !state.storageError && ['平台管理员', '运营人员'].includes(state.currentRole);
  const canManageList = canWrite && !internal;
  const isProtected = item => item.id === state.spacePolicy?.internalTenantId;
  const query = params.get('q') || '';
  const size = normalizePageSize(params.get('size'));
  const rows = units.filter(item => (item.name + ' ' + item.id).toLowerCase().includes(query.trim().toLowerCase()));
  const page = Math.min(Math.max(1, Math.floor(Number(params.get('page'))) || 1), Math.ceil(rows.length / size) || 1);
  const unit = detailId ? units.find(row => row.type === '个人'
    ? row.ownerId === params.get('personal')
    : row.id === params.get('enterprise')) : rows[0];
  const navigate = (patch, replace = false) => {
    const next = currentParams();
    for (const [key, value] of Object.entries(patch)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    const hash = '#/admin-2/tenants' + (next.size ? '?' + next : '');
    if (replace) {
      history.replaceState(null, '', hash);
      setParams(next);
    } else location.hash = hash;
  };
  const choose = (kind, target, member) => setEditor({ kind, target, member });
  const newUnit = !detailId && params.get('create') === 'enterprise' && canManageList;
  const shownEditor = editor || (newUnit ? { kind:'create' } : null);
  const closeEditor = () => {
    setEditor(null);
    if (newUnit) navigate({ create:null, view:'list' }, true);
  };
  const directProjects = unit && params.get('tab') === 'projects'
    && canAccessPage(state.currentRole, 'projects', undefined, new URLSearchParams({ tenant:unit.id }));
  const authorizationCount = item => tenantModelRules(state, item, tenantModelCatalogue(state, item.id)).length;
  const listColumns = [
    { title:'单位名称', width:220 }, { title:'单位 ID', width:100 },
    { title:'已授权模型服务', width:150 }, { title:'备注', width:188 }, { title:'操作', width:102 },
  ];
  if (!internal && params.get('create') === 'personal') {
    return <IndividualUsersPage state={state} transact={transactIndividual} conflict={conflict}/>;
  }
  if (defaultHref) return <AdminPageLoading label={t('组织管理')}/>;

  const showFullList = !internal && !detailId && (params.get('view') === 'list' || newUnit);
  const hasDetailHeader = Boolean(params.get('create') || directProjects || params.get('organizationView') === 'audit');
  const details = unit ? <EnterpriseDetails key={unit.id} state={state} tenant={unit} params={params} modelApprovalEnabled={modelApprovalEnabled}
    navigate={navigate} canWrite={canWrite && unit.status !== '停用'} transact={transact}
    projects={directProjects && <OrganizationProjects state={state} tenant={unit} params={params} navigate={navigate}/>}
    onEdit={() => choose('edit', unit)} onAddAdmin={() => choose('admins', unit)}
    onDelete={canManageList && !isProtected(unit) ? () => choose('delete-unit', unit) : undefined}
    onRemoveAdmin={member => choose('remove-admin', unit, member)}/>
    : detailId
      ? <Banner type="warning" closeIcon={null} description={t('单位不存在或不可访问。', 'This unit was not found or cannot be accessed.')}/>
      : <Card className="unit-directory-empty"><p role="status">{t('暂无组织', 'No organizations')}</p></Card>;

  return <div className="admin-page-stack admin-enterprise-page unit-management">
    {!hasDetailHeader && <AdminPageHeading title={t('组织管理')} className="xa24-entry-header" artwork={tenantsArtwork}
      description={t('查看组织资料，维护部门和组织成员。', 'View organization information and manage departments and members.')}>
      {!internal && !showFullList && <Typography.Text link={{ href:tenantListHref(params) }}>
        {t('完整列表', 'Full list')}
      </Typography.Text>}
    </AdminPageHeading>}
    {(conflict || state.storageError) && <Banner type="warning" closeIcon={null}
      description={conflict ? t('数据已变化，请载入新版本后再操作。') : t('数据读取失败，请恢复数据后再操作。')}/>}
    {showFullList ? <Card padding={20}>
        <div className="unit-list-toolbar">
          <Button theme="solid" icon={<IconPlus size={14} aria-hidden="true"/>} disabled={!canManageList}
            onClick={() => choose('create')}>{t('新增单位', 'Add Unit')}</Button>
          <Input aria-label={t(searchLabel, 'Search by unit name or ID')} suffix={<IconSearch aria-hidden="true"/>}
            showClear value={query} placeholder={t(searchLabel, 'Search by unit name or ID')}
            onChange={q => navigate({ q, page:null }, true)}/>
        </div>
        <EnterpriseTable minWidth={760} columns={listColumns} empty={t('暂无单位', 'No units')}
          rows={rows.slice((page - 1) * size, page * size).map(item => ({
            id:item.id,
            cells:[
              <Typography.Text link={{ href:tenantHref(item, {}, params) }}>{item.name}</Typography.Text>,
              item.id,
              <Typography.Text link={{ href:tenantHref(item, {tab:'models'}, params) }}>{authorizationCount(item)}</Typography.Text>,
              item.notes || '—',
              <Button theme="borderless" type="danger" size="small" disabled={!canManageList || isProtected(item)}
                onClick={() => choose('delete-unit', item)}>{t('删除')}</Button>,
            ],
          }))}
          pagination={rows.length > 0 && { currentPage:page, pageSize:size, total:rows.length, pageSizeOpts:PAGE_SIZES,
            showTotal:true, showSizeChanger:true, onPageChange:page => navigate({ page }, true),
            onPageSizeChange:size => navigate({ size, page:null }, true) }}/>
      </Card> : hasDetailHeader ? details : <div className="unit-directory-layout">
      <div className="unit-directory-panel">
        <Card padding={20}>
          <div className="unit-panel-heading">
            <Typography.Title heading={5} component="h2"><img src={directoryIcon} alt=""/>{t('组织列表', 'Organizations')}</Typography.Title>
            <Button type="primary" theme="borderless" className="unit-directory-create" disabled={!internal && !canManageList}
              icon={<img src={launchIcon} alt=""/>} iconPosition="right"
              onClick={() => internal ? Toast.info(t('请前往 eStack 控制台新增组织。', 'Go to the eStack console to create an organization.')) : choose('create')}>
              {t('新增组织', 'New Organization')}
            </Button>
          </div>
          <Input aria-label={t(searchLabel, 'Search by unit name or ID')} className="unit-directory-search"
            suffix={<IconSearch aria-hidden="true"/>} showClear value={query}
            placeholder={t('搜索组织', 'Search organizations')} onChange={q => navigate({ q, page:null }, true)}/>
          <ul className="unit-directory-list" aria-label={t('组织列表', 'Organizations')}>
            {rows.map(item => <li key={item.id}>
              <a href={tenantHref(item, {}, params)} aria-current={item.id === unit?.id ? 'true' : undefined}
                title={item.name}>{item.name}</a>
            </li>)}
          </ul>
        </Card>
      </div>
      <div className="unit-directory-detail">{details}</div>
    </div>}
    {shownEditor && <UnitEditor key={shownEditor.kind + ':' + (shownEditor.target?.id || '')}
      state={state} {...shownEditor} dirtyRef={dirtyRef} transact={transact} close={closeEditor}
      allowed={['create', 'delete-unit'].includes(shownEditor.kind)
        ? canManageList && (shownEditor.kind === 'create' || !isProtected(shownEditor.target))
        : canWrite && shownEditor.target.status !== '停用'}
      grantCount={shownEditor.kind === 'delete-unit' ? authorizationCount(shownEditor.target) : 0}
      archiveIssue={shownEditor.kind === 'delete-unit' ? unitArchiveIssue(state, shownEditor.target) : null}
      complete={message => {
        if (shownEditor.kind === 'delete-unit' && detailId) navigate({ enterprise:null, personal:null, tab:null }, true);
        closeEditor();
        Toast.success(message);
      }}/>}
  </div>;
}
