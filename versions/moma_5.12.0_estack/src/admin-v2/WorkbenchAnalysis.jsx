import { useMemo, useState } from 'react';
import { Activity, ChartNoAxesColumn, CircleAlert, RotateCw, Users } from 'lucide-react';
import { Button, Card, DatePicker, Input, Select } from './xa24/HaloUI.jsx';
import AdminPageHeading from './AdminPageHeading.jsx';
import AdminTable from './AdminTable.jsx';
import { AdminModal } from './AdminOverlay.jsx';
import TableFieldHelp from '../components/TableFieldHelp.jsx';
import { Chart, DonutChart } from '../components/AnalyticsCharts.jsx';
import { DataZoomComponent } from 'echarts/components';
import { use as useChartComponents } from 'echarts/core';
import { dayOf } from './analytics.js';
import { analysisFilters, businessFacts, businessSummary, operationBuckets, operationFacts, supplyGroups, supplySummary } from './operations-analysis.js';
import { usageFilterOptions, usageModelTypes, usagePreset } from './usage-analysis.js';
import { callObservations, observationTime } from './call-observations.mjs';
import noChart from './xa28-artwork/noChart.png';
import providerArtwork from './xa28-artwork/dataAnalysisProvider.png';
import modelArtwork from './xa28-artwork/dataAnalysisModel.png';
import errorArtwork from './xa28-artwork/modelObservationError.png';
import costArtwork from './xa28-artwork/costAnalysisList.png';
import legacyArtwork from './xa28-artwork/rateLimitManage.png';
import './workbench-analysis.css';

useChartComponents([DataZoomComponent]);

const day = 86_400_000;
const color = '#3b82f6';
const colors = [color, '#24d04c', '#facc15', '#ff7a45', '#9b8cff', '#36cfc9'];
const number = value => Number.isFinite(value) ? value.toLocaleString('zh-CN', { maximumFractionDigits: 2 }) : '—';
const money = (value, currency) => Number.isFinite(value) && currency ? `${number(value)} ${currency}` : '—';
const headings = {
  'provider-analysis': ['服务商分析', '对比各服务商的调用量、Token 用量和成功率。', providerArtwork],
  'model-analysis': ['模型分析', '查看不同模型的调用表现和用量分布。', modelArtwork],
  'error-analysis': ['错误与异常统计', '查看调用错误趋势和分布，定位异常。', errorArtwork],
  'cost-center': ['费用中心', '查看模型调用产生的费用和明细。', costArtwork],
  'legacy-traffic': ['流量管理(旧)', '查看和维护网关侧限流配置。', legacyArtwork],
};
const recentRange = (days, now = Date.now()) => ({ start: dayOf(now - (days - 1) * day), end: dayOf(now) });

function DateRange({ range, onChange }) {
  return <DatePicker className="xa29-analysis-dates" aria-label="时间范围" type="dateRange" format="yyyy-MM-dd"
    value={[range.start, range.end]} showClear={false} inputReadOnly needConfirm
    disabledDate={value => dayOf(value.getTime()) > dayOf(Date.now())}
    onChange={dates => {
      if (Array.isArray(dates) && dates.every(Boolean)) onChange({ start: dates[0], end: dates[1] });
    }}/>;
}

const selectOptions = rows => rows.map(row => ({ label: row.name, value: row.id }));

function NoChart({ text = '暂无数据' }) {
  return <div className="xa29-no-chart"><img src={noChart} alt=""/><span>{text}</span></div>;
}

