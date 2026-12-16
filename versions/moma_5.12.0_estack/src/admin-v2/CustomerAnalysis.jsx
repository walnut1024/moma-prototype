import { displayLabel } from '../display-label.mjs';
import { useChannelText, useDisplayLabel } from './channel-language';

import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useState } from 'react';
import { EMessage } from '@cmss-bfs/haloe/dist/es/index.js';
import {
  XaButton as Button, XaCard as Card, XaEmpty as Empty, XaInput as Input, XaModal as Modal,
  XaSelect as Select, XaSpace as Space, XaTabs as Tabs, XaTag as Tag, XaTypography as Typography,
} from './xa24/HaloComponents.jsx';
import { XaDatePicker as DatePicker } from './xa24/HaloDatePicker.jsx';
import Table from './xa24/HaloTable.jsx';
import { Activity, ChartNoAxesColumn, ChevronLeft, Download, History, Link2, PieChart, Users } from 'lucide-react';
import AdminPageHeading from './AdminPageHeading';
import { cloudAdminRequest } from './admin-client.mjs';
import { DonutChart, HorizontalBarChart, TimeSeriesChart } from '../components/AnalyticsCharts';
import { analysisCsv } from './operations-analysis';
import CustomerCallDetail, { exportCalls, limitColumns, limitRows, modelColumns } from './CustomerCallDetail';
import * as sample from './customer-analysis-demo';
import { customerDetailSample, customerDetailWindow } from './customer-detail-demo';
import CustomerFlow, { CustomerServiceFlow } from './CustomerFlow';
import { customerFlowSnapshot, flowAmount, flowPercent, observationMinutes, refreshMs, thirdPartyDemoTenantId } from './customer-flow-demo';
import { thirdPartyObservationServices } from './customer-flow-service-routes';
import { DEFAULT_ROUTING_STRATEGY } from './service-routing-strategies.mjs';
import { customerModelDetails, dayOf, filterAnalytics, previousRange, timeBuckets } from './analytics';
import { operationsPeriod, operationsPeriodFromQuery, usagePreset } from './usage-analysis';
import { customerSpecificationUsage } from './customer-specification-usage';
import analysisArtwork from './xa27-artwork/xaTenants.png';
import './customer-analysis.css';

const { Text, Title } = Typography;
const historicalDay = '2026-11-18';
const { start: weekStart, end: liveDay } = customerDetailWindow;
const titleHome = '客户数据';
const titleInfo = '客户信息总览';
const titleFlow = '客户流量拓扑';
const customers = sample.demoTenants;
const customerOptions = customers.map(({ id, name }) => ({ value: id, label: name }));
const detailCustomer = customers.find(row => row.name === sample.beijing);
const lookupFields = [
  { value: 'tenantId', label: '客户 ID', example: detailCustomer.id },
  { value: 'userId', label: '用户 ID', example: sample.demoCallUser.id },
  { value: 'tenantName', label: '客户名称' },
];
const modelOptions = sample.models.filter(row => row[0] !== '未知').map(([model]) => ({ label: model, value: model }));
const dailyCounts = [
  3370, 2530, 2530, 3410, 3430, 1530, 1450, 3450, 3510, 3420, 3480, 3530,
  2590, 2500, 3300, 3270, 3200, 3260, 2960, 2460, 2020, 2730, 2820, 2320,
  3470, 3700, 2540, 2630, 4460, 3450, 3554,
];
const dailyDates = dailyCounts.map((_, index) => new Date(Date.UTC(2026, 9, 19 + index)).toISOString().slice(0, 10));
const empty = message => <Empty description={message}/>;
const fmt = value => Number(value).toLocaleString('zh-CN');
const billions = value => (value / 1e8).toFixed(2);
const liveRange = { start: liveDay, end: liveDay };
const usesCurrentServices = customerId => customerId === thirdPartyDemoTenantId;
const date = (value, fallback) => /^\d{4}-\d{2}-\d{2}$/.test(value || '') && value <= liveDay ? value : fallback;
const disabledDate = value => value > new Date(2026, 10, 19, 23, 59, 59);
const inRange = (day, { start, end }) => start <= day && day <= end;
const homeHref = range => '#/admin-2/customer-analysis?' + new URLSearchParams(range);
const detailHref = (customer, range, source, model) => '#/admin-2/customer-analysis-detail?' + new URLSearchParams({
  ...range, customer: customers.find(row => row.name === customer).id, source, ...(model && { model }),
});

