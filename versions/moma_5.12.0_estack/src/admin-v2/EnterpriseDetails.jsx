import { useState } from 'react';
import { UserRound } from 'lucide-react';
import { useChannelText } from './channel-language';
import { Banner, Button, Card, Tabs, Typography } from './xa24/HaloUI.jsx';
import { IconLayers, IconPlus, IconShield } from './xa24/HaloIcons.jsx';
import { PAGE_SIZES } from '../components/FilterControls';
import { EnterpriseTable } from './EnterpriseUI';
import { enterpriseAdmins, enterpriseDisplayValue } from './enterprise';
import { TenantServiceSettings } from './TenantServiceSettings';
import TenantResources from './TenantResources';

const tabs = [
  ['admins', '单位管理员', UserRound],
  ['organization', '组织及成员', IconLayers],
  ['models', '模型授权', IconShield],
];
const time = value => value ? new Date(value).toLocaleString('zh-CN', { timeZone:'Asia/Shanghai', hour12:false }) : '—';

function UnitAdministrators({ state, tenant, canWrite, onAddAdmin, onRemoveAdmin }) {
  const t = useChannelText();
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(20);
  const personal = tenant.type === '个人';
  const members = enterpriseAdmins(state, tenant).filter(member => member.status === '正常');
  if (personal && tenant.ownerId && !members.some(member => member.userId === tenant.ownerId)) {
    members.push({ id:tenant.ownerId, userId:tenant.ownerId });
  }
  const current = Math.min(page, Math.ceil(members.length / size) || 1);
  const rows = members.slice((current - 1) * size, current * size).map(member => {
    const user = state.users.find(row => row.id === member.userId);
    return { id:member.id, cells:[
      enterpriseDisplayValue('adminName', user?.name || member.name) || t('未填写'),
      user?.login || t('未填写'),
      enterpriseDisplayValue('phone',user?.phone) || t('未填写'),
      enterpriseDisplayValue('email',user?.email) || t('未填写'),
      <Button size="small" theme="borderless" type="danger" disabled={!canWrite || personal}
        onClick={() => onRemoveAdmin(member)}>{t('移除')}</Button>,
    ] };
  });
  return <>
    <div className="unit-admin-toolbar">
      <Button theme="solid" icon={<IconPlus size={14} aria-hidden="true"/>} disabled={!canWrite || personal} onClick={onAddAdmin}>
        {t('添加单位管理员', 'Add Unit Administrators')}
      </Button>
    </div>
    <EnterpriseTable minWidth={760} columns={['姓名','登录账号','手机号','邮箱','操作']} rows={rows}
      empty={t('暂无单位管理员', 'No unit administrators')} pagination={members.length > 0 && { currentPage:current, pageSize:size,
        total:members.length, pageSizeOpts:PAGE_SIZES, showTotal:true, showSizeChanger:true,
        onPageChange:setPage, onPageSizeChange:value => { setPage(1); setSize(value); } }}/>
  </>;
}

export default function EnterpriseDetails({ state, tenant, params, navigate, canWrite, transact, projects, onEdit, onAddAdmin, onRemoveAdmin }) {
  const t = useChannelText();
  const canManageResources = state.currentRole === '平台管理员' && tenant.status !== '停用';
  const requested = params.get('tab');
  const audit = params.get('organizationView') === 'audit';
  const tab = tabs.some(([key]) => key === requested) ? requested : 'admins';
  const facts = [
    ['单位名称', tenant.name], ['单位 ID', tenant.id], ['创建时间',time(tenant.createdAt)],
    ['最近更新',time(tenant.updatedAt)], ['备注',tenant.notes?.trim() || '—'],
  ];
  return <>
    <Card padding={20} className="unit-basic-card">
      <div className="unit-basic-heading">
        <Typography.Title heading={5} component="h1">{t('基本资料')}</Typography.Title>
        <Button disabled={!canWrite} onClick={onEdit}>{t('编辑')}</Button>
      </div>
      <dl>{facts.map(([label, value]) => <div key={label}><dt>{t(label)}</dt>
        <dd className={label === '单位 ID' ? 'unit-detail-id' : undefined} title={label === '单位 ID' ? value : undefined}>{value}</dd>
      </div>)}</dl>
    </Card>
    <Card padding={0} bodyStyle={{ padding:'6px 20px 20px' }} className="unit-tabs-card">
      {projects || (audit && canManageResources ? <TenantResources tenantId={tenant.id} tab="audit" embedded/> :
      <Tabs className="unit-detail-tabs" activeKey={tab} keepDOM={false} aria-label={t('组织管理')}
        onChange={value => navigate({tab:value === 'admins' ? '' : value, organizationView:''})}>
        {tabs.map(([key, label, Icon]) => <Tabs.TabPane key={key} itemKey={key}
          tab={<span className="unit-tab-label"><Icon size={14} aria-hidden="true"/>{t(label)}</span>}>
          {key === 'admins' && <UnitAdministrators state={state} tenant={tenant} canWrite={canWrite}
            onAddAdmin={onAddAdmin} onRemoveAdmin={onRemoveAdmin}/>}
          {key === 'organization' && (canManageResources && tenant.type !== '个人'
            ? <TenantResources tenantId={tenant.id} tab="members" embedded organizationView/>
            : <Banner type="info" closeIcon={null} description={t('当前单位无可管理的组织成员。', 'There are no organization members to manage for this unit.')}/>)}
          {key === 'models' && <TenantServiceSettings state={state} tenant={tenant} section="models"
            canWrite={canWrite && canManageResources} transact={transact} organizationView/>}
        </Tabs.TabPane>)}
      </Tabs>)}
    </Card>
  </>;
}