function ChartPanel({ title, unit, labels, series, description, icon: Icon = ChartNoAxesColumn }) {
  const option = {
    animation: false,
    grid: { top: 28, bottom: 72, left: 8, right: 36, containLabel: true },
    color: series.map(row => row.color),
    legend: { show: series.length > 1, top: 0, right: 12 },
    tooltip: { trigger: 'axis', valueFormatter: value => `${number(value)}${unit || ''}`, confine: true },
    xAxis: { type: 'category', data: labels, boundaryGap: false, axisTick: { show: false }, axisLabel: { hideOverlap: true } },
    yAxis: { type: 'value', max: unit === '%' ? 100 : undefined, splitLine: { lineStyle: { type: 'dashed', color: '#e7e9ef' } } },
    dataZoom: [{ type: 'slider', height: 20, bottom: 13, left: 42, right: 46, borderColor: '#d9e2f3',
      backgroundColor: '#e8edf8', fillerColor: 'rgb(26 106 255 / 8%)', showDetail: false, brushSelect: false }],
    series: series.map(row => ({ name: row.label, type: 'line', data: row.values, showSymbol: row.values.length === 1,
      smooth: .22, areaStyle: { opacity: .1 }, lineStyle: { width: 2 } })),
  };
  return <section className="xa29-analysis-chart">
    <h2><Icon size={16} aria-hidden="true"/>{description ? <TableFieldHelp name={title} description={description}/> : title}</h2>
    {series.some(row => row.values.some(Number.isFinite)) ? <Chart label={title} option={option} height={276}/> : <NoChart/>}
  </section>;
}

function Distribution({ title, values, totalLabel }) {
  const rows = values.map(({ name, value }, index) => ({ label: name, value, color: colors[index % colors.length] }));
  const total = rows.reduce((sum, row) => sum + row.value, 0);
  return <section className="xa29-analysis-chart">
    <h2>{title}</h2>
    {total > 0 ? <div className="xa29-analysis-distribution">
      <DonutChart rows={rows} centerLabel={totalLabel} centerValue={number(total)} label={title} height={205} showData={false}/>
      <ul>{rows.map(row => <li key={row.label}><span><i style={{ backgroundColor: row.color }}/>{row.label}</span><b>{number(row.value)}</b></li>)}</ul>
    </div> : <NoChart/>}
  </section>;
}

const tokenExplanation = '只统计已确认计量且以 Token 为单位的调用。';
const errorExplanation = '失败次数占有明确成功或失败结果的调用次数的比例。';
const dimensions = [
  ['服务商活跃客户数', '', 'customers', Users], ['服务商总调用次数', '次', 'attemptsCount', Activity],
  ['服务商输入Token', 'Token', 'input'], ['服务商输出Token', 'Token', 'output'],
  ['服务商总 Token 量', 'Token', 'total', ChartNoAxesColumn, tokenExplanation],
  ['服务商调用失败总数', '次', 'failedAttempts', CircleAlert],
  ['服务商整体错误率', '%', 'errorRate', CircleAlert, errorExplanation],
];
const modelDimensions = [
  ['模型对应服务商调用次数', '次', 'attemptsCount', Activity],
  ['模型对应服务商 Token 消耗', 'Token', 'total', ChartNoAxesColumn, tokenExplanation],
  ['模型对应服务商失败次数', '次', 'failedAttempts', CircleAlert],
  ['模型对应服务商错误率', '%', 'errorRate', CircleAlert, errorExplanation],
];
const totalFor = (rows, key) => {
  const known = rows.map(row => row.value[key]).filter(Number.isFinite);
  return known.length ? known.reduce((total, value) => total + value, 0) : null;
};
function providerMetrics(groups) {
  const served = groups.flatMap(group => group.rows.filter(row => row.served));
  const data = supplySummary(served);
  const failedAttempts = groups.reduce((sum, group) => sum + group.failedAttempts, 0);
  const attemptsCount = groups.reduce((sum, group) => sum + group.attemptsCount, 0);
  const known = attemptsCount - groups.reduce((sum, group) => sum + group.unknownAttempts, 0);
  const tokens = served.filter(row => row.unit === 'Token' && row.value.complete);
  return { ...data, input: totalFor(tokens, 'input'), output: totalFor(tokens, 'output'), attemptsCount, failedAttempts,
    errorRate: known ? failedAttempts / known * 100 : null };
}