function exportCsv(filename, headings, rows) {
  const url = URL.createObjectURL(new Blob([analysisCsv(headings, rows)], { type: 'text/csv;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename + '.csv';
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function CopyTitle({ children, note, id }) {
  return <div className="ca-title"><Title id={id} heading={5} component="h2" className="xa24-card-title">{children}</Title>
    {note && <Text type="tertiary" size="small">{note}</Text>}</div>;
}
function Section({ title, note, children, className = '' }) {
  return <Card className={'ca-card xa24-page-card ' + className}>{title && <CopyTitle note={note}>{title}</CopyTitle>}{children}</Card>;
}
function ExportButton({ onClick, disabled, children = '数据导出' }) {
  return <Button theme="light" type="tertiary" icon={<Download size={16} aria-hidden="true"/>} onClick={onClick} disabled={disabled}>{children}</Button>;
}
function DateFields({ draft, onChange, single = false, limitDate = disabledDate }) {
  const update = (start, end) => onChange({ ...draft, start, end });
  return <DatePicker className={single ? 'ca-date-single' : 'ca-date-range'} aria-label={single ? '统计日期' : '日期范围'} type={single ? 'date' : 'dateRange'}
    value={single ? draft.end : [draft.start, draft.end]} format="yyyy-MM-dd" showClear={false}
    disabledDate={limitDate} onChangeWithDateFirst={false}
    onChange={value => {
      if (single && typeof value === 'string' && value) update(value, value);
      if (!single && Array.isArray(value) && value.every(Boolean)) update(value[0], value[1]);
    }}/>;
}
function Metrics({ rows }) {
  return <div className="ca-metrics">{rows.map(([label, value, unit]) => <div className="ca-metric xa24-metric-card" key={label}>
    <span className="ca-dot" aria-hidden="true"/><div><Text type="secondary" size="small">{label}</Text>
      <div className="ca-reading"><strong>{value}</strong>{unit && <Text type="tertiary" size="small">{unit}</Text>}</div>
    </div>
  </div>)}</div>;
}
function Ring({ title, ariaLabel = title, data, number, center, reverse = false, available = true }) {
  return <Section title={title}>{available ? <div className={'ca-ring' + (reverse ? ' ca-ring-reverse' : '')}>
    <DonutChart rows={data.map(([label, value, , , color]) => ({ label, value, color }))}
      label={ariaLabel} centerValue={number} centerLabel={center} height={216} showData={false} seamless/>
    <dl>{data.map(([label, , amount, percent, color]) => <div className="ca-legend-row" key={label}>
      <i style={{ backgroundColor: color }} aria-hidden="true"/><dt>{label}</dt><dd>{amount}</dd><dd>{percent}</dd>
    </div>)}</dl>
  </div> : empty('所选条件下暂无数据')}</Section>;
}

function RequestStatusRing({ data, number, available }) {
  const total = data.reduce((sum, [, value]) => sum + value, 0);
  const success = data.find(([label]) => label === '成功');
  const limited = data.find(([label]) => label === '429');
  const heading = <>
    <PieChart size={16} aria-hidden="true"/>请求状态分布
    {available && total > 0 && <span className="ca-status-pills">
      <Tag size="small" color="blue">请求成功率 {success?.[3] || '0.00%'}</Tag>
      <Tag size="small" color="orange">限流 {fmt(limited?.[1] ?? 0)} ({limited?.[3] || '0.00%'})</Tag>
    </span>}
  </>;
  return <Ring title={heading} ariaLabel="请求状态分布" data={data} number={number} center="总请求数" reverse available={available}/>;
}
function RankEmblem({ place }) {
  const gradientId = useId();
  if (place > 3) return <span className="ca-place">{place}</span>;
  return <span className="ca-emblem" data-place={place}>
    <svg viewBox="0 0 24 24" fill={`url(#${gradientId})`} aria-hidden="true" focusable="false">
      <defs><linearGradient id={gradientId} x2="0" y2="1">
        <stop/><stop offset="1"/>
      </linearGradient></defs>
      {place === 1 && <>
        <path d="m3.5 8.4 4.4 2.5L12 5l4.1 5.9 4.4-2.5-2 10.4h-13Z"/>
        <path className="ca-emblem-glint" d="m5.3 10.8 2.8 1.6L12 7.3l3.9 5.1 2.8-1.6M7 17.5h10"/>
      </>}
      {place === 2 && <>
        <path d="m8.4 15.3-2 5.4 3.2-1.1L12 21l2.4-1.4 3.2 1.1-2-5.4Z"/>
        <circle cx="12" cy="10.6" r="7.2"/><circle className="ca-emblem-glint" cx="12" cy="10.6" r="5.9"/>
      </>}
      {place === 3 && <>
        <path d="M5 4.7h14v7.1c0 4-2.6 6.4-7 9-4.4-2.6-7-5-7-9Z"/>
        <path className="ca-emblem-glint" d="M6.4 6.1h11.2v5.5c0 3-1.8 5.1-5.6 7.6-3.8-2.5-5.6-4.6-5.6-7.6Z"/>
      </>}
    </svg>
    <span>{place}</span>
  </span>;
}
function Rankings({ title, range, rows, direction, onOpen }) {
  return <Section className="ca-rank-panel">
    <CopyTitle note={direction && '当日 vs 前日'}>
      <span className="ca-rank-trophy" data-muted={direction === 'down'} aria-hidden="true">🏆</span>
      {title} <small>（亿 Token）</small>
    </CopyTitle>
    {rows.length ? <ol className="ca-ranks">{rows.map(([name, description, amount, change], index) => <li key={name}>
      <span>{index + 1}.</span><Users size={15} className={'ca-rank-icon ca-rank-' + (index + 1)} aria-hidden="true"/>
      <div className="ca-rank-copy">
        <a href={detailHref(name, range, 'history')} onClick={onOpen} title={name}>{name}</a>
        <small title={description}>{description}</small>
      </div>
      <div className="ca-rank-value">{amount}{change && <small className={'ca-' + direction}>
        {direction === 'up' ? '↑ ' : '↓ -'}{change}
      </small>}</div>
    </li>)}</ol> : empty('所选日期暂无榜单样本')}
  </Section>;
}

function TenantLookup({ lookup, onChange, range, onOpen }) {
  const { field, keyword, submitted } = lookup;
  const { label, example } = lookupFields.find(option => option.value === field);
  const missing = submitted === '';
  const matches = submitted ? sample.lookupDemoTenants(field, submitted) : [];
  const prompt = `请输入${label}`;
  return <section className="ca-filter ca-tenant-lookup">
    <CopyTitle id="ca-lookup-title">客户实时数据查询</CopyTitle>
    <search>
      <form aria-labelledby="ca-lookup-title" noValidate onSubmit={event => {
        event.preventDefault();
        const next = keyword.trim();
        onChange({ ...lookup, submitted: next });
        if (!next) event.currentTarget.querySelector('#ca-lookup-keyword')?.focus();
      }}>
        <Select aria-label="查询条件" optionList={lookupFields} value={field} showClear={false}
          onChange={value => onChange({ field: value, keyword: '', submitted: null })}/>
        <label className="sr-only" htmlFor="ca-lookup-keyword">{label}</label>
        <Input id="ca-lookup-keyword" className="ca-lookup-input" name="keyword" value={keyword} required autoComplete="off" spellCheck={false}
          placeholder={example ? `${prompt}（如 ${example}）` : prompt}
          aria-invalid={missing || undefined} aria-describedby={missing ? 'ca-lookup-status' : undefined}
          onChange={value => onChange({ ...lookup, keyword: value, submitted: null })}/>
        <Button theme="solid" htmlType="submit">查询</Button>
      </form>
      <div id="ca-lookup-status" role="status" className="ca-lookup-status" data-invalid={missing}>
        {missing ? prompt : submitted ? (matches.length ? `找到 ${matches.length} 个客户` : '未找到匹配的客户') : null}
      </div>
      {matches.length > 0 && <ul aria-label="匹配客户" className="ca-lookup-results">
        {matches.map(tenant => {
          const usage = tenant.liveTokens ?? (billions(customerDetailSample(tenant, liveRange).tokens));
          return <li key={tenant.id}>
            <a href={detailHref(tenant.name, range, 'live')} onClick={onOpen}>{tenant.name}</a>
            <span>客户 ID {tenant.displayId}</span>
            <span>{usage == null ? '暂无实时用量样本' : `今日调用量 ${usage} 亿 Token`}</span>
          </li>;
        })}
      </ul>}
    </search>
  </section>;
}

const callRowsFor = (start, end) => customers.flatMap(customer => {
  const { modelTotals } = customerDetailSample(customer, { start, end });
  return modelTotals.map(total => ({
    ...total, customer, id: customer.id + ':' + total.model,
    successRate: total.success / total.requests * 100,
  }));
}).sort((first, second) => second.tokens - first.tokens);

const modelRankColors = ['#1a6aff', '#17b9d1', '#9b79ee'];
function modelUsageRank(rows, total) {
  const modelTotals = new Map();
  for (const { model, tokens } of rows) modelTotals.set(model, (modelTotals.get(model) || 0) + tokens);
  return [...modelTotals].sort((first, second) => second[1] - first[1]).map(([name, tokens], index) => [
    name, tokens, billions(tokens), (tokens / total * 100).toFixed(2) + '%', modelRankColors[index % modelRankColors.length],
  ]);
}

function RangeRankings({ rows, models, total }) {
  return <div className="ca-two">
    <Ring title="模型 Token 用量排行" data={models} number={billions(total)} center="总 Token" available={rows.length > 0}/>
    <Section title="客户与模型 Token 用量排行">
      {rows.length ? <HorizontalBarChart label="客户与模型 Token 用量排行" unit="亿 Token" height={280}
        rows={rows.slice(0, 10).map(row => ({
          name: displayLabel(row.customer.name, row.model), value: Number(billions(row.tokens)),
          color: models.find(([name]) => name === row.model)?.[4],
        }))}/> : empty('所选条件下暂无数据')}
    </Section>
  </div>;
}

function OverviewCallTable({ rows, range, onOpen, download, initial }) {
  const [draft, setDraft] = useState(initial?.draft ?? { model: '', customer: '' });
  const [query, setQuery] = useState(initial?.query ?? draft);
  const match = (value, keyword) => value.toLowerCase().includes(keyword.trim().toLowerCase());
  const shown = rows.filter(row => match(row.model, query.model)
    && match(row.customer.name + ' ' + row.customer.displayId, query.customer));
  const columns = [
    { title: '客户名称', width: 224, key: 'customer', fixed: 'left', render: (_, row) =>
      <a className="ca-call-link" href={detailHref(row.customer.name, range, 'history', row.model)}
        onClick={event => onOpen(event, { draft, query })}>{row.customer.name}</a> },
    { title: '模型', width: 200, dataIndex: 'model' },
    { title: '客户 ID', width: 185, key: 'customerId', render: (_, row) => row.customer.displayId },
    { title: '总 Token', width: 135, dataIndex: 'tokens', align: 'right', render: fmt },
    { title: '调用次数', width: 128, dataIndex: 'requests', align: 'right', render: fmt },
    { title: '成功率', width: 175, dataIndex: 'successRate', render: value =>
      <span className="ca-call-success">{value.toFixed(2)}%<progress max="100" value={value} aria-label="成功率"/></span> },
  ];
  function exportTable() {
    exportCsv('客户调用明细_' + range.end, columns.map(column => column.title), shown.map(row =>
      [row.customer.name, row.model, row.customer.displayId, row.tokens, row.requests, row.successRate.toFixed(2) + '%']));
  }
  return <Section className="ca-overview-calls">
    <CopyTitle id="ca-overview-calls">客户调用明细</CopyTitle>
    <form className="ca-call-controls" aria-labelledby="ca-overview-calls" onSubmit={event => { event.preventDefault(); setQuery(draft); }}>
      <Input aria-label="模型" placeholder="搜索模型" showClear value={draft.model} onChange={model => setDraft({ ...draft, model })}/>
      <Input aria-label="客户" placeholder="搜索客户名称或 ID" showClear value={draft.customer} onChange={customer => setDraft({ ...draft, customer })}/>
      <Button theme="solid" htmlType="submit">查询</Button>
      <Button onClick={exportTable} disabled={!shown.length}>导出表格</Button>
      <Button onClick={download}>导出报表</Button>
    </form>
    <Table key={query.customer + '\n' + query.model} rowKey="id" columns={columns} dataSource={shown}
      empty="所选条件下暂无数据" scroll={{ x: 'max(100%, 1047px)' }} pagination={{ pageSize: 10, showTotal: true }}/>
  </Section>;
}

function Overview({ params }) {
  const end = date(params.get('end'), historicalDay);
  const start = date(params.get('start'), end);
  const range = { start: start <= end ? start : end, end, mode: params.get('mode') === 'range' ? 'range' : 'day' };
  const callRows = useMemo(() => callRowsFor(start <= end ? start : end, end), [start, end]);
  const rangeTokens = callRows.reduce((sum, row) => sum + row.tokens, 0);
  const modelRanking = range.mode === 'range' ? modelUsageRank(callRows, rangeTokens) : [];
  const [savedList] = useState(() => history.state?.customerAnalysisList);
  const [draft, setDraft] = useState(savedList?.draft ?? range);
  const [lookup, setLookup] = useState(savedList?.lookup ?? { field: 'tenantId', keyword: '', submitted: null });
  useLayoutEffect(() => {
    if (savedList) window.scrollTo({ top: savedList.scrollY, behavior: 'instant' });
  }, [savedList]);
  const dayMode = draft.mode === 'day';
  const hasSnapshot = range.start === historicalDay && range.end === historicalDay;
  const amount = dailyCounts[dailyDates.indexOf(range.end)];
  const hasSelectedDay = range.mode === 'day' && Number.isFinite(amount);
  const trendStart = range.mode === 'day' ? dailyDates[0] : range.start;
  const points = dailyDates.flatMap((day, index) => day >= trendStart && day <= range.end ? [[day, dailyCounts[index]]] : []);
  const metrics = sample.metrics.map(([label, value, unit], index) => [
    label, hasSnapshot ? value : index === 0 && hasSelectedDay ? fmt(amount) : '—', unit,
  ]);
  const download = () => exportCsv('客户数据_' + range.end, ['统计日期', '区块', '指标或客户', '数值', '单位或占比'], [
    ...sample.liveCustomers.map(([, name, value]) => [liveDay, '今日实时', name, Number(value), '亿 Token']),
    ...(range.mode === 'day' ? [
      ...metrics.map(([label, value, unit]) => [range.end, '数据概览', label, value, unit]),
      ...points.map(([day, count]) => [day, '日活跃客户数趋势', '日活跃客户数', count, '个']),
      ...(hasSnapshot ? [
        ...sample.categories.map(([label, count, , percent]) => [range.end, '客户分类情况', label, count, percent]),
        ...[['客户调用量排行榜', sample.usageRanks], ['Token 用量增长', sample.gains], ['Token 用量下降', sample.drops]]
          .flatMap(([group, rows]) => rows.map(([name, , value, change]) => [range.end, group, name, Number(value), change || '亿 Token'])),
      ] : []),
    ] : [
      ...modelRanking.map(([name, tokens]) => [range.end, '模型 Token 用量排行', name, tokens, 'Token']),
      ...callRows.slice(0, 10).map(row => [range.end, '客户与模型 Token 用量排行', displayLabel(row.customer.name, row.model), row.tokens, 'Token']),
    ]),
  ]);
  function openCustomer(event, calls) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    history.replaceState({ ...history.state, customerAnalysisList: { draft, lookup, calls, scrollY: window.scrollY } }, '');
    location.hash = event.currentTarget.hash;
    history.replaceState({ ...history.state, fromCustomerAnalysisList: true }, '');
  }
  function query(event) {
    event.preventDefault();
    location.hash = homeHref(draft);
  }
  return <>
    <AdminPageHeading title={titleHome} className="xa24-entry-header" artwork={analysisArtwork} description="查看客户活跃情况、Token 用量和调用明细。">
      <ExportButton onClick={download}/>
    </AdminPageHeading>
    <Section className="ca-live-panel">
      <CopyTitle note="今日用量示例">
        <ChartNoAxesColumn size={16} aria-hidden="true"/>客户 Token 总调用量
      </CopyTitle>
      <ol className="ca-live">{sample.liveCustomers.map(([code, name, value], index) => {
        const customer = customers.find(row => row.name === name);
        return <li key={code}><a href={detailHref(name, range, 'live')} onClick={openCustomer}
          className={'ca-live-customer ca-top-' + (index + 1)}>
          <span className="ca-live-identity">
            <RankEmblem place={index + 1}/>
            <span className="ca-live-copy">
              <strong title={name}>{name}</strong>
              <small title={customer.displayId}>{customer.displayId}</small>
            </span>
          </span>
          <span className="ca-live-value">{value} <small>亿 Token</small></span>
        </a></li>;
      })}</ol>
    </Section>
    <Section className="ca-query">
      <div className="ca-query-layout">
        <section className="ca-filter">
          <CopyTitle id="ca-date-title">时间筛选</CopyTitle>
          <form aria-labelledby="ca-date-title" onSubmit={query}>
            <div className="ca-segment" aria-label="统计方式" role="group">
              <button type="button" aria-pressed={dayMode} onClick={() => setDraft({ ...draft, start: draft.end, mode: 'day' })}>按日</button>
              <button type="button" aria-pressed={!dayMode} onClick={() => setDraft({ ...draft, mode: 'range' })}>按时间范围</button>
            </div>
            <DateFields draft={draft} onChange={setDraft} single={dayMode}/>
            <Button theme="solid" htmlType="submit">查询</Button>
          </form>
        </section>
        <TenantLookup lookup={lookup} onChange={setLookup} range={range} onOpen={openCustomer}/>
      </div>
    </Section>
    {range.mode === 'day' ? <>
    <Section title="数据概览"><Metrics rows={metrics}/></Section>
    <div className="ca-two">
      <Ring title="客户分类情况" data={sample.categories} number="3,554" center="总客户数" available={hasSnapshot}/>
      <Section title="日活跃客户数趋势">
        {points.length ? <TimeSeriesChart compact legendAtTop showData={false} type="area" unit="个" label="日活跃客户数趋势"
          height={238} domain={[0, 5000]} labels={points.map(row => row[0])}
          series={[{ label: '日活跃客户数', color: '#0874f8', values: points.map(row => row[1]) }]}/> : empty('所选日期暂无趋势样本')}
      </Section>
    </div>
    <div className="ca-three">
      <Rankings onOpen={openCustomer} title="客户调用量排行榜" rows={hasSnapshot ? sample.usageRanks : []} range={range}/>
      <Rankings onOpen={openCustomer} title="Token 用量增长 Top 10 客户" rows={hasSnapshot ? sample.gains : []} range={range} direction="up"/>
      <Rankings onOpen={openCustomer} title="Token 用量下降 Top 10 客户" rows={hasSnapshot ? sample.drops : []} range={range} direction="down"/>
    </div>
    </> : <RangeRankings rows={callRows} models={modelRanking} total={rangeTokens}/>}
    <OverviewCallTable key={range.start + ':' + range.end} rows={callRows} range={range}
      onOpen={openCustomer} download={download} initial={savedList?.calls}/>
  </>;
}

const flowTime = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai', year:'numeric', month:'2-digit', day:'2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
});
function initialFocus(snapshot) {
  const cluster = snapshot.clusters.find(item => item.tpm > 0);
  return { gateway: cluster?.gateway || '', cluster: cluster?.id || '' };
}
const historyColumns = [
  { title: '日期', dataIndex: 'date', width: 138 },
  { title: '调用次数', dataIndex: 'requests', render: fmt },
  { title: '成功次数', dataIndex: 'success', render: fmt },
  { title: '失败次数', dataIndex: 'failure', render: fmt },
  { title: '成功率', dataIndex: 'successRate' },
  { title: '总 Token（亿 Token）', dataIndex: 'billions', width: 180 },
];

function routeMessage(routing) {
  if (routing.error) return <span>{routing.error} <Button theme="borderless" onClick={routing.retry}>重试</Button></span>;
  return routing.loading ? '正在读取模型服务和连接配置' : '暂无可展示流量去向的第三方模型服务';
}

function Traffic({ initialCustomer, initialRange, routing, onViewLimits }) {
  const labelWithDetail = useDisplayLabel();
  const translateLabel = useChannelText();
  const initial = { customer: initialCustomer.id, model: '' };
  const [draft, setDraft] = useState(initial);
  const [applied, setApplied] = useState(initial);
  const [focus, setFocus] = useState(null);
  const [nodeId, setNodeId] = useState(null);
  const [view, setView] = useState('current');
  const [running, setRunning] = useState(true);
  const [frame, setFrame] = useState(() => ({ index: 0, time: Date.now() }));
  const historyEndLimit = initialRange.end < historicalDay ? initialRange.end : historicalDay;
  const initialHistory = { start:initialRange.start < historyEndLimit ? initialRange.start : historyEndLimit, end:historyEndLimit };
  const [historyDraft, setHistoryDraft] = useState(initialHistory);
  const [historyRange, setHistoryRange] = useState(initialHistory);
  const trafficCustomer = customers.find(customer => customer.id === applied.customer);
  const selectedModel = applied.model;
  const serviceModels = usesCurrentServices(applied.customer) ? routing.services : null;
  const draftOptions = usesCurrentServices(draft.customer)
    ? routing.services.map(service => ({ value: service.id, label: labelWithDetail(service.name, service.callId) })) : modelOptions;
  const live = useMemo(() => trafficCustomer
    ? customerDetailSample(trafficCustomer, liveRange, (model, serviceId) => !selectedModel || (serviceId ?? model) === selectedModel, serviceModels ?? undefined)
    : null, [trafficCustomer, selectedModel, serviceModels]);
  const { start:historyStart, end:historyEnd } = historyRange;
  const historyRows = useMemo(() => trafficCustomer
    ? customerDetailSample(trafficCustomer, { start: historyStart, end: historyEnd },
      (model, serviceId) => !selectedModel || (serviceId ?? model) === selectedModel, serviceModels ?? undefined)
      .days.map(row => ({ ...row, failure: row.requests - row.success, successRate: flowPercent(row.success, row.requests), billions: billions(row.tokens) }))
    : [], [trafficCustomer, selectedModel, historyStart, historyEnd, serviceModels]);
  const snapshot = useMemo(() => customerFlowSnapshot(frame.index, selectedModel, live?.modelTotals, serviceModels),
    [frame.index, selectedModel, live, serviceModels]);
  const observed = live ? snapshot.edges.length > 0 : applied.customer === detailCustomer.id;
  const node = observed ? snapshot.clusters.find(item => item.id === nodeId) : null;
  const hasSummary = live ? live.requests > 0 : observed && !selectedModel;
  const statuses = live && hasSummary
    ? live.requestStates.map(([name, count, , percent, color]) => [name, percent, color, count / live.requests * 100])
    : sample.liveStates;
  const limitedRate = statuses.find(([name]) => /429/.test(name))?.[1];
  const summaryValues = live && hasSummary
    ? [fmt(live.requests), fmt(live.requests - live.success), flowPercent(live.success, live.requests), limitedRate ?? '0.00%']
    : ['13.37万', '1,379', '98.97%', limitedRate ?? '—'];
  const active = observed && running && view === 'current' && !nodeId;
  const configurationUnavailable = serviceModels && !serviceModels.length;
  const graphFocus = focus ?? (serviceModels ? { gateway:'', cluster:'' } : initialFocus(snapshot));
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => setFrame(previous => ({ index: previous.index + 1, time: Date.now() })), refreshMs);
    return () => clearInterval(timer);
  }, [active]);
  function query(event) {
    event.preventDefault();
    setApplied(draft);
    setFrame({ index: 0, time: Date.now() });
    setFocus(null);
    setNodeId(null);
  }
  const exportHistory = () => exportCsv('客户历史流量_' + historyEnd, historyColumns.map(column => column.title),
    historyRows.map(row => historyColumns.map(column => row[column.dataIndex])));
  return <div className="ca-detail-stack">
    <form id="ca-flow-export" hidden onSubmit={event => {
      event.preventDefault();
      if (view === 'history' && historyRows.length) {
        exportHistory();
        return;
      }
      if (!observed || view !== 'current' || !snapshot.edges.length) { EMessage.info('暂无可导出的流量样本'); return; }
      const columns = ['起点', '去向', '模型', '实时 TPM', '占上游流量'];
      if (serviceModels) columns.push('模型服务 ID', '连接 ID', '上游模型调用标识', '上游模型关联 ID');
      exportCsv('客户流量拓扑', columns, snapshot.edges.map(edge => [
        edge.fromName, edge.toName, edge.model, edge.tpm, flowPercent(edge.tpm, edge.total),
        ...(serviceModels ? [edge.serviceId, edge.connectionId, edge.upstreamModel, edge.associationId] : []),
      ]));
    }}/>
    <Section className="ca-filter ca-flow-filter"><form onSubmit={query}>
      <label>{translateLabel("客户")}<Select aria-label={translateLabel("客户")} filter capture={false} optionList={customerOptions} value={draft.customer}
        onChange={customer => setDraft(previous => previous.customer === customer ? previous : { customer, model: '' })}/></label>
      <label>{usesCurrentServices(draft.customer) ? '模型服务' : translateLabel("模型")}<Select aria-label="拓扑模型" filter capture={false} showClear
        placeholder={usesCurrentServices(draft.customer) ? '全部模型服务 / 输入关键词' : '全部模型 / 输入关键词'} optionList={draftOptions}
        value={draft.model || undefined} onChange={model => setDraft(previous => ({ ...previous, model: model || '' }))}/></label>
      <Button theme="solid" htmlType="submit" onClick={query}>查询</Button>
    </form></Section>
    <div className="ca-rate-columns">
      <Section className="ca-rate">
        <div className="ca-title ca-spread"><Title heading={5} component="h2">实时调用速率</Title>
          <Button theme="borderless" onClick={() => onViewLimits(applied.customer,
            serviceModels?.find(service => service.id === selectedModel)?.callId || selectedModel)}>{translateLabel("限流配置")}</Button>
        </div>
        <Metrics rows={[[ 'RPM', observed ? fmt(snapshot.calls / observationMinutes) : '—'], ['TPM', observed ? flowAmount(snapshot.tpm) : '—']]}/>
      </Section>
      <Section>
        <div className="ca-title ca-spread"><Title heading={5} component="h2">调用汇总</Title>
          <Text type="tertiary" size="small">{liveDay}</Text></div>
        <Metrics rows={['请求数', '失败次数', '服务成功率', '429 限流']
          .map((label, index) => [label, hasSummary ? summaryValues[index] : '—'])}/>
        {hasSummary && <>
          <div className="ca-status-bar" role="img" aria-label="请求状态占比">
            {statuses.map(([name, , color, width]) => <i key={name} style={{ width: width + '%', backgroundColor: color }}/>)}
          </div>
          <div className="ca-status-key">{statuses.map(([name, value, color]) => <span key={name}>
            <i style={{ backgroundColor: color }}/>{name} {value}</span>)}</div>
        </>}
      </Section>
    </div>
    <Section>
      <Tabs activeKey={view} onChange={setView}>
        <Tabs.TabPane tab={<span className="ca-tab-label"><Activity size={14} aria-hidden="true"/>当前观测</span>} itemKey="current">
          <div className="ca-flow">
            <div className="ca-spread ca-flow-heading">
              <CopyTitle note={observed ? '样例数据截至 ' + flowTime.format(frame.time) : undefined}>流量去向</CopyTitle>
              {observed && <Space>
                {(graphFocus.gateway || graphFocus.cluster) && <Button onClick={() => setFocus({ gateway:'', cluster:'' })}>查看全部去向</Button>}
                <Button aria-pressed={!running} onClick={() => setRunning(previous => !previous)}>
                  {running ? '暂停观测' : '继续观测'}
                </Button>
              </Space>}
            </div>
            {observed ? (serviceModels
              ? <CustomerServiceFlow snapshot={snapshot} focus={graphFocus} onFocus={setFocus} running={active}/>
              : <CustomerFlow snapshot={snapshot} focus={graphFocus} onFocus={setFocus} onDetails={setNodeId} running={active}/>)
              : empty(configurationUnavailable ? routeMessage(routing) : '所选客户暂无流量观测样本')}
          </div>
        </Tabs.TabPane>
        <Tabs.TabPane tab={<span className="ca-tab-label"><History size={14} aria-hidden="true"/>历史流量</span>} itemKey="history">
          {view === 'history' && <div className="ca-history-layout">
            <form className="ca-spec-filters" onSubmit={event => { event.preventDefault(); setHistoryRange(historyDraft); }}>
              <label>日期范围 <DateFields draft={historyDraft} onChange={setHistoryDraft}
                limitDate={value => value > new Date(historicalDay + 'T23:59:59+08:00')}/></label>
              <Button theme="solid" htmlType="submit">查询</Button>
              <ExportButton disabled={!historyRows.length} onClick={exportHistory}>导出表格</ExportButton>
            </form>
            <Title heading={5} component="h3">历史流量 <Text type="tertiary" size="small">亿 Token</Text></Title>
            {historyRows.length ? <TimeSeriesChart type="area" height={260} showData={false} unit="亿 Token" label="历史 Token 用量"
              labels={historyRows.map(row => row.date)} series={[{ label: 'Token 用量', color: '#0874f8', values: historyRows.map(row => Number(row.billions)) }]}/>
              : empty(configurationUnavailable ? routeMessage(routing) : '暂无历史流量样本')}
            <Table size="small" columns={historyColumns} dataSource={historyRows} rowKey="date"
              pagination={false} scroll={{ x: 'max(100%, 700px)' }} empty={empty('暂无历史流量样本')}/>
          </div>}
        </Tabs.TabPane>
      </Tabs>
      {node && <Modal title={node.kind === 'third-party' ? '连接详情' : '集群详情'} visible width="min(950px, calc(100vw - 32px))"
        footer={null} onCancel={() => setNodeId(null)}>
        <dl className="ca-node-modal">
          <div><dt>{node.kind === 'third-party' ? '连接' : '集群标签'}</dt><dd>{node.name}</dd></div>
          <div><dt>网关</dt><dd>{node.gateway || '—'}</dd></div><div><dt>请求数</dt><dd>{fmt(node.requests)}</dd></div>
          <div><dt>实时 TPM</dt><dd>{flowAmount(node.tpm)}</dd></div><div><dt>{translateLabel("模型")}</dt><dd>{node.model || '—'}</dd></div>
          {node.kind === 'third-party' ? <>
            <div><dt>成功率</dt><dd>{node.requests ? flowPercent(node.success, node.requests) : '—'}</dd></div>
            <div><dt>上游连接</dt><dd>{node.connections.map(connection => connection.name).join('、')}</dd></div>
          </> : <>
            <div><dt>产能 TPM</dt><dd>{flowAmount(node.capacity)}</dd></div>
            <div><dt>剩余 TPM</dt><dd>{flowAmount(node.capacity == null ? null : Math.max(0, node.capacity - node.tpm))}</dd></div>
            <div><dt>负载</dt><dd>{node.capacity ? flowPercent(node.tpm, node.capacity) : '—'}</dd></div>
            <div><dt>实例数</dt><dd>{node.registered ? node.instances.length : '—'}</dd></div>
          </>}
        </dl>
        <div className="ca-node-users">
          <CopyTitle>用户流量明细</CopyTitle>
          <Table pagination={false} dataSource={[]} size="small" scroll={{ x:'max(100%, 730px)' }}
            columns={['用户名称', '用户 ID', '流量占比', 'TPM', '服务成功率', '429 限流', '操作'].map(title => ({ key:title, title }))}
            empty={empty('暂无可归属到此去向的用户流量记录')}/>
        </div>
      </Modal>}
    </Section>
  </div>;
}

