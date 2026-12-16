import { approvalSubmissionHandled } from './admin-client.mjs';
import { useChannelText, useDisplayLabel } from './channel-language';
import { useRef, useState } from 'react';
import { Banner, Button, Input, Select, Space, Toast, Typography } from './xa24/HaloUI.jsx';
import { IconPlus, IconSearch } from './xa24/HaloIcons.jsx';
import { DEFAULT_PAGE_SIZE, PAGE_SIZES } from '../components/FilterControls';
import { activeCustomer } from '../service-access.mjs';
import { internalSpace } from '../operating-space.mjs';
import AdminStatus from './AdminStatus';
import AdminTable from './AdminTable';
import OrganizationModelPicker, { AuthorizationServiceName, modelAuthorizationMatches, modelSearchPlaceholder } from './OrganizationModelPicker';
import { CopyId } from './ServiceUI';
import { displayTime } from './model-management.js';
import { TENANT_SERVICE_LEVELS, tenantModelCatalogue, tenantModelRules, tenantServiceTransaction } from './tenant-service-settings.mjs';
import { createTenantModelAuthorizationDemo, shouldShowTenantAuthorizationDemo } from './tenant-model-authorization-demo.mjs';
import { EnterpriseDialog, EnterpriseTable } from './EnterpriseUI';
import './organization-model-authorization.css';

const { Text } = Typography;
const label = {
  level:'设置服务等级', 'open-models':'授权模型服务', 'remove-model':'移除授权', 'remove-models':'批量移除',
};
const levelOptions = TENANT_SERVICE_LEVELS.map(level=>({value:level,label:level}));

export function TenantServiceSettings(props) {
  const { section, state, tenant, modelApprovalEnabled } = props;
  if (section === 'models' && !modelApprovalEnabled && shouldShowTenantAuthorizationDemo(state, tenant)) {
    return <TenantModelAuthorizationDemo key={tenant.id} {...props}/>;
  }
  return <TenantServicePanel key={props.organizationView ? tenant.id : undefined} {...props}/>;
}

function TenantModelAuthorizationDemo({ state, tenant, ...props }) {
  const [demo, setDemo] = useState(() => createTenantModelAuthorizationDemo(tenant,state.spacePolicy));
  const demoTenant = { ...demo.tenants[0], status:tenant.status };
  const demoState = { ...demo, tenants:[demoTenant], currentRole:state.currentRole };
  const demoTransact = action => {
    const { changes:[{changes}] } = tenantServiceTransaction(demoState,action,Date.now(),state.admins?.find(row=>row.id===state.adminSession?.accountId)?.name);
    setDemo({...demo, tenants:[{...demoTenant,...changes}]});
  };
  return <TenantServicePanel {...props} state={demoState} tenant={demoTenant} transact={demoTransact}/>;
}