function ProviderAndModel({ state, modelView }) {
  const [range, setRange] = useState(() => recentRange(7));
  const [provider, setProvider] = useState('');
  const [modelType, setModelType] = useState('');
  const [selectedModel, setModel] = useState(null);
  const options = useMemo(() => usageFilterOptions(state), [state]);
  const models = options.models.filter(item => !modelType || item.groupId === modelType);
  const selectedFacts = useMemo(() => operationFacts(state, range, {
    ...analysisFilters(), providers: provider ? [provider] : [],
  }, Date.now(), Boolean(provider)), [state, range, provider]);
  const activeModelIds = new Set(selectedFacts.map(row => row.modelId));
  const defaultModel = modelView ? (models.find(row => activeModelIds.has(row.id)) || models[0])?.id : '';
  const model = selectedModel ?? defaultModel;
  const facts = modelView ? selectedFacts.filter(row => row.modelId === model) : selectedFacts;
  const buckets = operationBuckets(facts, range);
  const daily = buckets.map(bucket => supplyGroups(state, bucket.rows));
  const groups = supplyGroups(state, facts);
  const metrics = daily.map(providerMetrics);
  function renderTrend([title, unit, key, icon, description]) {
    const series = modelView ? groups.map((group, index) => ({
      label: group.name, color: colors[index % colors.length], values: daily.map(rows => rows.find(row => row.id === group.id)?.[key] ?? null),
    })) : [{ label: title, color, values: facts.length ? metrics.map(row => row[key]) : [] }];
    return <ChartPanel key={key} {...{ title, unit, series, icon, description }} labels={buckets.map(row => row.label)}/>;
  }
  return <Card className="xa24-page-card xa29-analysis-content">
    <div className="xa29-analysis-filter">
      {modelView ? <div className="xa29-analysis-filter-field"><span>模型类型</span><div className="xa29-analysis-models">
        <Select aria-label="模型类型" placeholder="请选择模型类型" value={modelType || undefined} optionList={selectOptions(usageModelTypes)}
          showClear filter onChange={value => { setModelType(value || ''); setModel(''); }}/>
        <Select aria-label="模型名称" placeholder="请选择模型名称" value={model || undefined} optionList={selectOptions(models)}
          showClear filter onChange={value => setModel(value || '')}/>
      </div></div> : <div className="xa29-analysis-filter-field"><span>服务商</span>
        <Select aria-label="服务商" placeholder="请选择服务商" value={provider || undefined} optionList={selectOptions(options.providers)}
          showClear filter onChange={value => setProvider(value || '')}/>
      </div>}
      <div className="xa29-analysis-filter-field"><span>时间</span><DateRange range={range} onChange={setRange}/></div>
      <Button className="xa29-analysis-reset" theme="borderless" aria-label="重置" title="重置" size="small" icon={<RotateCw size={16}/>} onClick={() => {
        setProvider(''); setModelType(''); setModel(null); setRange(recentRange(7));
      }}/>
    </div>
    {modelView ? model ? <div className="xa29-analysis-chart-grid">
      {modelDimensions.slice(0, 2).map(renderTrend)}
      <Distribution title="模型对应服务商调用占比" totalLabel="调用总次数"
        values={groups.map(row => ({ name: row.name, value: row.attemptsCount }))}/>
      <Distribution title="模型对应服务商 Token 消耗占比" totalLabel="Token 总量"
        values={groups.map(row => ({ name: row.name, value: row.total }))}/>
      {modelDimensions.slice(2).map(renderTrend)}
    </div> : <NoChart text="请选择模型名称后查看数据"/> : <div className="xa29-analysis-chart-grid">{dimensions.map(renderTrend)}</div>}
  </Card>;
}