const specBillings = [['plan', 'TokenPlan 套餐'], ['metered', '按量计费'], ['pack', '资源包']];
const blankSpecQuery = { keyword:'', status:'', specification:'' };
const specAmount = (value, item) => value == null ? '—' : fmt(value) + (item.unit ? ' ' + item.unit : '');
const specColumns = [
  { dataIndex:'order', title:'订单号' }, { dataIndex:'resource', title:'资源 ID' },
  { dataIndex:'specification', title:'套餐 / 规格' }, { dataIndex:'status', title:'状态' },
  { dataIndex:'validity', title:'生效 / 失效时间' },
  { dataIndex:'monthly', title:'近一月 Token 用量', align:'right', render:value => value == null ? '—' : fmt(value) },
  { dataIndex:'quota', title:'总量', align:'right', render:specAmount },
  { dataIndex:'used', title:'生效期已用量', align:'right', render:specAmount },
  { dataIndex:'utilization', title:'生效期使用率', align:'right', render:value => value == null ? '—' : (value * 100).toFixed(2) + '%' },
];

function SpecificationUsage({ rows, labels, filtered, billing, setBilling, draft, setDraft, apply, download }) {
  const knownSpecs = [...new Set(rows.map(row => row.specification).filter(name => name !== '—'))];
  const series = knownSpecs.map(label => {
    const orders = rows.filter(row => row.specification === label);
    return { label, values:labels.map((_, day) => {
      const values = orders.map(row => row.daily[day]).filter(value => value != null);
      return values.length ? values.reduce((sum, value) => sum + value / 1e8, 0) : null;
    }) };
  }).filter(item => item.values.some(value => value != null));
  return <div className="ca-spec-layout">
    <div className="ca-segment" role="group" aria-label="计费方式">
      {specBillings.map(([key, label]) => <button key={key} type="button" aria-pressed={billing === key}
        onClick={() => setBilling(key)}>{label}</button>)}
    </div>
    <Title heading={5} component="h3">近一月各规格用量趋势 <Text type="tertiary" size="small">亿 Token</Text></Title>
    {series.length ? <TimeSeriesChart compact showData={false} type="area" unit="亿 Token" label="近一月各规格用量趋势"
      height={240} labels={labels} series={series}/> : empty('暂无规格用量数据')}
    <Title heading={5} component="h3">规格用量明细</Title>
    <form className="ca-spec-filters" onSubmit={event => { event.preventDefault(); apply(); }}>
      <Input aria-label="输入订单号或资源 ID" placeholder="输入订单号或资源 ID" showClear
        value={draft.keyword} onChange={keyword => setDraft({ ...draft, keyword })}/>
      <Select aria-label="状态" placeholder="状态" showClear value={draft.status || undefined}
        optionList={['使用中', '已失效', '已用完'].map(label => ({ label, value:label }))}
        onChange={status => setDraft({ ...draft, status:status || '' })}/>
      <Select aria-label="套餐 / 规格" placeholder="套餐 / 规格" showClear value={draft.specification || undefined}
        optionList={knownSpecs.map(label => ({ label, value:label }))}
        onChange={specification => setDraft({ ...draft, specification:specification || '' })}/>
      <Button theme="solid" htmlType="submit">查询</Button>
      <ExportButton disabled={!filtered.length} onClick={download}>导出表格</ExportButton>
    </form>
    <Table size="small" rowKey="id" dataSource={filtered} columns={specColumns} scroll={{ x:'max(100%, 1050px)' }}
      pagination={false} empty={empty('暂无规格用量数据')}/>
  </div>;
}

