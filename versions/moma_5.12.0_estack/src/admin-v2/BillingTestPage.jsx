import { useEffect, useId, useMemo, useRef, useState } from 'react';
import AdminPageHeading from './AdminPageHeading';
import { AdminSideSheet } from './AdminOverlay';
import AdminStatus from './AdminStatus';
import Table from './AdminTable';
import { maskApiKey } from '../api-key-utils.mjs';
import TableFieldHelp from '../components/TableFieldHelp';
import { billingTestExamples, billingTestKeys, billingTestRequestLimits, billingTestResults, billingTestServices, billingTestWindow } from './billing-test.mjs';
import { Field } from './ServiceUI';
import { Banner, Button, Card, DatePicker, Select, Tabs, Typography } from './xa24/HaloUI.jsx';
import { IconHelpCircle } from './xa24/HaloIcons.jsx';
import './billing-test.css';

const serviceOptions = billingTestServices.map(({ id, name, callId }) => ({ value:id, label:`${name} / ${callId}` }));
const allServiceIds = serviceOptions.map(({ value }) => value);
const keyOptions = billingTestKeys.map(({ id, secretPreview }) => ({ value:id, label:`${id}（${maskApiKey(secretPreview)}）` }));
const requestLimitOptions = billingTestRequestLimits.map(value => ({ value, label:`${value} 条` }));
const batchOutcomes = {
  failed: ['未通过', 'red'], passed: ['通过', 'green'],
};
const exampleLabels = { launch: '新模型开售示例', repricing: '调价示例' };
const number = new Intl.NumberFormat('zh-CN', { maximumFractionDigits:6 });
const time = new Intl.DateTimeFormat('zh-CN', { timeZone:'Asia/Shanghai', dateStyle:'short', timeStyle:'medium', hour12:false });
const quantity = (value, unit) => value == null ? '—' : <span className="billing-test-nowrap">{number.format(value)} {unit}</span>;
const money = (value, highlight = false) => value ? <span className={highlight ? 'billing-test-nowrap billing-test-delta' : 'billing-test-nowrap'}>
  {value.micros < 0 ? '−' : ''}{value.currency === 'CNY' ? '¥' : value.currency + ' '}{number.format(Math.abs(value.micros) / 1_000_000)}
</span> : '—';

function detailRows(requests, requestJump) {
  return requests.flatMap(request => {
    const items = [...request.items, {
      id:'total', label:'合计', total:true, expected:request.expected, actual:request.actual, delta:request.delta,
    }];
    return items.map((item, index) => ({ ...item, id:`${request.id}:${item.id}`, request,
      jump:index === 0 && request.id === requestJump?.requestId ? requestJump : null,
      rowSpan:index === 0 ? items.length : 0,
    }));
  });
}

const merged = (row, children) => ({ children, props:{ rowSpan:row.rowSpan } });
const charge = (value, version) => <div className="billing-test-cell-stack">
  {money(value)}
  {version && <span className="billing-test-cell-meta">价格版本 {version}</span>}
</div>;
const chargeColumnTitle = (group, label) => <><span className="sr-only">{group} </span>{label}</>;

function BillingRequestId({ request, jump }) {
  const anchorRef = useRef(null);
  useEffect(() => {
    if (!jump) return;
    const anchor = anchorRef.current;
    anchor.closest('tr').scrollIntoView({ block:'start', inline:'nearest' });
    anchor.focus({ preventScroll:true });
  }, [jump]);

  return <div ref={anchorRef} tabIndex={request.status === 'difference' ? -1 : undefined} className="billing-test-cell-stack">
    <code>{request.requestId}</code>
    <span className="billing-test-cell-meta">{time.format(new Date(request.createdAt))}</span>
  </div>;
}