function ErrorAnalysis({ state }) {
  const [period, setPeriod] = useState('5min');
  const [custom, setCustom] = useState([]);
  const now = Date.now();
  const today = usagePreset('today', now);
  const days = { today: 1, threeDays: 3, week: 7 }[period];
  const selected = period === 'custom' && custom.length === 2;
  const start = selected ? custom[0].getTime() : period === '5min' ? now - 300_000
    : Date.parse(today.start + 'T00:00:00+08:00') - ((days ?? 1) - 1) * day;
  const end = selected ? Math.min(now, custom[1].getTime()) : now;
  const step = period === '5min' ? 60_000 : end - start <= day ? 3_600_000 : day;
  const rows = useMemo(() => callObservations(state).requests, [state]);
  const observations = (period === 'custom' && !selected || end <= start || end - start > day * 365)
    ? [] : rows.filter(row => row.purpose === 'customer' && row.at >= start && row.at < end);
  const groups = Array.from({ length: Math.max(0, Math.min(365, Math.ceil((end - start) / step))) }, (_, index) => ({
    label: observationTime(start + index * step).slice(5, step < day ? 16 : 10), rows: [],
  }));
  for (const row of observations) groups[Math.floor((row.at - start) / step)]?.rows.push(row);
  const failed = observations.filter(row => row.outcome === 'failed');
  const breakdown = [
    { name: '4xx错误', value: failed.filter(row => row.status >= 400 && row.status < 500).length },
    { name: '5xx错误', value: failed.filter(row => row.status >= 500 && row.status < 600).length },
    { name: '其他错误', value: failed.filter(row => !(row.status >= 400 && row.status < 600)).length },
  ];
  const series = [
    ['调用失败总次数', '次', group => group.rows.filter(row => row.outcome === 'failed').length],
    ['整体错误率', '%', group => {
      const known = group.rows.filter(row => ['failed', 'success'].includes(row.outcome));
      return known.length ? known.filter(row => row.outcome === 'failed').length / known.length * 100 : null;
    }, errorExplanation],
    ['超时请求次数', '次', group => group.rows.filter(row => row.timeout).length],
  ];
  return <Card className="xa24-page-card xa29-analysis-content">
    <div className="xa29-analysis-filter xa29-error-filter">
      <h2>错误与异常统计</h2>
      <div className="xa29-analysis-filter-field">
        <span>时间</span>
        <div role="group" aria-label="时间范围" className="xa29-analysis-preset">
          {[['5min', '5分钟'], ['today', '今日'], ['threeDays', '近3日'], ['week', '近7日'], ['custom', '自定义']].map(([id, label]) =>
            <button type="button" key={id} aria-pressed={period === id} onClick={() => setPeriod(id)}>{label}</button>)}
        </div>
        {period === 'custom' && <DatePicker aria-label="自定义时间范围" type="dateTimeRange" format="yyyy-MM-dd HH:mm"
          timeZone="Asia/Shanghai" value={custom} timePickerOpts={{ format: 'HH:mm' }} needConfirm showClear={false} inputReadOnly
          onChangeWithDateFirst onChange={value => setCustom(value?.filter(Boolean) ?? [])}/>}
      </div>
    </div>
    <div className="xa29-analysis-chart-grid">
      {series.map(([title, unit, value, description]) => <ChartPanel key={title}
        {...{ title, unit, description }} icon={CircleAlert} labels={groups.map(group => group.label)}
        series={[{ label: title, color, values: observations.length ? groups.map(value) : [] }]}/>)}
      <Distribution title="分类型错误计数" totalLabel="错误总数" values={breakdown}/>
    </div>
  </Card>;
}

function PriceBreakdown({ price }) {
  const lines = price?.breakdown;
  return lines?.length ? <div className="xa29-cost-price">
    {lines.map(item => <span key={item.name}>{item.name} <b>{money(item.price, price.currency)} / {item.unit}</b></span>)}
  </div> : '—';
}