function CustomerInfo({ customer, initial, routing, workspace, initialSection }) {
  const translateLabel = useChannelText();
  const [draft, setDraft] = useState(initial);
  const [query, setQuery] = useState(initial);
  const [section, setSection] = useState(initialSection);
  const [tagged, setTagged] = useState(false);
  const [specBilling, setSpecBilling] = useState('plan');
  const [specDraft, setSpecDraft] = useState(blankSpecQuery);
  const [specQuery, setSpecQuery] = useState(blankSpecQuery);
  const ownsSample = customer.id === detailCustomer.id;
  const whole = ownsSample && inRange(weekStart, query) && inRange(liveDay, query);
  const keyword = query.model.trim().toLowerCase();
  const serviceModels = usesCurrentServices(customer.id) ? routing.services : null;
  const serviceNames = useMemo(() => new Map(serviceModels?.map(model => [model.callId, model.name]) || []), [serviceModels]);
  const matchesModel = useCallback(name => (name + ' ' + (serviceNames.get(name) || '')).toLowerCase().includes(keyword), [keyword, serviceNames]);
  const demo = useMemo(() => customerDetailSample(customer, query, matchesModel, serviceModels ?? undefined), [customer, query, matchesModel, serviceModels]);
  const hasSummary = demo ? demo.requests > 0 : whole && !keyword;
  const models = demo?.models ?? (whole ? sample.models.filter(row => matchesModel(row[0])) : []);
  const minutes = demo?.calls ?? (ownsSample && inRange(liveDay, query) ? sample.detailRows.filter(row => matchesModel(row[1])) : []);
  const limits = demo?.limits ?? (ownsSample ? limitRows.filter(row => matchesModel(row.model)) : []);
  const identity = [
    ['客户名称', customer.name], ['客户 ID', customer.displayId],
    ['客户类型', demo || ownsSample ? sample.enterpriseCustomer : '—'],
    ['省份 / 城市 / 区县', ownsSample ? '江苏　苏州　相城区分公司' : '—'],
    ['活跃天数', hasSummary ? (demo?.activeDays ?? 7) + ' 天' : '—'], ['专业公司名称', '—'],
  ];
  const [grain, setGrain] = useState('minute');
  const spec = useMemo(() => section === 'specs' ? customerSpecificationUsage(workspace, customer.id, query.end) : { rows:[], labels:[] },
    [section, workspace, customer.id, query.end]);
  const specRows = spec.rows.filter(row => row.billing === specBilling
    && (!keyword || matchesModel(row.specification) || row.modelNames.some(matchesModel)));
  const filteredSpecs = specRows.filter(row => (!specQuery.keyword || (row.order + ' ' + row.resource).toLowerCase().includes(specQuery.keyword.trim().toLowerCase()))
    && (!specQuery.status || row.status === specQuery.status)
    && (!specQuery.specification || row.specification === specQuery.specification));
  const downloads = {
    calls: () => exportCalls(minutes, grain, query.end, exportCsv),
    models: () => exportCsv('模型使用概览_' + query.end, modelColumns.map(column => column.title),
      models.map(row => [...row.slice(0, -1).map((value, index) => index === 0 || String(value).includes('%') ? value : Number(String(value).replaceAll(',', ''))), row.at(-1).join(' / ')])),
    limits: () => exportCsv('用户模型限流信息', limitColumns.map(column => column.title),
      limits.map(row => limitColumns.map(column => row[column.dataIndex]))),
    specs: () => exportCsv('规格用量_' + query.end, specColumns.map(column => column.title),
      filteredSpecs.map(row => specColumns.map(column => column.render ? column.render(row[column.dataIndex], row) : row[column.dataIndex]))),
  };
  const canExport = { models:models.length, calls:minutes.length, limits:limits.length, specs:filteredSpecs.length }[section];
  return <div className="ca-detail-stack">
    <form id="ca-info-export" hidden onSubmit={event => {
      event.preventDefault();
      if (canExport) downloads[section]();
      else EMessage.info('所选条件暂无可导出的样本');
    }}/>
    <Section className="ca-filter"><form onSubmit={event => { event.preventDefault(); setQuery(draft); }}>
      <label>{translateLabel("模型")}<Input aria-label={translateLabel("模型展示名称")} placeholder="输入模型展示名称" value={draft.model}
        onChange={model => setDraft({ ...draft, model })}/></label>
      <label>{translateLabel("日期范围")}<DateFields draft={draft} onChange={setDraft}/></label>
      <Button theme="solid" htmlType="submit">查询</Button>
      <ExportButton onClick={downloads[section]} disabled={!canExport}>导出表格</ExportButton>
    </form></Section>
    <Section title="客户基础信息">
      <dl className="ca-identity">{identity.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>
        {label === '客户 ID' ? <Text copyable>{value}</Text> : value}
        {label === '客户类型' && (demo || ownsSample) && <>
          {tagged && <Tag size="small" color="blue">大型客户</Tag>}
          <Button theme="borderless" size="small" onClick={() => setTagged(!tagged)}>{tagged ? '移除' : '添加'}大型客户标签</Button>
        </>}
      </dd></div>)}</dl>
    </Section>
    {serviceModels && !serviceModels.length && <Section>{empty(routeMessage(routing))}</Section>}
    <div className="ca-two">
      <RequestStatusRing data={demo?.requestStates ?? sample.requestStates} number={demo ? flowAmount(demo.requests) : '145.7 万次'} available={hasSummary}/>
      <Ring title="Token 分布（亿 Token）" data={demo?.tokenParts ?? sample.tokenParts} number={demo ? billions(demo.tokens) : '1855.61'} center="总 Token" reverse available={hasSummary}/>
    </div>
    <Section title="客户端分布">
      {hasSummary ? <HorizontalBarChart label="客户端分布" unit="%" rows={(demo?.clientMix ?? sample.clientMix).map(([name, value, color]) => ({ name, value, color }))}
        height={248}/> : empty('所选条件暂无客户端样本')}
    </Section>
    <div className="ca-lower"><Tabs activeKey={section} onChange={setSection}>
      <Tabs.TabPane itemKey="models" tab="模型使用概览"><Section>
        <Table size="small" pagination={false} rowKey="model" scroll={{ x: 'max(100%, 1060px)' }}
          columns={modelColumns} dataSource={models.map(row => Object.fromEntries(modelColumns.map((column, index) => [column.dataIndex, row[index]])))}
          empty={empty('所选条件暂无模型用量样本')}/>
      </Section></Tabs.TabPane>
      <Tabs.TabPane itemKey="limits" tab="用户模型限流信息"><Section>
        <Table size="small" rowKey="model" columns={limitColumns} pagination={false} dataSource={limits}
          empty={empty('暂无该客户的用户模型限流样本')}/>
      </Section></Tabs.TabPane>
      <Tabs.TabPane itemKey="calls" tab="客户调用明细"><Section>
        {section === 'calls' && <CustomerCallDetail rows={minutes} grain={grain} setGrain={setGrain}
          showSampleTrend={!demo && whole} matchesModel={matchesModel} modelLimits={demo?.limits} serviceNames={serviceNames}/>}
      </Section></Tabs.TabPane>
      <Tabs.TabPane itemKey="specs" tab="规格用量"><Section>
        <SpecificationUsage rows={specRows} labels={spec.labels} filtered={filteredSpecs} billing={specBilling} setBilling={value => {
          setSpecBilling(value); setSpecDraft(blankSpecQuery); setSpecQuery(blankSpecQuery);
        }} draft={specDraft} setDraft={setSpecDraft} apply={() => setSpecQuery(specDraft)} download={downloads.specs}/>
      </Section></Tabs.TabPane>
    </Tabs></div>
  </div>;
}