function TenantServicePanel({ state, tenant, section, canWrite, transact, organizationView }) {
  const labelWithDetail = useDisplayLabel();
  const translateLabel = useChannelText();
  const [editor,setEditor] = useState(null);
  const [query,setQuery] = useState('');
  const [page,setPage] = useState(1);
  const [size,setSize] = useState(DEFAULT_PAGE_SIZE);
  const [saving,setSaving] = useState(false);
  const [error,setError] = useState('');
  const [pickerQuery,setPickerQuery] = useState('');
  const [selectedIds,setSelectedIds] = useState([]);
  const authorizeButton = useRef(null);
  const writable = canWrite && state.currentRole==='平台管理员' && activeCustomer(tenant);
  const internal = internalSpace(state.spacePolicy,tenant);
  const catalogue = section==='models' ? tenantModelCatalogue(state,tenant.id) : new Map();
  const rules = section==='models' ? tenantModelRules(state,tenant,catalogue) : [];
  const models = new Map(state.models.map(model=>[model.id,model]));
  const opened = new Set(rules.map(rule=>rule.modelId));
  const name = id => catalogue.get(id)?.service?.name || models.get(id)?.name || id;
  const codes = id => [...(catalogue.get(id)?.calls || [])].join('、') || models.get(id)?.modelId || id;
  const eligible = [...catalogue].filter(([,model])=>model.availability);
  const options = eligible.filter(([id])=>!opened.has(id))
    .map(([id])=>({value:id,label:labelWithDetail(name(id), codes(id))}));
  const serviceRow = id => ({ id, name:name(id),
    callIds:[...(catalogue.get(id)?.calls || [])].join('、') || models.get(id)?.modelId || '',
    serviceIds:[...(catalogue.get(id)?.serviceIds || [])].join('、') });
  const searchTerm = query.trim().toLowerCase();
  const rows = rules.filter(({modelId})=>organizationView ? modelAuthorizationMatches(serviceRow(modelId),searchTerm)
    : [name(modelId),codes(modelId),modelId].some(value=>value.toLowerCase().includes(searchTerm)));
  const current = Math.min(page,Math.max(1,Math.ceil(rows.length/size)));
  const currentSelected = selectedIds.filter(id=>opened.has(id));
  const pagination = {currentPage:current,pageSize:size,total:rows.length,pageSizeOpts:PAGE_SIZES,showTotal:true,showSizeChanger:true,
    onPageChange:setPage,onPageSizeChange:value=>{setSize(value);setPage(1);}};

  const open = (operation,data) => { setError(''); setPickerQuery(''); setEditor({operation,revision:state.revision,data}); };
  const set = (field,value) => setEditor(previous=>({...previous,data:{...previous.data,[field]:value}}));
  const dismiss = () => {
    setEditor(null);
    if (editor.operation==='open-models') requestAnimationFrame(() => authorizeButton.current?.focus());
  };
  const close = () => { if (!saving) dismiss(); };
  const authorize = event => {
    authorizeButton.current=event.currentTarget;
    open('open-models',{modelIds:[]});
  };
  const search = value => {setQuery(value);setPage(1);setSelectedIds([]);};
  async function submit(event) {
    event.preventDefault();
    if (!writable || saving) return;
    const { operation,revision,data } = editor;
    setError('');
    setSaving(true);
    try {
      await transact({type:'tenantServiceSettings',tenantId:tenant.id,operation,data},revision);
      if (operation==='open-models') { setQuery(''); setPage(1); }
      if (operation==='remove-models') setSelectedIds([]);
      if (operation==='remove-model') setSelectedIds(ids=>ids.filter(id=>id!==data.modelId));
      dismiss();
      Toast.success(({level:'服务等级已保存','open-models':'已授权','remove-model':'已移除授权','remove-models':'已移除授权'})[operation]);
    } catch (issue) {
      if (issue.approval) dismiss();
      else if (!approvalSubmissionHandled(issue)) setError(issue.message);
    }
    finally { setSaving(false); }
  }

  const { operation,data } = editor || {};
  const removing = operation==='remove-model' || operation==='remove-models';
  const organizationPicker = organizationView && operation==='open-models';
  const picking = !organizationView && internal && operation==='open-models';
  const pickerTerm = pickerQuery.trim().toLowerCase();
  const services = picking ? (state.marketModelServices || []).filter(service =>
    [service.name, service.callId].some(value => value.toLowerCase().includes(pickerTerm))) : [];
  const selectable = id => {
    const entry = catalogue.get(id);
    return Boolean(entry?.availability) && !opened.has(id)
      && (!organizationView || !internal || entry.service?.independentService === true);
  };
  const submitDisabled = !writable || operation==='level' && !data.level || operation==='open-models' &&
    (!data.modelIds.length || (picking || organizationPicker) && !data.modelIds.every(selectable));
  return <>
    {section==='level' && <Space wrap>
      <Text>{tenant.serviceLevel || '未设置'}</Text>
      {writable && <Button theme="borderless" size="small" onClick={()=>open('level',{
        level:TENANT_SERVICE_LEVELS.includes(tenant.serviceLevel) ? tenant.serviceLevel : undefined,
      })}>设置等级</Button>}
    </Space>}
    {section==='models' && organizationView && <section className="organization-model-authorization">
      <div className="organization-model-toolbar">
        <Space wrap>
          {writable && <>
            <Button theme="solid" icon={<IconPlus aria-hidden="true"/>} onClick={authorize}>{translateLabel('添加模型授权服务', 'Add model services')}</Button>
            <Button theme="light" disabled={!currentSelected.length} onClick={()=>open('remove-models',{modelIds:currentSelected})}>
              {translateLabel('批量移除', 'Remove selected')}
            </Button>
          </>}
        </Space>
        <Input className="organization-model-search" value={query} showClear onChange={search} suffix={<IconSearch aria-hidden="true"/>}
          aria-label={translateLabel(modelSearchPlaceholder, 'Search by service name, model ID, or service ID')}
          placeholder={translateLabel(modelSearchPlaceholder, 'Search by service name, model ID, or service ID')}/>
      </div>
      <AdminTable rowKey="id" aria-label={translateLabel('模型授权')} scroll={{x:'max(100%, 840px)'}} pagination={pagination}
        empty={searchTerm ? '暂无匹配的模型服务' : '当前单位暂无已授权的模型服务'}
        dataSource={rows.slice((current-1)*size,current*size).map(({modelId})=>serviceRow(modelId))}
        rowSelection={writable ? {width:64,selectedRowKeys:currentSelected,onChange:ids=>setSelectedIds(ids || []),
          getCheckboxProps:row=>({'aria-label':translateLabel('选择模型服务')+' '+row.name})} : undefined}
        columns={[
          {title:'模型服务名称 / 模型服务 ID',width:216,render:(_,row)=><AuthorizationServiceName row={row}/>},
          {title:'模型 ID',render:(_,row)=>row.callIds ? <CopyId value={row.callIds}/> : '—'},
          {title:'服务状态',render:(_,row)=><AdminStatus value={catalogue.has(row.id)
            ? catalogue.get(row.id).listed ? '服务中' : '已停服' : '暂不可用'}/>},
          {title:translateLabel('授权时间', 'Authorized at'),render:(_,row)=>displayTime(tenant.modelAuthorizationAudit?.[row.id]?.grantedAt)},
          {title:translateLabel('授权人', 'Authorized by'),render:(_,row)=>tenant.modelAuthorizationAudit?.[row.id]?.grantedBy || '—'},
          {title:'操作',render:(_,row)=>writable ? <Button theme="borderless" size="small" aria-label={translateLabel('移除授权')+' '+row.name}
            onClick={()=>open('remove-model',{modelId:row.id})}>{translateLabel('移除授权')}</Button> : '—'},
        ]}/>
    </section>}
    {section==='models' && !organizationView && <>
      <div className="admin-page-heading">
        <Input className="admin-list-search" aria-label="搜索已授权的模型服务" prefix={<IconSearch aria-hidden="true"/>}
          placeholder="搜索模型服务名称或模型 ID" value={query} onChange={value=>{setQuery(value);setPage(1);}} showClear/>
        <Space wrap>
          {writable && <Button theme="solid" onClick={authorize}>{translateLabel("授权模型服务")}</Button>}
        </Space>
      </div>
      <EnterpriseTable columns={['模型服务','状态','操作']}
        rows={rows.slice((current-1)*size,current*size).map(({modelId})=>({id:modelId,cells:[
          <div className="admin-table-record"><Text>{name(modelId)}</Text><Text type="tertiary" size="small">{codes(modelId)}</Text></div>,
          <AdminStatus value={catalogue.get(modelId)?.availability || (catalogue.get(modelId)?.service ? '已停服' : '暂不可用')}/>,
          writable ?
            <Button size="small" theme="borderless" type="danger" aria-label={'移除授权 '+name(modelId)}
              onClick={()=>open('remove-model',{modelId})}>{translateLabel("移除授权")}</Button>
          : '—',
        ]}))} empty={query.trim() ? '暂无匹配的模型服务' : '当前组织暂无已授权的模型服务'}
        pagination={pagination}/>
    </>}
    {organizationPicker && <OrganizationModelPicker rows={eligible.filter(([id])=>selectable(id)).map(([id])=>serviceRow(id))}
      modelIds={data.modelIds} onChange={ids=>set('modelIds',ids)} cancel={close} submit={submit} saving={saving} disabled={submitDisabled} error={error}/>}
    {editor && !organizationPicker && <EnterpriseDialog title={translateLabel(label[operation])} wide={picking} close={close} closeOnEsc={!saving}
      footer={<><Button onClick={close} disabled={saving}>{translateLabel("取消")}</Button>
        {(operation!=='open-models' || picking || options.length>0) && <Button form={'tenant-service-'+section} htmlType="submit"
          theme="solid" type={removing ? 'danger' : 'primary'} loading={saving} disabled={submitDisabled}>
          {translateLabel(removing ? '确认移除' : operation==='open-models' && !picking ? '授权' : '保存')}
        </Button>}</>}>
      <form id={'tenant-service-'+section} className="admin-analytics-fields" onSubmit={submit}>
        {operation==='level' && <Select aria-label={translateLabel("服务等级")} optionList={levelOptions} value={data.level}
          placeholder="请选择服务等级" onChange={value=>set('level',value)} disabled={saving}/>}
        {picking && <>
          <Input autoFocus disabled={saving} value={pickerQuery} onChange={setPickerQuery} showClear
            prefix={<IconSearch aria-hidden="true"/>} aria-label={translateLabel('搜索模型服务名称或模型 ID')}
            placeholder={translateLabel('搜索模型服务名称或模型 ID')}
            onKeyDown={event=>{ if (event.key==='Enter') event.preventDefault(); }}/>
          <AdminTable rowKey="id" dataSource={services} pagination={false} scroll={{x:'max(100%, 640px)',y:360}}
            empty={pickerTerm ? '暂无匹配的模型服务' : '暂无模型服务'}
            rowSelection={{ selectedRowKeys:data.modelIds, onChange:ids=>set('modelIds',(ids || []).filter(selectable)),
              getCheckboxProps:row=>({disabled:saving || !writable || !selectable(row.id),
                'aria-label':translateLabel('选择模型服务')+' '+row.name}) }}
            columns={[
              {title:'模型服务名称',dataIndex:'name'},
              {title:'模型 ID',dataIndex:'callId'},
              {title:'服务状态',render:(_,row)=><AdminStatus value={row.listed ? '服务中' : '已停服'}/>},
              {title:'授权状态',render:(_,row)=><AdminStatus value={opened.has(row.id) ? '已授权' : row.independentService ? '未授权' : '由原服务管理'}/>},
            ]}/>
        </>}
        {operation==='open-models' && !picking && (options.length
          ? <Select aria-label="选择模型服务" multiple filter showClear optionList={options} value={data.modelIds}
              placeholder="搜索并选择可授权的模型服务" onChange={value=>set('modelIds',value || [])} disabled={saving}/>
          : <Text type="secondary">{translateLabel(eligible.length
            ? '符合条件的模型服务均已授权。'
            : '请先上架模型服务，并将当前组织加入销售范围。')}</Text>)}
        {operation==='remove-model' && <Text>{organizationView
          ? translateLabel('移除后该单位不能调用「{service}」，历史用量保留。','This organization will lose access to “{service}”. Usage history is retained.').replace('{service}',name(data.modelId))
          : <>移除「{name(data.modelId)}」后，该组织下的项目将无法调用此模型。</>}</Text>}
        {operation==='remove-models' && <Text>{translateLabel('确定移除所选的 {count} 项模型授权？移除后该单位将无法调用这些服务，历史用量保留。',
          'Remove the {count} selected authorizations? This organization will lose access to those services. Usage history is retained.').replace('{count}',data.modelIds.length)}</Text>}
        {error && <Banner type="danger" closeIcon={null} description={error}/>}
      </form>
    </EnterpriseDialog>}
  </>;
}
