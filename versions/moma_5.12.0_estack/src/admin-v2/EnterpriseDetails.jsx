import { useChannelText } from './channel-language';
import { Button, Card, Tabs, Typography } from './xa24/HaloUI.jsx';
import { EnterpriseFacts, EnterpriseTable } from './EnterpriseUI';
import { enterpriseAdmins, enterpriseDisplayValue, enterpriseMetadataFields } from './enterprise';
import { TenantServiceSettings } from './TenantServiceSettings';
import TenantResources from './TenantResources';

const enterpriseTabs = {
  organization: '部门及成员',
  models: '模型授权',
  projects: '项目',
  admins: '管理员',
  info: '组织信息',
  audit: '操作记录',
};
const { Title } = Typography;
const time = value => value ? new Date(value).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai', hour12: false }) : '—';

function MetadataFacts({ title,tenant,fields }) {
  const rows = fields.filter(field=>tenant[field.key]).map(field=>[field.label,enterpriseDisplayValue(field.key,tenant[field.key])]);
  return rows.length>0 && <>
    <Title heading={5} component="h2">{title}</Title>
    <EnterpriseFacts rows={rows}/>
  </>;
}

function TenantAdministrators({ state, tenant, canWrite, onAddAdmin }) {
  const translateLabel = useChannelText();
  return <>
    <div className="admin-page-heading">
      <Title heading={5} component="h2">{translateLabel('管理员')}</Title>
      <Button theme="solid" disabled={!canWrite || tenant.status === '停用'} onClick={onAddAdmin}>
        {translateLabel('添加组织管理员')}
      </Button>
    </div>
    <EnterpriseTable columns={['姓名','登录账号','手机号','邮箱']} empty="暂无组织管理员"
      rows={enterpriseAdmins(state,tenant).map(member=>{
        const user = state.users.find(item=>item.id===member.userId);
        return {id:member.id,cells:[
          enterpriseDisplayValue('adminName',user?.name || member.name) || '未填写', user?.login || '未填写',
          enterpriseDisplayValue('phone',user?.phone) || '未填写', enterpriseDisplayValue('email',user?.email) || '未填写',
        ]};
      })}/>
  </>;
}

export default function EnterpriseDetails({ state, tenant, params, navigate, canWrite, transact, projects, editing, editForm, onEdit, onAddAdmin }) {
  const translateLabel = useChannelText();
  const canManageResources = state.currentRole==='平台管理员' && ['正常','需关注'].includes(tenant.status);
  const tabs = Object.entries(enterpriseTabs).filter(([id])=>{
    if (id === 'projects') return Boolean(projects);
    return canManageResources || !['organization', 'audit'].includes(id);
  });
  const detailTab = params.get('tab');
  const isAuditView = params.get('organizationView') === 'audit' && (!detailTab || detailTab === 'organization');
  const requestedTab = isAuditView ? 'audit' : detailTab;
  const tab = tabs.some(([id])=>id===requestedTab) ? requestedTab : tabs[0][0];
  const content = (
    <div className="admin-analytics-fields">
      {tab==='info' && (editing ? editForm : <>
        <div className="admin-page-heading">
          <Title heading={5} component="h2">{translateLabel('组织信息')}</Title>
          <Button disabled={!canWrite} onClick={onEdit}>{translateLabel('编辑信息')}</Button>
        </div>
        <EnterpriseFacts rows={[
          ['组织名称', tenant.name], ['组织 ID', tenant.id], ['组织类型', tenant.type],
          ['创建时间', time(tenant.createdAt)], ['最近更新', time(tenant.updatedAt)], ['备注', tenant.notes || '—'],
        ]}/>
        <MetadataFacts title="企业信息" tenant={tenant} fields={enterpriseMetadataFields.slice(0,2)}/>
        <MetadataFacts title="地域与行业" tenant={tenant} fields={enterpriseMetadataFields.slice(2,7)}/>
        <MetadataFacts title="业务联系" tenant={tenant} fields={enterpriseMetadataFields.slice(7)}/>
      </>)}
      {tab==='admins' && <TenantAdministrators state={state} tenant={tenant} canWrite={canWrite} onAddAdmin={onAddAdmin}/>}
      {['organization','audit'].includes(tab) && <TenantResources tenantId={tenant.id} embedded
        tab={tab === 'audit' ? 'audit' : 'members'}/>}
      {tab==='models' && <TenantServiceSettings state={state} tenant={tenant} section="models" canWrite={canWrite} transact={transact}/>}
      {tab==='projects' && projects}
    </div>
  );
  return <Card>
    <Tabs activeKey={tab} onChange={value=>navigate(value === 'audit'
      ? {tab:'',organizationView:'audit'} : {tab:value,organizationView:''})}>
      {tabs.map(([id, label]) => <Tabs.TabPane key={id} itemKey={id} tab={translateLabel(label)} disabled={editing}>
        {id===tab && content}
      </Tabs.TabPane>)}
    </Tabs>
  </Card>;
}
