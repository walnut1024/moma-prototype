import { useState } from 'react';
import { useChannelText, useDisplayLabel } from './channel-language';
import { Banner, Button, Card, Typography } from './xa24/HaloUI.jsx';
import { IconPlus } from './xa24/HaloIcons.jsx';
import { PAGE_SIZES } from '../components/FilterControls';
import { EnterpriseTable } from './EnterpriseUI';
import { enterpriseAdmins, enterpriseDisplayValue } from './enterprise';
import { TenantServiceSettings } from './TenantServiceSettings';
import TenantResources from './TenantResources';
import profileIcon from './xa29-organization/file.svg';
import membersIcon from './xa29-organization/members.svg';

const detailSections = [
  ['organization', '组织及成员', 'Organization and members'],
  ['admins', '单位管理员', 'Unit administrators'],
  ['models', '模型授权', 'Model authorization'],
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

export default function EnterpriseDetails({ state, tenant, params, navigate, canWrite, transact, projects, onEdit, onAddAdmin, onRemoveAdmin, onDelete, modelApprovalEnabled }) {
  const labelWithDetail = useDisplayLabel();
  const t = useChannelText();
  const canManageResources = state.currentRole === '平台管理员' && tenant.status !== '停用';
  const canShowMembers = canManageResources && tenant.type !== '个人';
  const requested = params.get('tab');
  const audit = params.get('organizationView') === 'audit';
  const defaultSection = canShowMembers ? detailSections[0] : detailSections[1];
  const section = detailSections.find(([key]) => key === requested) || defaultSection;
  const administratorNames = enterpriseAdmins(state, tenant).filter(member => member.status === '正常')
    .map(member => {
      const user = state.users.find(row => row.id === member.userId);
      return enterpriseDisplayValue('adminName', user?.name || member.name);
    }).filter(Boolean).join('、');
  const facts = [
    ['组织名称', 'Organization name', tenant.name],
    ['组织管理员', 'Organization administrator', administratorNames || '—'],
    ['创建时间', 'Created at', time(tenant.createdAt)],
    ['最近更新', 'Last updated', time(tenant.updatedAt)],
  ];
  return <>
    <Card padding={20} className="unit-basic-card">
      <div className="unit-panel-heading">
        <Typography.Title heading={5} component="h2"><img src={profileIcon} alt=""/>{t('基本资料')}</Typography.Title>
        <div className="unit-panel-actions">
          <Button disabled={!canWrite} onClick={onEdit}>{t('编辑')}</Button>
          {onDelete && <Button type="danger" theme="borderless" onClick={onDelete}>{t('删除')}</Button>}
        </div>
      </div>
      <dl>{facts.map(([label, english, value]) => <div key={label}>
        <dt>{t(label, english)}</dt><dd>{value}</dd>
      </div>)}
        <div className="unit-remark"><dt>{t('备注')}</dt><dd>{tenant.notes?.trim() || '—'}</dd></div>
      </dl>
    </Card>
    <Card padding={20} className="unit-sections-card">
      {projects || (audit && canManageResources ? <TenantResources tenantId={tenant.id} tab="audit" embedded/> :
      <>
        <div className="unit-panel-heading">
          <Typography.Title heading={5} component="h2"><img src={membersIcon} alt=""/>{t(section[1], section[2])}</Typography.Title>
          <div className="unit-panel-actions">
            {detailSections.filter(([key]) => section[0] !== key).map(([key, label, english]) =>
              <Button key={key} size="small" theme="borderless" onClick={() => navigate({
                tab:key === defaultSection[0] ? '' : key, organizationView:'',
              })}>{t(label, english)}</Button>)}
          </div>
        </div>
        {section[0] === 'admins' && <>
          <p className="unit-id">{labelWithDetail(t('单位 ID', 'Unit ID'), tenant.id)}</p>
          <UnitAdministrators state={state} tenant={tenant} canWrite={canWrite}
            onAddAdmin={onAddAdmin} onRemoveAdmin={onRemoveAdmin}/>
        </>}
        {section[0] === 'organization' && (canShowMembers
          ? <TenantResources tenantId={tenant.id} tab="members" embedded organizationView/>
          : <Banner type="info" closeIcon={null} description={t('当前单位无可管理的组织成员。', 'There are no organization members to manage for this unit.')}/>)}
        {section[0] === 'models' && <TenantServiceSettings state={state} tenant={tenant} section="models"
          canWrite={canWrite && canManageResources} transact={transact} modelApprovalEnabled={modelApprovalEnabled} organizationView/>}
      </>)}
    </Card>
  </>;
}