const columns = [
  { title:'Request ID', key:'request', width:175, render:(_, row) =>
    merged(row, <BillingRequestId request={row.request} jump={row.jump}/>) },
  { title:'计费项', dataIndex:'label', width:148 },
  { title:'刊例价预估', children:[
    { title:chargeColumnTitle('刊例价预估', '计费量'), dataIndex:'estimatedQuantity', width:125, align:'right', render:(value, row) => quantity(value, row.unit) },
    { title:chargeColumnTitle('刊例价预估', '费用'), dataIndex:'expected', width:140, align:'right', render:(value, row) => charge(value, row.total && row.request.expectedVersion) },
  ] },
  { title:'实际出账', children:[
    { title:chargeColumnTitle('实际出账', '计费量'), dataIndex:'actualQuantity', width:125, align:'right', render:(value, row) => quantity(value, row.unit) },
    { title:chargeColumnTitle('实际出账', '费用'), dataIndex:'actual', width:135, align:'right', render:(value, row) => charge(value, row.total && row.request.actualVersion) },
  ] },
  { title:<TableFieldHelp name="测试结果 / 差额" description="差额 = 实际出账费用 − 刊例价预估费用"/>,
    dataIndex:'delta', width:160, align:'right', render:(value, row) => {
    const delta = money(value, Boolean(value?.micros));
    if (!row.total) return delta;
    const [label, color] = batchOutcomes[row.request.status === 'difference' ? 'failed' : 'passed'];
    return <span className="billing-test-total-result">
      <AdminStatus value={label} color={color}/>
      {delta}
    </span>;
  } },
];

function BillingTestOverview({ results, onView, detailId, activeModelId }) {
  if (results.every(row => row.outcome === 'no-samples')) return null;

  return <Card>
    <div className="billing-test-results-heading">
      <Typography.Title heading={5} component="h2">模型计费汇总</Typography.Title>
    </div>
    {Object.entries(batchOutcomes).map(([outcome, [label, color]]) => {
      const models = results.filter(row => row.outcome === outcome);
      if (!models.length) return null;
      return <div className="billing-test-model-group" key={outcome}>
        <AdminStatus value={`${label} ${models.length}`} color={color}/>
        <ul className="billing-test-model-list" aria-label={`${label}模型`}>
          {models.map(({ service }) => <li key={service.id}>
            <Button htmlType="button" size="small" className="billing-test-model-chip" title={service.callId}
              aria-controls={detailId} aria-pressed={service.id === activeModelId}
              aria-label={`查看 ${service.name} 的请求明细`} onClick={() => onView(service.id)}>
              {service.name}
            </Button>
          </li>)}
        </ul>
      </div>;
    })}
  </Card>;
}

function billingRowClass(row) {
  if (row.total) return 'billing-test-total';
  return row.estimatedQuantity !== row.actualQuantity || row.delta?.micros !== 0 ? 'billing-test-difference' : '';
}

function BillingRequestTable({ requests, requestJump }) {
  if (!requests.length) return <p className="billing-test-empty" role="status">无可核对请求</p>;

  return <Table aria-label="请求计费明细（北京时间）" rowKey="id" dataSource={detailRows(requests, requestJump)}
    columns={columns} scroll={{ x:'max(100%, 1008px)' }} rowClassName={billingRowClass} pagination={false}/>;
}

function BillingModelLocator({ results, onSelect }) {
  const options = results.map(({ service }) => ({ value:service.id, label:`${service.name} / ${service.callId}` }));
  return <Select aria-label="定位模型" name="detailModel" value="" optionList={options}
    placeholder="定位模型"
    inputProps={{ 'aria-label':'搜索当前结果的模型名称或模型 ID' }}
    filter filterByLabel
    onChange={onSelect}/>;
}

function BillingExampleButtons({ onExample }) {
  return Object.entries(exampleLabels).map(([example, label]) =>
    <Button key={example} htmlType="button" onClick={() => onExample(example)}>载入{label}</Button>);
}

