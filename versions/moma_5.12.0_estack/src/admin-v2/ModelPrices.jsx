import { modelServiceDisplayId } from '../model-identities.mjs';
import { useChannelText } from './channel-language';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Choice, CopyId, Modal } from './ServiceUI';
import SalesAudience, { salesAudienceLabel } from './SalesAudience';
import ServiceListingDialog from './ServiceListingDialog';
import { offerKey, offerStage, providerOffer, salesPaused } from '../service-access.mjs';
import { serviceStatus } from './model-services-new';
import AdminStatus from './AdminStatus';
import Table, { AdminPagination } from './AdminTable';
import AdminPageHeading from './AdminPageHeading';
import ModelModuleHeading from './ModelModuleHeading';
import Descriptions from './AdminDescriptions';
import { Button, Card, Input, Space, Spin, Tabs, Toast, Typography } from './xa24/HaloUI.jsx';
import { Notice, serviceOperationsUi } from './ServiceUI';
import { useOperations } from './ModelOperationsUI';
import { CommercialDialog } from './ServiceWorkspaceDialogs';
import PricingFilters from './PricingFilters';
import { priceRecords, filterPricingRecords, operationsReturn } from './model-pricing-workspace';
import { offerSalesScope } from './service-sales';
import { displayTime, moneyDisplay, priceItems } from './model-management';
import { ModelServiceSaleDetail, ModelServiceSaleStatusDialog, modelServiceSaleAudience } from './ModelServiceSaleDialogs';
import { ModelAuthorizationDialog, ModelAuthorizationTargets, useModelAuthorization } from './ModelAuthorization';
import { activeModelServiceSalePrice, modelServiceSaleActive, modelServiceSaleStage } from './model-service-sale.mjs';
import { approvalSubmissionHandled, cloudAdminRequest } from './admin-client.mjs';
import { resourceId } from '../resource-id.mjs';
import artwork from './xa27-artwork/xaModelSales.png';
import './model-pricing-workspace.css';

const authorizationPageSizes = [10, 20, 50, 100];