function CostCenter({ state }) {
  const [range, setRange] = useState(() => recentRange(30));
  const [model, setModel] = useState('');
  const [provider, setProvider] = useState('');
  const [detail, setDetail] = useState(null);
  const options = useMemo(() => usageFilterOptions(state), [state]);
  const rows = useMemo(() => businessFacts(state, operationFacts(state, range, {
    ...analysisFilters(), model: model ? [model] : null,
  })).filter(row => !provider || row.purchases.some(item => item.providerId === provider)), [state, range, model, provider]);
  const currencies = [...new Set(rows.flatMap(row => [row.sale?.currency, row.cost?.currency]).filter(Boolean))];
  const currency = currencies.length === 1 ? currencies[0] : null;
  const totals = businessSummary(rows, currency);
  const usage = totalFor(rows.filter(row => row.unit === 'Token' && row.value.complete), 'total');
  const columns = [
    { title: '模型名称', dataIndex: 'modelName', width: 180 },
    { title: '服务商', key: 'provider', width: 150, render: (_, row) => [...new Set(row.purchases.map(item => item.provider))].join('、') || '—' },
    { title: '模型接入时间', key: 'onboarded', width: 160, render: (_, row) => {
      const providerIds = new Set(row.purchases.map(item => item.providerId).filter(Boolean));
      const matches = state.modelSupplies?.filter(item => item.modelId === row.modelId && providerIds.has(item.providerId)) || [];
      const timestamps = matches.map(item => item.createdAt).filter(Boolean);
      return timestamps.length === 1 ? observationTime(Date.parse(timestamps[0])) : '—';
    } },
    { title: '服务商成本价', dataIndex: 'cost', width: 220, render: price => <PriceBreakdown price={price}/> },
    { title: '模型目录价', dataIndex: 'sale', width: 220, render: price => <PriceBreakdown price={price}/> },
    { title: '调用量', key: 'usage', width: 150, render: (_, row) => row.value.complete ? `${number(row.value.total)} ${row.unit}` : '—' },
    { title: '利润', key: 'profit', width: 110, render: (_, row) => money(row.profit, row.currency) },
    { title: '操作', key: 'actions', width: 72, fixed: 'right', render: (_, row) => <Button size="small" theme="borderless" onClick={() => setDetail(row)}>查看详情</Button> },
  ];
  return <Card className="xa24-page-card xa29-analysis-content">
    <div className="xa29-analysis-filter">
      <div className="xa29-analysis-filter-field"><span>模型名称</span><Select aria-label="模型名称" placeholder="请选择模型"
        optionList={selectOptions(options.models)} value={model || undefined} filter showClear onChange={value => setModel(value || '')}/></div>
      <div className="xa29-analysis-filter-field"><span>服务商</span><Select aria-label="服务商" placeholder="请选择服务商"
        optionList={selectOptions(options.providers)} value={provider || undefined} filter showClear onChange={value => setProvider(value || '')}/></div>
      <div className="xa29-analysis-filter-field"><span>时间</span><DateRange range={range} onChange={setRange}/></div>
      <Button className="xa29-analysis-reset" theme="borderless" aria-label="重置" title="重置" size="small" icon={<RotateCw size={16}/>}
        onClick={() => { setModel(''); setProvider(''); setRange(recentRange(30)); }}/>
    </div>
    <dl className="xa29-cost-metrics">
      {[['总调用量', number(usage)], ['总收入', money(totals.income, currency)], ['总利润', money(totals.profit, currency)]]
        .map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
    </dl>
    <AdminTable dataSource={rows} rowKey="id" scroll={{ x: 'max(100%, 1270px)' }} columns={columns}
      pagination={{ pageSize: 10, showTotal: true }} empty="暂无费用数据"/>
    {detail && <AdminModal visible title="费用详情" onCancel={() => setDetail(null)} footer={null} width={640}>
      <dl className="xa29-cost-metrics">
        {[['模型名称', detail.modelName], ['采购成本', money(detail.cost?.amount, detail.cost?.currency)],
          ['应计收入', money(detail.sale?.amount, detail.sale?.currency)], ['毛利', money(detail.profit, detail.currency)]]
          .map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
      {detail.reason && <p>{detail.reason}</p>}
    </AdminModal>}
  </Card>;
}

function LegacyTraffic() {
  return <Card className="xa24-page-card xa29-analysis-content">
    <div className="xa29-analysis-filter">
      <Input aria-label="用户 ID" placeholder="请输入用户 ID" icon="search" showClear/>
      <Button className="xa29-legacy-refresh" aria-label="刷新" title="暂时无法刷新旧版限流规则" icon={<RotateCw size={16}/>} disabled/>
    </div>
    <AdminTable rowKey="id" dataSource={[]} pagination={false} empty="暂无旧版限流规则"
      columns={[
        { key: 'expand', title: '', width: 40 },
        { key: 'id', title: '用户 ID', width: 200 },
        { key: 'name', title: '用户名称', width: 180 },
        { key: 'configuration', title: '用户级配置' },
        { key: 'actions', title: '操作', width: 160 },
      ]}/>
  </Card>;
}

export default function WorkbenchAnalysis({ page, state }) {
  const [title, description, artwork] = headings[page];
  return <div className="xa24-page xa29-analysis-page" data-analysis-page={page}>
    <AdminPageHeading {...{ title, description, artwork }} className="xa24-entry-header"/>
    {page === 'cost-center' ? <CostCenter state={state}/>
      : page === 'legacy-traffic' ? <LegacyTraffic/>
      : page === 'error-analysis' ? <ErrorAnalysis state={state}/>
      : <ProviderAndModel state={state} modelView={page === 'model-analysis'}/>}
  </div>;
}