function BillingTestGuide({ onClose, onExample }) {
  return <AdminSideSheet visible title="使用指引" width="min(520px, 100vw)" closeOnEsc maskClosable={false}
    onCancel={onClose} footer={<>
      <Button htmlType="button" onClick={onClose}>关闭</Button>
      <BillingExampleButtons onExample={onExample}/>
    </>}>
    <div className="billing-test-guide">
      <p className="billing-test-intro">按模型服务名称或模型 ID 搜索并勾选要核对的模型。同一批使用一个 API Key 和同一时间范围，每个模型分别取最近 10、20 或 30 条已出账请求。</p>
      <p className="billing-test-intro">选择开售或调价示例。任一笔有差异，该模型本批就未通过。点击汇总中的模型可查看明细，未通过的模型会定位到第一笔有差异的请求。</p>
      <h3>实际操作步骤</h3>
      <ol>
        <li>
          <h4>用测试组织开通模型</h4>
          <p>新模型先向测试组织灰度开售，并让该组织能在模型广场看到模型。在用户控制台开通模型服务。企业组织还需要给测试项目分配该模型。</p>
        </li>
        <li>
          <h4>创建按量 API Key 并发起调用</h4>
          <p>在测试项目的「API 密钥」里新建一把按量密钥，记下 API Key ID。用同一把密钥调用所有待测模型，例如每个模型发起 10 次请求。明文密钥留在调用客户端。</p>
        </li>
        <li>
          <h4>回来查询并核对费用</h4>
          <p>选中待测模型和对应密钥，设置覆盖调用时间的范围，单次最长 48 小时。按 Request ID 逐项核对计费量、费用和差额。所选范围没有已出账记录时，明细显示「无可核对请求」。</p>
        </li>
      </ol>
      <h3>调价怎么验</h3>
      <p>用同一把 Key 在发布新价前后各发几次。旧请求应沿用旧版刊例价，发布后开始的新请求应使用新版。</p>
    </div>
  </AdminSideSheet>;
}