function OrganizationAnalysis({ organizationTenant, params, workspace }) {
  const labelWithDetail = useDisplayLabel();
  const today = usagePreset('today');
  const initial = operationsPeriodFromQuery(params).range;
  const mode = params.get('mode') === 'range' ? 'range' : 'day';
  const range = mode === 'day' ? { start:initial.end, end:initial.end } : initial;
  const [draft, setDraft] = useState({ ...range, mode });
  const [lookup, setLookup] = useState({ field:'id', keyword:'', submitted:false, found:false });
  const filter = organizationTenant && workspace ? { tenant:[organizationTenant.id] } : null;
  const rows = filter ? filterAnalytics(workspace, { ...filter, ...range }) : [];
  const live = filter ? filterAnalytics(workspace, { ...filter, ...today }) : [];
  const modelMetrics = filter ? customerModelDetails(workspace, rows, range.start, range.end) : [];
  const tokenSum = models => {
    const known = models.filter(item => item.unit === 'Token' && item.total != null);
    return known.length ? known.reduce((sum, item) => sum + item.total, 0) : null;
  };
  const total = tokenSum(modelMetrics);
  const liveTokens = filter ? tokenSum(customerModelDetails(workspace, live, today.start, today.end)) : null;
  const priorRange = previousRange(range.start, range.end);
  const priorRows = filter && mode === 'day' ? filterAnalytics(workspace, { ...filter, ...priorRange }) : [];
  const prior = filter && mode === 'day'
    ? tokenSum(customerModelDetails(workspace, priorRows, priorRange.start, priorRange.end)) : null;
  const change = total == null || prior == null ? null : total - prior;
  const resultColumns = [
    { dataIndex:'model', title:'模型' }, { dataIndex:'calls', title:'调用次数', align:'right', render:fmt },
    { dataIndex:'total', title:'计量用量', align:'right', render:(value, item) => value == null ? '待确认' : `${fmt(value)} ${item.unit}` },
    { dataIndex:'success', title:'HTTP 请求成功率', align:'right', render:value => value == null ? '—' : value.toFixed(2) + '%' },
  ];
  const detailsHref = filters => '#/admin-2/customer-usage-detail?' + new URLSearchParams({ customer:organizationTenant.id, ...filters });
  const download = () => exportCsv('组织数据_' + range.end, ['组织 ID', '组织名称', '开始日期', '结束日期', ...resultColumns.map(item => item.title)],
    modelMetrics.map(item => [organizationTenant.id, organizationTenant.name, range.start, range.end, item.model,
      item.calls, item.total == null ? '待确认' : `${item.total} ${item.unit}`, item.success == null ? '—' : item.success.toFixed(2) + '%']));
  const query = event => {
    event.preventDefault();
    const selected = operationsPeriod('custom', { start:draft.mode === 'day' ? draft.end : draft.start, end:draft.end });
    location.hash = '#/admin-2/organization-analysis?' + new URLSearchParams({ ...selected.range, mode:draft.mode });
  };
  const trendStart = new Date(Date.parse(range.end) - 29 * 86400000).toISOString().slice(0, 10);
  const trendRows = filter && mode === 'day' ? filterAnalytics(workspace, { ...filter, start:trendStart, end:range.end }) : [];
  const points = trendRows.length ? timeBuckets(trendRows, trendStart, range.end) : [];
  const activeOrganizations = Number(rows.length > 0);
  const averageActive = days => {
    const period = points.slice(-days);
    return period.length ? Number((period.filter(item => item.calls > 0).length / period.length).toFixed(2)) : '—';
  };
  const overview = [
    ['日活跃组织总数', activeOrganizations, '个', Users],
    ['日活跃组织数变化量', activeOrganizations - Number(priorRows.length > 0), '个', Activity],
    ['周日均活跃组织数', averageActive(7), '个', ChartNoAxesColumn],
    ['月日均活跃组织数', averageActive(30), '个', ChartNoAxesColumn],
    ['夜间 Token 调用量', '—', '亿 Token', History], ['日间 Token 调用量', '—', '亿 Token', History],
    ['忙时 Token 调用量', '—', '亿 Token', Activity], ['闲时 Token 调用量', '—', '亿 Token', Activity],
  ];
  const modelRanking = modelMetrics.filter(item => item.unit === 'Token' && item.total != null).sort((first, second) => second.total - first.total).slice(0, 10);
  const rank = (title, value) => <Section title={title}>
    {value == null ? empty('所选范围暂无可比较记录') : <ol className="ca-ranks"><li>
      <RankEmblem place={1}/><Users size={16} aria-hidden="true"/>
      <span className="ca-rank-copy"><a href={detailsHref(range)}>{organizationTenant.name}</a></span>
      <strong className="ca-rank-value">{fmt(value)} Token</strong>
    </li></ol>}
  </Section>;
  return <div className="admin-page-stack xa24-page ca-page">
    <AdminPageHeading title="组织数据" className="xa24-entry-header" artwork={analysisArtwork} description="查看组织活跃情况、Token 用量和调用明细。">
      <ExportButton onClick={download} disabled={!modelMetrics.length}/>
    </AdminPageHeading>
    {filter ? <>
      <Section className="ca-live-panel">
        <CopyTitle note="今日实时"><ChartNoAxesColumn size={16} aria-hidden="true"/>组织 Token 总调用量</CopyTitle>
        <a className="ca-live-customer ca-organization-live" href={detailsHref(today)}>
          <strong>{organizationTenant.name}</strong>
          <small>{organizationTenant.id}</small>
          <span className="ca-live-value">{liveTokens == null ? '—' : fmt(liveTokens)} <small>Token</small></span>
        </a>
      </Section>
      <Section className="ca-query">
        <div className="ca-query-layout">
          <section className="ca-filter">
            <CopyTitle id="ca-organization-date-title">时间筛选</CopyTitle>
            <form aria-labelledby="ca-organization-date-title" onSubmit={query}>
              <div className="ca-segment" aria-label="统计方式" role="group">
                <button type="button" aria-pressed={draft.mode === 'day'} onClick={() => setDraft({ ...draft, start:draft.end, mode:'day' })}>按日</button>
                <button type="button" aria-pressed={draft.mode === 'range'} onClick={() => setDraft({ ...draft, mode:'range' })}>按时间范围</button>
              </div>
              <DateFields draft={draft} onChange={setDraft} single={draft.mode === 'day'}
                limitDate={value => dayOf(Number(value)) > today.end}/>
              <Button theme="solid" htmlType="submit">查询</Button>
            </form>
          </section>
          <section className="ca-tenant-lookup">
            <CopyTitle id="ca-organization-lookup-title">组织实时数据查询</CopyTitle>
            <form className="ca-spec-filters" aria-labelledby="ca-organization-lookup-title" onSubmit={event => {
              event.preventDefault();
              const value = lookup.keyword.trim().toLowerCase();
              const found = Boolean(value) && (lookup.field === 'id'
                ? organizationTenant.id.toLowerCase() === value : organizationTenant.name.toLowerCase().includes(value));
              setLookup({ ...lookup, submitted:true, found });
            }}>
              <Select aria-label="查询条件" value={lookup.field} optionList={[
                { value:'id', label:'组织 ID' }, { value:'name', label:'组织名称' },
              ]} onChange={field => setLookup({ field, keyword:'', submitted:false, found:false })}/>
              <Input aria-label="查询组织" value={lookup.keyword} placeholder={lookup.field === 'id' ? '输入组织 ID' : '输入组织名称'}
                showClear onChange={keyword => setLookup({ ...lookup, keyword, submitted:false })}/>
              <Button theme="solid" htmlType="submit">查询</Button>
            </form>
            {lookup.submitted && <div className="ca-lookup-status" role="status">
              {lookup.found ? <a className="ca-action-link" href={detailsHref(today)}>{labelWithDetail('组织用量详情', organizationTenant.name)}</a>
                : '当前管理范围内没有匹配的组织'}
            </div>}
          </section>
        </div>
      </Section>
      {mode === 'day' ? <>
        <Section title="数据概览">
          <dl className="ca-organization-kpis">
            {overview.map(([label, value, unit, Icon]) => <div key={label}>
              <dt><Icon size={16} aria-hidden="true"/>{label}</dt>
              <dd>{value} <small>{unit}</small></dd>
            </div>)}
          </dl>
        </Section>
        <div className="ca-two">
          <Ring title="组织分类情况" data={[[organizationTenant.type || '未记录', 1, '1', '100%', '#0874f8']]}
            number={activeOrganizations} center="活跃组织" available={activeOrganizations > 0}/>
          <Section title="日活跃组织数趋势">
            {points.length ? <TimeSeriesChart compact legendAtTop showData={false} type="area" unit="个" label="日活跃组织数"
              height={218} labels={points.map(item => item.label)}
              series={[{ label:'日活跃组织数', color:'#0874f8', values:points.map(item => Number(item.calls > 0)) }]}/>
              : empty('所选时间范围暂无调用记录')}
          </Section>
        </div>
        <div className="ca-three">
          {rank('组织调用量排行榜', total)}
          {rank('Token 用量增长 Top 10 组织', change > 0 ? change : null)}
          {rank('Token 用量下降 Top 10 组织', change < 0 ? Math.abs(change) : null)}
        </div>
      </> : <div className="ca-two">
        {['模型 Token 用量排行', '组织与模型 Token 用量排行'].map((title, index) => <Section key={title} title={title}>
          {modelRanking.length ? <HorizontalBarChart label={title} unit="Token" height={218}
            rows={modelRanking.map(item => ({ name:index ? labelWithDetail(organizationTenant.name, item.model) : item.model,
              value:item.total, color:'#1a6aff' }))}/> : empty('所选时间范围暂无已确认的 Token 用量')}
        </Section>)}
      </div>}
      <Section title="调用明细">
        <Table size="small" rowKey="id" dataSource={modelMetrics} columns={resultColumns}
          empty={empty('所选时间范围暂无调用记录')} pagination={{ pageSize:10, showTotal:true }}/>
      </Section>
    </> : <Section>{empty('尚未配置默认组织')}</Section>}
  </div>;
}