export default function ModelPrices(props) {
  const translateLabel = useChannelText();
  const { state, readOnly, pricingOnly = false } = props;
  const unified = pricingOnly;
  const authorizationEnabled = unified && state.spacePolicy?.operatingMode === 'internal';
  const pageId = pricingOnly ? 'enterprise-model-prices' : 'model-prices';
  const apiPath = pricingOnly ? '/model-service-prices' : '/model-service-sales';
  const pageTitle = unified ? translateLabel('模型授权', 'Model Authorization') : translateLabel(pricingOnly ? '模型价格' : '模型售卖');
  const priceLabel = pricingOnly ? '模型内部价' : '模型刊例价';
  const priceVersionLabel = pricingOnly ? '模型内部价版本' : '模型刊例价版本';
  const pageOps = useOperations({ ...props, ...serviceOperationsUi }, pageId);
  const ops = { ...pageOps, can: pageOps.can && !readOnly };
  const { params, go } = ops;
  const authorization = useModelAuthorization(authorizationEnabled, state);
  const authorizationOps = { ...ops, can: authorizationEnabled && ops.can && state.currentRole === '平台管理员'
    && Boolean(authorization.scopes) && !authorization.loading && !authorization.error };
  const [authorizationId, setAuthorizationId] = useState(null);
  const authorizationTrigger = useRef(null);
  const [salesDialog, setSalesDialog] = useState(null);
  const [expandedPriceId, setExpandedPriceId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [saleWorkspace, setSaleWorkspace] = useState({ rows: [], loading: true, error: '' });
  const activeRead = useRef(null), activeWrite = useRef(false), pendingWrite = useRef(null);
  const refreshSales = useCallback(async () => {
    activeRead.current?.abort();
    const request = new AbortController();
    activeRead.current = request;
    setSaleWorkspace(current => ({ ...current, loading: true, error: '' }));
    try {
      const result = await cloudAdminRequest(apiPath, { signal: request.signal });
      if (!request.signal.aborted) setSaleWorkspace({ ...result, loading: false, error: '' });
    } catch (error) {
      if (!request.signal.aborted) setSaleWorkspace(current => ({ ...current, loading: false, error: error.message }));
    }
  }, [apiPath]);
  useEffect(() => {
    refreshSales();
    return () => activeRead.current?.abort();
  }, [refreshSales, state.revision]);

  const changeSale = async command => {
    if (!ops.can || activeWrite.current) return null;
    activeWrite.current = true;
    setBusy(true);
    const signature = JSON.stringify(command);
    const operationId = pendingWrite.current?.signature === signature ? pendingWrite.current.operationId : resourceId('operation');
    pendingWrite.current = { signature, operationId };
    try {
      const result = await cloudAdminRequest(apiPath, { method: 'POST', body: { ...command, operationId }, operationId });
      pendingWrite.current = null;
      ops.setError('');
      Toast.success(translateLabel(({ price: priceLabel + '已发布', start: '已开售', pause: '已停售', scope: '销售对象已保存' })[command.action]));
      await refreshSales();
      return result;
    } catch (error) {
      if (approvalSubmissionHandled(error)) {
        pendingWrite.current = null;
        return error.approval ? { approval: error.approval } : null;
      }
      if (error.status >= 400 && error.status < 500) pendingWrite.current = null;
      if (error.status === 409 || error.status === 404) await refreshSales();
      ops.setError(error.message);
      return null;
    } finally {
      setBusy(false);
      activeWrite.current = false;
    }
  };
  const legacySales = new Map(pricingOnly ? [] : priceRecords(state).map(row => [row.model_service_id, row]));
  const services = saleWorkspace.rows.map(row => {
    const identity = {
      id: row.id, modelKey: row.id, modelName: row.service.name, name: row.service.name,
      callId: row.service.callId, model_service_id: row.id, service: row.service,
    };
    if (row.legacyOfferId) {
      const legacy = legacySales.get(row.legacyOfferId);
      return legacy
        ? { ...legacy, ...identity, legacyServiceId: legacy.id }
        : { ...identity, unavailable: true, status: '待核对' };
    }
    const organizations = authorization.scopes?.get(row.id) || [];
    return { ...row, ...identity, independent: true, price: activeModelServiceSalePrice(row), organizations,
      ...(!pricingOnly && { status: modelServiceSaleStage[row.stage] }) };
  });
  const selectedId = params.get('service');
  useEffect(() => { setAuthorizationId(null); }, [selectedId]);
  const service = services.find(row => row.id === selectedId)
    || services.find(row => row.legacyServiceId === selectedId);
  const query = (params.get('q') || '').trim().toLowerCase();
  const authorizationFilter = authorizationEnabled ? params.get('filterStatus') : null;
  const authorizationKnown = authorizationEnabled && Boolean(authorization.scopes) && !authorization.error;
  const rows = filterPricingRecords(services, params, { supplier: false, status: !pricingOnly }).filter(row =>
    (!params.has('model') || row.modelId === params.get('model'))
    && (!authorizationFilter || authorizationKnown && (row.organizations.length ? 'authorized' : 'unauthorized') === authorizationFilter)
    && [row.modelName, row.name, row.callId, row.canonical_slug, row.model_service_id].join(' ').toLowerCase().includes(query));
  const pageSizeParam = Number(params.get('size'));
  const salesPageSize = unified && authorizationPageSizes.includes(pageSizeParam) ? pageSizeParam : 20;
  const page = Math.min(Math.max(1, Number.parseInt(params.get('page'), 10) || 1), Math.ceil(rows.length / salesPageSize) || 1);
  const pageRows = rows.slice((page - 1) * salesPageSize, page * salesPageSize);
  const requestedTab = params.get('tab');
  const tab = requestedTab === 'history' || ((!pricingOnly || unified) && requestedTab === 'scope') ? requestedTab : 'pricing';
  const back = operationsReturn(params.get('returnTo'));
  const model=service?.model,key=offerKey(service);
  const versions=model && !service.independent?state.modelSalePrices.filter(row=>row.modelId===model.id && (service.providerId?row.scope==='provider' && offerKey(row)===key:row.scope==='model')).slice().sort((a,b)=>b.version-a.version):[];
  const saleStage = row => offerStage(row.model, providerOffer(row.model, offerKey(row)));
  const onSale = row => ['gray', 'formal'].includes(saleStage(row)) && !salesPaused(row.model, offerKey(row));
  const configure = (row, tab = 'pricing') => go({
    service: row.id, tab, edit: tab === 'pricing' && ops.can && !row.price ? '1' : null,
  }, { preserveScroll: true });
  const authorizationRow = services.find(row => row.id === authorizationId);
  const authorizationButton = (row, inTable = false) => <Button theme={inTable ? 'borderless' : 'solid'} disabled={!authorizationOps.can}
    onClick={event => {
      authorizationTrigger.current = event.currentTarget;
      setAuthorizationId(row.id);
      void authorization.refresh();
    }}>{translateLabel('授权配置', 'Authorization Settings')}</Button>;
  const closeAuthorization = () => {
    setAuthorizationId(null);
    requestAnimationFrame(() => authorizationTrigger.current?.focus({ preventScroll: true }));
  };
  const detailHref = row => {
    const next = new URLSearchParams(params);
    next.set('service', row.id);
    next.set('tab', 'pricing');
    next.delete('edit');
    return `#/admin-2/${pageId}?${next}`;
  };
  const showSales = (row, stage) => {
    ops.proceed(() => {
      ops.setError('');
      setSalesDialog({ row, stage, revision: row.independent ? row.revision : row.model.updatedAt });
    });
  };
  const closeSales = () => ops.proceed(() => { setSalesDialog(null); ops.setError(''); });
  const saleRow = salesDialog && services.find(row => row.id === salesDialog.row.id && !row.unavailable);
  const saleActions = (row, inTable = false) => {
    const active = row.independent ? modelServiceSaleActive(row) : onSale(row);
    const canStart = !active || row.independent && row.stage === 'gray';
    const button = { size: inTable ? 'small' : undefined, theme: inTable ? 'borderless' : undefined, disabled: !ops.can || busy };
    return <>
      {canStart && <Button {...button}
        onClick={() => showSales(row, 'formal')}>{translateLabel('开售')}</Button>}
      {active && <Button {...button}
        onClick={() => showSales(row, 'pause')}>{translateLabel('停售')}</Button>}
      {(!row.independent || row.stage !== 'gray') && <Button {...button}
        onClick={() => showSales(row, 'gray')}>{translateLabel('灰度开售')}</Button>}
    </>;
  };
  const itemColumns = [
    {title:'计费项',width:218,render:(_,row)=><div>{translateLabel(row.item?.name) || '—'}{row.item?.condition && <Typography.Paragraph type="tertiary">{row.item.condition}</Typography.Paragraph>}</div>},
    {title:translateLabel(priceLabel),width:128,align:'right',render:(_,row)=>row.item?.amount == null
      ? translateLabel(!row.price && !row.unavailable ? '待配置' : '—') : moneyDisplay(row.item.amount)},
    {title:'计费单位',width:156,render:(_,row)=>translateLabel(row.item?.unit) || '—'},
    {title:'货币',width:82,render:(_,row)=>row.item?.currency || '—'},
  ];
  const recordCell = render => (_, row) => render(row);
  const columns = [
    {title:'模型服务名称 / 模型服务 ID',width:unified ? 186 : 196,render:recordCell(row=><div className="sp-model-service">
      <Typography.Text link={{ href: detailHref(row) }}>{row.modelName}</Typography.Text>
      <CopyId value={modelServiceDisplayId(row.model_service_id)} label="模型服务 ID" ellipsis={{showTooltip:true}}/>
    </div>)},
    {title:'模型 ID',width:unified ? 142 : 151,render:recordCell(row=>row.callId ? <CopyId value={row.callId} label="模型 ID" ellipsis={{showTooltip:true}}/> : '待配置')},
    { title:'服务状态',width:unified ? 96 : 106,render:(_,row)=>row.unavailable ? '—' : <AdminStatus value={serviceStatus(row.service)}/> },
    {title:translateLabel(priceVersionLabel),width:unified ? 143 : 126,render:recordCell(row=>{
      if (row.unavailable) return '—';
      if (!row.price) return translateLabel('待配置');
      const label = `v${row.price.version}`;
      return priceItems(row.price,row.model).length ? <Button theme="borderless" size="small"
        className="sp-price-version" aria-label={translateLabel(pricingOnly ? '查看内部价明细' : '查看刊例价明细') + ' ' + row.modelName + ' ' + label}
        aria-expanded={expandedPriceId === row.id} onClick={()=>setExpandedPriceId(current=>current === row.id ? null : row.id)}>{label}</Button> : label;
    })},
    ...(unified ? [
      {title:translateLabel('授权状态', 'Authorization Status'),width:120,render:recordCell(row =>
        authorizationKnown ? <AdminStatus value={row.organizations.length ? '已授权' : '未授权'}/> : '—')},
      {title:translateLabel('授权对象', 'Authorized Organizations'),width:290,render:recordCell(row =>
        <Button theme="borderless" size="small" className="sp-sale-scope" onClick={() => configure(row, 'scope')}>
          {authorizationKnown ? row.organizations.map(tenant => tenant.name).join('、')
            || translateLabel('暂无授权对象', 'No authorized organizations') : '—'}
        </Button>)},
    ] : !pricingOnly ? [{title:'售卖状态',width:132,render:recordCell(row=><Space wrap spacing={4}>
      <AdminStatus value={row.status} color={row.status === '灰度在售' ? 'blue' : undefined}/>
      {!row.price && !row.unavailable && (<span className="sp-sale-unavailable">{translateLabel('不可售')}</span>)}
    </Space>)},
    {title:'销售对象',width:231,render:recordCell(row=>row.unavailable ? '—' : <Button theme="borderless" size="small" className="sp-sale-scope"
      onClick={() => configure(row, 'scope')}>{translateLabel(row.independent ? modelServiceSaleAudience(state, row) : salesAudienceLabel(state, offerSalesScope(row.model, offerKey(row))))}</Button>)}] : []),
    {title:'操作',width:unified ? 200 : pricingOnly ? 162 : 236,className:"sp-sale-actions",render:recordCell(row=>row.unavailable ? '—' :
      <div className={pricingOnly ? 'sp-sale-row-actions' : 'sp-sale-row-actions sp-commercial-sale-row-actions'}>
        <Button theme="borderless" onClick={() => configure(row)}>{translateLabel(readOnly ? '查看配置'
          : pricingOnly ? row.price ? '维护模型内部价' : '配置模型内部价' : row.price ? '维护模型刊例价' : '配置模型刊例价')}</Button>
        {!pricingOnly && saleActions(row, true)}
        {unified && authorizationButton(row, true)}
      </div>)},
  ];
  const detail = params.has('service');
  const meteringButton = <Button onClick={()=>go({returnTo:location.hash,tab:'scenario'},{base:'tariff-dictionary',reset:true})}>{translateLabel("计量配置")}</Button>;
  const detailActions = <>
    {!back && <Button onClick={() => go({ service: null, tab: null, edit: null }, { preserveScroll: true })}>{pricingOnly
      ? unified ? translateLabel('返回模型授权', 'Back to Model Authorization') : translateLabel('返回模型价格', 'Back to Model Pricing')
      : translateLabel('返回模型售卖')}</Button>}
    {back && <Button onClick={()=>ops.proceed(()=>{location.hash=back;})}>{translateLabel("返回来源页面")}</Button>}
    {meteringButton}
  </>;
  return <div className="admin-page-stack semi-services">
    {(!detail || !service?.independent || service.unavailable) && <ModelModuleHeading module="prices" className={detail ? 'xa24-detail-header' : 'xa24-entry-header'}
      artwork={detail ? undefined : artwork} title={service?.name || pageTitle}
      description={unified ? !detail && translateLabel('查看模型授权状态，配置模型内部价和授权对象。', 'Review model authorization and configure internal prices and authorized organizations.') : pricingOnly ? (detail ? null : translateLabel(
        '配置各模型服务的单价。员工使用模型时，系统按实际用量和对应单价计算消耗的额度。',
        'Set a unit price for each model service. When employees use a model, the system calculates quota consumption based on actual usage and the corresponding unit price.',
      )) : !detail ? translateLabel('查看模型售卖状态，配置价格和销售范围。', 'Review sale status, configure pricing and sales scope.') : undefined}>
      {detail && <div className="sp-actions">{detailActions}{service && !service.unavailable && !pricingOnly && saleActions(service)}</div>}
    </ModelModuleHeading>}
    {saleWorkspace.error && <Notice error>{saleWorkspace.error}<Button theme="borderless" onClick={refreshSales}>{pricingOnly
      ? translateLabel('载入最新价格', 'Load latest prices') : '载入最新售卖'}</Button></Notice>}
    {authorizationEnabled && authorization.error && <Notice error>{authorization.error}
      <Button theme="borderless" onClick={authorization.refresh}>{translateLabel('载入最新授权配置', 'Load latest authorization settings')}</Button>
    </Notice>}
    {detail ? service ? service.unavailable ? <Notice error>暂无法读取该模型服务的原售卖配置。</Notice> : service.independent ? <>
      <AdminPageHeading title={service.modelName}>
        <div className="sp-actions">{detailActions}{!pricingOnly && saleActions(service)}</div>
      </AdminPageHeading>
      <Card padding={20}>
        <ModelServiceSaleDetail state={state} row={service} ops={ops}
          change={changeSale} busy={busy} tab={tab} pricingOnly={pricingOnly}
          authorizationAction={unified ? authorizationButton(service) : null}
          authorizationStatus={authorizationKnown ? service.organizations.length ? '已授权' : '未授权' : '—'}
          authorizationTargets={unified ? authorizationKnown
            ? <ModelAuthorizationTargets organizations={service.organizations}/>
            : authorization.loading ? <Spin/> : <Typography.Text type="secondary">—</Typography.Text> : null}/>
      </Card>
    </> : <Card>
      <div className="ss-body">
      <Descriptions data={[{key:'模型服务 ID',value:<CopyId value={modelServiceDisplayId(service.model_service_id)} label="模型服务 ID"/>},{key:'模型编码',value:service.canonical_slug},{key:'模型 ID',value:service.callId || '待配置'},{key:'服务状态',value:<AdminStatus value={serviceStatus(service.service)}/>},{key:'售卖状态',value:<Space><AdminStatus value={service.status}/>{!service.price && <AdminStatus value="不可售"/>}</Space>},{key:'模型刊例价版本',value:service.price?`v${service.price.version}`:'待配置'}]}/>
      <Tabs activeKey={tab} keepDOM={false} onChange={tab=>go({tab,edit:null},{preserveScroll:true})}>
        <Tabs.TabPane itemKey="pricing" tab={translateLabel("模型刊例价配置")}><div className="ss-tab-content ss-body"><CommercialDialog key={service.id+params.get('edit')} state={state} model={model} providerId={key} ops={ops} readOnly={readOnly || params.get('edit')!=='1'} onEdit={()=>go({edit:'1'},{preserveScroll:true})} close={()=>ops.proceed(()=>go({edit:null},{saved:true,preserveScroll:true}))}/></div></Tabs.TabPane>
        <Tabs.TabPane itemKey="scope" tab={translateLabel("销售对象")}>
          <SalesAudience key={service.id + ':' + model.updatedAt} state={state} service={service} ops={ops}/>
        </Tabs.TabPane>
        <Tabs.TabPane itemKey="history" tab={translateLabel("变更记录")}><div className="ss-tab-content ss-body"><Typography.Title heading={5}>{translateLabel("模型刊例价版本")}</Typography.Title><Table size="small" rowKey="id" dataSource={versions} pagination={false} scroll={{x:760,y:420}} empty="尚无模型刊例价版本。" columns={[{title:'模型刊例价版本 ID',dataIndex:'id',width:280,render:value=><CopyId value={value} label="模型刊例价版本 ID"/>},{title:'版本',dataIndex:'version',width:80},{title:'生效时间',dataIndex:'effectiveAt',width:180,render:displayTime},{title:'计费项与模型刊例价',render:(_,version)=>priceItems(version,model).map((item,index)=><Typography.Paragraph key={index}>{item.name}：{moneyDisplay(item.amount)} {item.currency} / {item.unit}</Typography.Paragraph>)}]}/></div></Tabs.TabPane>
      </Tabs>
      </div>
    </Card> : saleWorkspace.loading ? <Spin /> : <Notice error>{pricingOnly
      ? translateLabel('该模型服务不存在或已归档。', 'This model service was not found or has been archived.')
      : '指定售卖不存在或已归档，请返回模型售卖列表。'}</Notice> : <Card padding={20}>
      {unified ? <div className="sp-authorization-filters admin-list-toolbar">
        <Input value={params.get('q') || ''} icon="search" showClear
          aria-label={translateLabel('搜索模型授权', 'Search model authorization')}
          placeholder={translateLabel('搜索模型服务名称、模型服务 ID 或模型 ID', 'Search by Service Name, Service ID, or Model ID')}
          onChange={value => go({ q: value || null, page: null }, { replace: true, preserveScroll: true })}/>
        <Choice label={translateLabel('授权状态', 'Authorization Status')} disabled={!authorizationEnabled} value={authorizationFilter || ''}
          placeholder={translateLabel('全部授权状态', 'All Authorization States')}
          options={[
            ['all', translateLabel('全部授权状态', 'All Authorization States')],
            ['unauthorized', translateLabel('未授权', 'Unauthorized')],
            ['authorized', translateLabel('已授权', 'Authorized')],
          ]}
          onChange={value => go({ filterStatus: value === 'all' ? null : value, page: null }, { replace: true, preserveScroll: true })}/>
      </div> : <PricingFilters records={services} ops={ops} kind={pricingOnly ? 'enterprise-price' : 'price'} action={meteringButton}/>}
      <Table className="sp-sales-table" size="small" rowKey={'id'} pagination={false}
        scroll={{x:unified ? 'max(100%, 1145px)' : pricingOnly ? 'max(100%, 741px)' : 'max(100%, 1178px)',y:'calc(100vh - 330px)'}}
        dataSource={pageRows}
        empty={saleWorkspace.loading
          ? (pricingOnly ? translateLabel('正在加载模型价格', 'Loading model prices') : '正在加载模型售卖')
          : '没有符合条件的记录'} columns={columns}
        expandedRowKeys={expandedPriceId ? [expandedPriceId] : []} hideExpandedColumn
        expandedRowRender={row => <div className="sp-sale-items">
          <Table rowKey={(_, index)=>index} pagination={false} aria-label={translateLabel(pricingOnly ? '内部价明细' : '刊例价明细') + ' ' + row.modelName}
            columns={itemColumns} dataSource={priceItems(row.price,row.model).map(item=>({ ...row, item }))}/>
        </div>}/>
      <AdminPagination total={rows.length} pageSize={salesPageSize} currentPage={page}
        showSizeChanger={unified} pageSizeOpts={authorizationPageSizes}
        onPageSizeChange={unified ? size => go({ size, page: null }, { replace: true, preserveScroll: true }) : undefined}
        onPageChange={next => go({ page: next }, { replace: true, preserveScroll: true })}/>
    </Card>}
    {authorizationEnabled && authorizationRow && authorization.scopes && <ModelAuthorizationDialog key={authorizationRow.id} row={authorizationRow}
      workspace={authorization} state={state} ops={authorizationOps} onClose={closeAuthorization}/>}
    {salesDialog && saleRow?.independent && !readOnly && <ModelServiceSaleStatusDialog
      key={saleRow.id + ':' + salesDialog.stage} state={state} row={saleRow} ops={ops} stage={salesDialog.stage}
      revision={salesDialog.revision} change={changeSale} busy={busy} close={closeSales} configure={configure}/>}
    {salesDialog && saleRow && !saleRow.independent && salesDialog.stage !== 'pause' && !readOnly && <ServiceListingDialog state={state} model={saleRow.model}
      initialOfferKey={offerKey(saleRow)} targetService={saleRow.service} ops={ops} stage={salesDialog.stage} close={closeSales}/>}
    {salesDialog?.stage === 'pause' && saleRow && !saleRow.independent && !readOnly && <Modal title={translateLabel("停售")} description={`${saleRow.modelName}（${saleRow.callId}）`}
      centered onClose={() => !busy && closeSales()} footer={<>
        <Button disabled={busy} onClick={closeSales}>{translateLabel("取消")}</Button>
        <Button theme="solid" type="danger" loading={busy} disabled={!ops.can || saleRow.model.updatedAt !== salesDialog.revision}
          onClick={async () => {
            setBusy(true);
            try {
              if (await ops.run('pauseSales', { offerKey: offerKey(saleRow), expectedUpdatedAt: salesDialog.revision, confirmed:true }, saleRow.model.id)) closeSales();
            } finally { setBusy(false); }
          }}>确认停售</Button>
      </>}>
      <p>停售后暂停新订购，已有订单与调用权限继续有效。</p>
      {ops.error && <Notice error>{ops.error}</Notice>}
    </Modal>}
    {ops.error && !salesDialog && <Notice error>{ops.error}</Notice>}{ops.leaveDialog}
  </div>;
}