export default function BillingTestPage() {
  const [guide, setGuide] = useState(false);
  const [draft, setDraft] = useState(billingTestExamples.launch);
  const [applied, setApplied] = useState(billingTestExamples.launch);
  const [viewedServiceId, setViewedServiceId] = useState(null);
  const [requestJump, setRequestJump] = useState(null);
  const [rangeError, setRangeError] = useState('');
  const [modelError, setModelError] = useState('');
  const [sampleTime] = useState(Date.now);
  const rangeLabelId = useId();
  const detailId = useId();
  const detailRef = useRef(null);
  const window = billingTestWindow(draft, sampleTime);
  const rangeDates = [new Date(window.start), new Date(window.end)];
  const results = useMemo(() => billingTestResults(applied, sampleTime), [applied, sampleTime]);
  const activeResult = results.find(row => row.service.id === viewedServiceId)
    ?? results.find(row => row.outcome === 'failed')
    ?? results.find(row => row.requests.length > 0)
    ?? results[0];
  const requests = activeResult?.requests ?? [];
  const activeOutcome = batchOutcomes[activeResult?.outcome];

  const changeServices = serviceIds => {
    setModelError('');
    setDraft(current => ({ ...current, serviceIds }));
  };

  const changeRange = ([start, end]) => {
    const range = { period:'custom', start:start.getTime(), end:end.getTime() };
    if (!billingTestWindow(range, sampleTime)) {
      setRangeError('请选择不晚于当前时间且最长 48 小时的范围。');
      return;
    }
    setRangeError('');
    setDraft(current => ({ ...current, ...range }));
  };

  const query = event => {
    event.preventDefault();
    if (draft.serviceIds.length === 0) {
      setModelError('请至少选择一个模型。');
      return;
    }
    setRangeError('');
    setViewedServiceId(null);
    setRequestJump(null);
    setApplied(draft);
  };

  const loadExample = example => {
    setRangeError('');
    setModelError('');
    setViewedServiceId(null);
    setRequestJump(null);
    setDraft(billingTestExamples[example]);
    setApplied(billingTestExamples[example]);
    setGuide(false);
  };

  const viewDetails = (serviceId, scrollToDetails = true) => {
    const model = results.find(row => row.service.id === serviceId);
    if (!model) return;

    setViewedServiceId(serviceId);
    const difference = model.requests.find(row => row.status === 'difference');
    setRequestJump(difference ? { requestId:difference.id } : null);
    if (scrollToDetails && !difference) {
      detailRef.current?.scrollIntoView({ block:'start' });
      detailRef.current?.focus({ preventScroll:true });
    }
  };

  return <div className="billing-test-page">
    <AdminPageHeading title="计费测试" description="使用示例数据演练多模型费用核对。">
      <Button htmlType="button" icon={<IconHelpCircle aria-hidden="true"/>} onClick={() => setGuide(true)}>使用指引</Button>
    </AdminPageHeading>
    <Card>
      <search aria-label="计费测试筛选">
        <form onSubmit={query} className="billing-test-filters">
          <Field label="模型服务 / 模型 ID" required error={modelError}>
            <Select name="services" multiple filter filterByLabel showClear showFooter maxTagCount={1} showRestTagsPopover
              optionList={serviceOptions} value={draft.serviceIds} onChange={changeServices}
              placeholder="搜索模型服务名称或模型 ID" inputProps={{ 'aria-label':'搜索模型服务名称或模型 ID' }}
              outerBottomSlot={<Button htmlType="button" theme="borderless" size="small"
                disabled={draft.serviceIds.length === allServiceIds.length} onClick={() => changeServices(allServiceIds)}>全选模型</Button>}/>
          </Field>
          <Field label="API Key" required>
            <Select name="key" filter={(text, { value }) => value.toLowerCase().includes(text.trim().toLowerCase())}
              placeholder="搜索 API Key ID" inputProps={{ 'aria-label':'搜索 API Key ID' }} optionList={keyOptions} value={draft.keyId}
              onChange={keyId => setDraft(current => ({ ...current, keyId }))}/>
          </Field>
          <div className="billing-test-time-field">
            <span id={rangeLabelId}>时间范围</span>
            <DatePicker className="billing-test-range" aria-labelledby={rangeLabelId} type="dateTimeRange" format="yyyy-MM-dd HH:mm"
              timeZone="Asia/Shanghai" timePickerOpts={{ format:'HH:mm' }} needConfirm showClear={false} inputReadOnly
              rangeSeparatorNode="–" value={rangeDates} onChangeWithDateFirst onChange={changeRange}/>
          </div>
          <Field label="每个模型最近请求数">
            <Select name="requestLimit" optionList={requestLimitOptions} value={draft.requestLimit}
              onChange={requestLimit => setDraft(current => ({ ...current, requestLimit }))}/>
          </Field>
          <Button theme="solid" htmlType="submit">查询</Button>
        </form>
      </search>
      {rangeError && <Banner type="danger" closeIcon={null} description={rangeError}/>}
    </Card>
    {results.length > 1 && <BillingTestOverview results={results} onView={viewDetails}
      detailId={detailId} activeModelId={activeResult?.service.id}/>}
    <Card>
      <section id={detailId} ref={detailRef} tabIndex={-1} className="billing-test-details" aria-labelledby={`${detailId}-title`}>
        <div className="billing-test-results-heading">
          <Typography.Title id={`${detailId}-title`} heading={5} component="h2">
            {results.length === 1 ? `${activeResult.service.name} 请求明细` : '请求明细'}
          </Typography.Title>
          <div className="billing-test-detail-tools">
            {activeOutcome && <span className="billing-test-result" role="status">
              <AdminStatus value={activeOutcome[0]} color={activeOutcome[1]}/>
              <span>已核对 {requests.length} 条</span>
            </span>}
            {activeResult?.outcome === 'failed' && <Button theme="borderless" size="small" htmlType="button"
              onClick={() => viewDetails(activeResult.service.id)}>定位首笔差异</Button>}
            {results.length > 1 && <div className="billing-test-model-locator">
              <BillingModelLocator key={activeResult.service.id} results={results} onSelect={viewDetails}/>
            </div>}
          </div>
        </div>
        {results.length > 1
          ? <Tabs aria-label="模型请求明细" activeKey={activeResult.service.id} onChange={id => viewDetails(id, false)} keepDOM={false} showArrow>
            {results.map(({ service, requests: modelRequests }) =>
              <Tabs.TabPane key={service.id} itemKey={service.id} tab={service.name}>
                <BillingRequestTable requests={modelRequests} requestJump={requestJump}/>
              </Tabs.TabPane>)}
          </Tabs>
          : <BillingRequestTable requests={requests} requestJump={requestJump}/>}
      </section>
    </Card>
    {guide && <BillingTestGuide onClose={() => setGuide(false)} onExample={loadExample}/>}
  </div>;
}