function CommercialCustomerAnalysis({ detail, params, workspace }) {
  const [tab, setTab] = useState(params.get('tab') === 'flow' ? 'flow' : 'info');
  const [infoSection, setInfoSection] = useState(params.get('section') === 'limits' ? 'limits' : 'models');
  const [serviceData, setServiceData] = useState({ rows: [], loading: true, error: '' });
  const [readVersion, setReadVersion] = useState(0);
  const shouldReadServices = detail && (tab === 'flow' || usesCurrentServices(params.get('customer')));
  useEffect(() => {
    if (!shouldReadServices) return;
    const request = new AbortController();
    cloudAdminRequest('/model-services-new', { signal: request.signal }).then(result => {
      if (!request.signal.aborted) setServiceData({ ...result, loading: false, error: '' });
    }).catch(() => {
      if (!request.signal.aborted) setServiceData({ rows: [], loading: false, error: '模型服务配置读取失败' });
    });
    return () => request.abort();
  }, [shouldReadServices, readVersion]);
  const services = useMemo(() => shouldReadServices && workspace && serviceData.rows.length
    ? thirdPartyObservationServices(workspace, serviceData.rows, serviceData.defaults?.strategy ?? DEFAULT_ROUTING_STRATEGY) : [],
  [shouldReadServices, workspace, serviceData]);
  const routing = { services, loading: serviceData.loading, error: serviceData.error, retry: () => {
    setServiceData({ rows: [], loading: true, error: '' });
    setReadVersion(version => version + 1);
  } };
  useEffect(() => { if (detail) window.scrollTo({ top: 0, behavior: 'instant' }); }, [detail]);
  if (!detail) return <div className="admin-page-stack xa24-page ca-page"><Overview params={params}/></div>;
  const customer = customers.find(item => item.id === params.get('customer'));
  const sourceRange = { start: date(params.get('start'), historicalDay), end: date(params.get('end'), historicalDay), mode: params.get('mode') || 'day' };
  const model = params.get('model') || '';
  const initial = params.get('source') === 'live' || !model && sourceRange.start === sourceRange.end && sourceRange.end === historicalDay
    ? { start: weekStart, end: liveDay, model }
    : { start: sourceRange.start, end: sourceRange.end, model };
  function returnToList() {
    if (history.state?.fromCustomerAnalysisList) {
      history.back();
      return;
    }
    location.hash = homeHref(sourceRange);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  return <div className="admin-page-stack xa24-page ca-page">
    <header className="ca-detail-heading xa24-detail-header">
      <nav aria-label="面包屑" className="ca-detail-crumbs">
        <Button icon={<ChevronLeft size={16} aria-hidden="true"/>} aria-label="返回客户数据" theme="borderless" onClick={returnToList}/>
        <Typography.Text link={{ href:homeHref(sourceRange), onClick:event => { event.preventDefault(); returnToList(); } }}>{titleHome}</Typography.Text>
        <span aria-hidden="true">/</span>
        <Title heading={4} component="h1">{customer?.name || '客户详情'}</Title>
      </nav>
      <div className="ca-detail-actions">
        {customer && <Text type="tertiary" size="small">样例数据</Text>}
        <Button htmlType="submit" form={tab === 'flow' ? 'ca-flow-export' : 'ca-info-export'} theme="light" type="tertiary"
          icon={<Download size={16} aria-hidden="true"/>} disabled={!customer}>数据导出</Button>
      </div>
    </header>
    {customer ? <Tabs activeKey={tab} onChange={setTab}>
      <Tabs.TabPane itemKey="info" tab={<span className="ca-tab-label"><Users size={14} aria-hidden="true"/>{titleInfo}</span>}>
        <CustomerInfo key={customer.id + ':' + infoSection} customer={customer} initial={initial} routing={routing} workspace={workspace} initialSection={infoSection}/>
      </Tabs.TabPane>
      <Tabs.TabPane itemKey="flow" tab={<span className="ca-tab-label"><Link2 size={14} aria-hidden="true"/>{titleFlow}</span>}>
        <Traffic key={customer.id} initialCustomer={customer} initialRange={initial} routing={routing} onViewLimits={(customerId, model) => {
          const next = new URLSearchParams(params);
          next.set('customer', customerId);
          next.set('tab', 'info');
          next.set('section', 'limits');
          if (model) next.set('model', model);
          else next.delete('model');
          location.hash = '#/admin-2/customer-analysis-detail?' + next;
          setInfoSection('limits'); setTab('info');
        }}/>
      </Tabs.TabPane>
    </Tabs> : empty('客户不存在，请返回客户数据重新选择')}
  </div>;
}

export default function CustomerAnalysis({ organization, organizationTenant, ...props }) {
  return organization
    ? <OrganizationAnalysis key={props.params.toString()} organizationTenant={organizationTenant} {...props}/>
    : <CommercialCustomerAnalysis {...props}/>;
}

