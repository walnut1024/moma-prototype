import { useMemo, useState } from 'react';
import { Button, Select, Table, Tag } from '@douyinfe/semi-ui';
import { Chart, TimeSeriesChart } from './AnalyticsCharts';
import { Activity, CircleCheck, Coins, Database, KeyRound, Route } from 'lucide-react';
import { shanghaiDate } from '../call-log-data.mjs';
import { bucketLabel } from '../usage-data.mjs';
import { tenantUsageMeter, tenantUsageReport, usageCacheRate, usageDimensionRows, usageMoney, usageRanking, usageSuccessRate, UNASSIGNED, USAGE_OVERVIEW } from '../tenant-usage-report.mjs';
import { usageValue } from '../admin-v2/usage-analysis';
import { experienceKeyId, projectServiceEnabled } from '../project-access.mjs';
import { activeProjectSpendBudget, PROJECT_BUDGET_PERIODS } from '../project-token-budget.mjs';
import ProjectBudgetNotice from './ProjectBudgetNotice';
import { ProjectTokenBudget, projectMoney, projectTime } from './ProjectConfiguration';
import TenantXa26TrendPicker, { selectXa26TrendModels } from './TenantXa26TrendPicker';

const DAY = 86_400_000;
const number = value => value == null ? '—' : value.toLocaleString('zh-CN');
const percent = value => value == null ? '—' : value.toFixed(1) + '%';
const feeNumber = value => value == null ? '—' : value.toLocaleString('zh-CN', { maximumFractionDigits:6 });
const compact = new Intl.NumberFormat('en', { notation:'compact', maximumFractionDigits:1 });
const concise = value => value == null ? '—' : compact.format(value);
const periods = [[7, '近 7 天'], [3, '近 3 天']];
const empty = [];
const trendColors = ['#1a6aff', '#f48924', '#1da898', '#8b54dc', '#e44d8b', '#65a530', '#436087'];

function change(value, previous, points = false) {
  if (value == null || previous == null || !points && previous === 0) return '较上期 —';
  const delta = points ? value - previous : (value / previous - 1) * 100;
  return `较上期 ${delta > 0 ? '+' : ''}${delta.toFixed(1)}${points ? ' 个百分点' : '%'}`;
}

export default function ProjectOverview({ xa26, ...props }) {
  return xa26 ? <Xa26ProjectOverview {...props} /> : <ClassicProjectOverview {...props} />;
}

function ClassicProjectOverview({ tenant, project, department, openTab, onNavigate }) {
  const [days, setDays] = useState(1);
  const [metric, setMetric] = useState('fees');
  const [selectedCurrency, setCurrency] = useState('CNY');
  const source = tenant.report, amountLabel = tenant.internal ? '内部成本' : '调用费用';
  const records = source?.records || [];
  const models = source?.models || [];
  const now = source?.asOf || new Date();
  const filters = { category:USAGE_OVERVIEW, billing:null, projectId:project.id };
  const end = shanghaiDate(now);
  const start = shanghaiDate(new Date(now.getTime() - (days - 1) * DAY));
  const previousNow = new Date(now.getTime() - days * DAY);
  const current = tenantUsageReport({ records, models, filters, now, range:{ start, end } });
  const previous = tenantUsageReport({ records, models, filters, now:previousNow,
    range:{ start:shanghaiDate(new Date(previousNow.getTime() - (days - 1) * DAY)), end:shanghaiDate(previousNow) } });
  const currencies = [...new Set([...current.summary.fees.keys(), ...previous.summary.fees.keys()])];
  const currency = currencies.includes(selectedCurrency) || !currencies.length ? selectedCurrency : currencies[0];
  const money = value => value == null ? '—' : value.toLocaleString('zh-CN', { style:'currency', currency, maximumFractionDigits:6 });
  const tiles = [
    ['请求数', current.summary.requests, previous.summary.requests, number],
    ['Token', current.summary.tokens, previous.summary.tokens, number],
    [amountLabel, usageMoney(current.summary, currency), usageMoney(previous.summary, currency), money],
    ['成功率', usageSuccessRate(current.summary), usageSuccessRate(previous.summary), percent],
  ];
  const trends = [
    ['调用量趋势', '次', '#207453', current.buckets.map(row => row.totals.requests)],
    [amountLabel + '趋势', currency, '#376ac0', current.buckets.map(row => usageMoney(row.totals, currency))],
  ];
  const labels = current.buckets.map(row => days === 1 ? bucketLabel(row.time) : bucketLabel(row.time).slice(0, 5));
  const ranked = [['模型', 'modelId', models], ['API Key', 'keyId', source?.keys || []]];
  return <>
    <ProjectBudgetNotice project={project} spend={tenant.projectBudgets[project.id]} />
    <div className="project-controls project-overview-toolbar">
      <label>统计时间 <Select aria-label="统计时间" value={days} onChange={setDays}
        optionList={[{value:1,label:'今日'},{value:7,label:'近 7 天'},{value:30,label:'近 30 天'}]} /></label>
      {currencies.length > 1 && <label>币种 <Select aria-label="币种" value={currency} onChange={setCurrency} optionList={currencies.map(value => ({ value,label:value }))} /></label>}
      <Button theme="borderless" onClick={() => onNavigate('usage', { days })}>查看用量统计</Button>
    </div>
    <div className="project-metrics">
      {tiles.map(([label, value, prior, format]) => <div key={label} className="project-panel">
        <span>{label}</span><strong>{format(value)}</strong><small>{change(value, prior, label === '成功率')}</small>
      </div>)}
    </div>
    <div className="project-overview-grid">
      {trends.map(([title, unit, color, values]) => <section key={title} className="project-panel" aria-label={title}>
        <h2>{title}</h2>
        {current.summary.requests > 0 && values.some(value => value !== null)
          ? <TimeSeriesChart height={205} compact overview={days > 1} labels={labels}
            series={[{ label:title, color, values, showPoints:unit === currency }]} valueFormatter={unit === currency ? feeNumber : undefined} unit={unit} label={title} />
          : <p className="project-empty">当前范围暂无数据</p>}
      </section>)}
    </div>
    <div className="project-controls">
      <label>排行指标 <Select aria-label="排行指标" value={metric} onChange={setMetric}
        optionList={[{value:'fees',label:amountLabel},{value:'requests',label:'请求数'}]} /></label>
    </div>
    <div className="project-overview-grid">
      {ranked.map(([title, dimension, names]) => {
        const rows = usageRanking(current, dimension, metric, currency).slice(0, 5);
        return <section key={dimension} className="project-panel" aria-label={title + '排行'}>
          <h2>{title} Top 5</h2>
          {rows.length ? <ol className="project-ranking">{rows.map(({ id, amount }) => {
            const label = names.find(row => row.id === id)?.name || (id === UNASSIGNED ? '未归属' : id);
            return <li key={id}>
              <Button theme="borderless" onClick={() => onNavigate('usage', { [dimension]:id, days })}>{label}</Button>
              <strong>{metric === 'fees' ? money(amount) : number(amount)}</strong>
            </li>;
          })}</ol> : <p className="project-empty">当前范围暂无排行</p>}
        </section>;
      })}
    </div>
    <ProjectOverviewLinks tenant={tenant} project={project} department={department} openTab={openTab} onNavigate={onNavigate} />
  </>;
}

function ProjectOverviewLinks({ tenant, project, department, openTab, onNavigate }) {
  const spend = tenant.projectBudgets[project.id];
  const budget = project.spendBudget?.amountMicros ? project.spendBudget : null;
  const routes = tenant.projectRouting?.routes.filter(row => row.projectId === project.id) || [];
  const keys = tenant.keys.filter(row => row.projectId === project.id);
  const experience = tenant.logKeys.find(row => row.id === experienceKeyId(project.id));
  const enabled = new Set(tenant.projectServices.filter(row => projectServiceEnabled(project,row)).map(row => row.modelKey));
  const recent = tenant.requests.filter(row => row.projectId === project.id).toSorted((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const links = [
    ['预算', project.canManage && budget ? `${projectMoney(spend?.spent / 1_000_000)} / ${projectMoney(budget.amountMicros / 1_000_000)}` : project.canManage ? '不限' : '—', () => openTab('settings')],
    ['模型权限', `${enabled.size} 个可用模型`, () => openTab('models')],
    ['项目分流', `${routes.length} 条`, () => onNavigate('route')],
    ['API Key', `${keys.length} 个可见 Key${experience ? ' · 在线体验已托管' : ''}`, () => openTab('keys')],
  ];
  const recentColumns = [
    { title:'时间',dataIndex:'createdAt',render:projectTime },
    { title:'请求 ID',render:(_,row) => <Button theme="borderless"
      onClick={() => onNavigate('logs',{requestId:row.requestId || row.id})}>{row.requestId || row.id}</Button> },
    { title:'模型',render:(_,row) => row.publicModelId || row.modelId || '—' },
    { title:'调用来源',render:(_,row) => row.keyId === experienceKeyId(project.id) ? '在线体验' : row.source || '—' },
    { title:'状态码',render:(_,row) => row.httpStatus ?? '—' },
  ];
  return <>
    <section className="project-panel" aria-label="项目配置">
      <h2>配置摘要</h2>
      <dl className="project-facts">{links.map(([label, value, open]) => <div key={label}><dt>{label}</dt>
        <dd>{open ? <Button theme="borderless" onClick={open}>{value}</Button> : value}</dd></div>)}</dl>
      {spend?.unpriced > 0 && <p className="project-muted">{spend.unpriced} 次成功调用暂未计入人民币预算</p>}
    </section>
    <section className="project-panel" aria-label="项目信息">
      <dl className="project-facts">
        <div><dt>项目 ID</dt><dd>{project.id}</dd></div><div><dt>状态</dt><dd>{project.status}</dd></div>
        {department && <div><dt>主责部门</dt><dd>{department}</dd></div>}
        <div><dt>创建时间</dt><dd>{projectTime(project.createdAt)}</dd></div>
        <div><dt>当前角色</dt><dd>{project.role}</dd></div>
      </dl>
    </section>
    <section className="project-panel" aria-label="最近调用">
      <div className="project-panel-heading"><h2>最近调用</h2><Button theme="borderless" onClick={() => onNavigate('logs')}>查看项目日志</Button></div>
      <Table columns={recentColumns} dataSource={recent.slice(0,8)} rowKey={row => row.requestId || row.id}
        size="small" pagination={false} scroll={{x:580}} empty="暂无调用记录" />
    </section>
  </>;
}

function Xa26Segment({ options, value, onChange, label }) {
  return <div className="xa26-project-segment" role="group" aria-label={label}>
    {options.map(([id, name]) => <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)}>{name}</button>)}
  </div>;
}

function Xa26ProjectTrend({ title, report, field, color, currency }) {
  const fee = field === 'fees';
  const values = report.buckets.map(({ totals }) => fee ? usageMoney(totals, currency) : totals.tokens);
  const option = {
    animation:false,
    grid:{ left:20, right:20, top:12, bottom:21 },
    tooltip:{ trigger:'axis', confine:true, valueFormatter:fee ? feeNumber : number },
    xAxis:{ type:'category', boundaryGap:false, data:report.buckets.map(row => bucketLabel(row.time).slice(0,5)),
      axisLabel:{ color:'#7d7e87', fontSize:12 }, axisTick:{ show:false }, axisLine:{ lineStyle:{ color:'#dae2ef' } } },
    yAxis:{ type:'value', min:0, max:values.some(value => value > 0) ? undefined : 1,
      axisLabel:{ show:false }, splitLine:{ lineStyle:{ color:'#dae2ef', type:'dashed' } } },
    series:[{ name:title, type:'line', color, smooth:.26, symbol:'circle', symbolSize:5,
      lineStyle:{ width:2 }, areaStyle:{ opacity:.08 },
      data:values }],
  };
  return <Chart option={option} height={100} label={title} />;
}

function Xa26CompositionTrend({ labels, series, currency }) {
  const option = {
    animation:false,
    grid:{ left:8, right:8, top:28, bottom:24 },
    legend:{ type:'scroll', top:0, left:0, right:0, itemWidth:10, itemHeight:10, textStyle:{ color:'#656a78', fontSize:12 } },
    tooltip:{ trigger:'axis', confine:true, valueFormatter:currency ? value => `${feeNumber(value)} ${currency}` : number },
    xAxis:{ type:'category', data:labels, axisLabel:{ color:'#7d7e87', fontSize:12 }, axisTick:{ show:false }, axisLine:{ lineStyle:{ color:'#dae2ef' } } },
    yAxis:{ type:'value', min:0, axisLabel:{ show:false }, splitLine:{ lineStyle:{ color:'#dae2ef', type:'dashed' } } },
    series:series.map(({ label, color, values }) => ({ name:label, type:'bar', stack:'total', barMaxWidth:18, data:values, itemStyle:{ color } })),
  };
  return <Chart option={option} height={170} label="模型趋势（堆叠柱状图）" />;
}

function Xa26BudgetSummary({ project, spend, edit }) {
  const budget = activeProjectSpendBudget(project);
  const tokenLimit = project.tokenBudget?.limit;
  const limit = tokenLimit ?? budget?.amountMicros;
  const used = tokenLimit ? spend?.tokens : spend?.spent;
  const reached = limit && used >= limit;
  const warning = budget?.warnAt && used >= limit * budget.warnAt / 100;
  const status = !limit ? '未开启' : reached ? '已达预算' : warning ? '接近预算' : '正常';
  const display = value => value == null ? '—' : tokenLimit ? `${concise(value)} Token` : projectMoney(value / 1_000_000);
  return <section className="xa26-project-budget-summary" aria-label="项目预算">
    <div className="xa26-project-budget-heading">
      <h3>项目预算</h3><Tag color={reached ? 'red' : warning ? 'orange' : limit ? 'green' : 'grey'}>{status}</Tag>
      {edit && <Button type="primary" theme="borderless" onClick={edit}>编辑预算</Button>}
    </div>
    <dl className="xa26-project-budget-values">
      <div><dt>{tokenLimit ? '本周期已用' : '本月已用'}</dt><dd>{display(used)}</dd></div>
      <div><dt>{tokenLimit ? (PROJECT_BUDGET_PERIODS[project.tokenBudget.period] === '每月' ? '月预算' : '预算额度') : '月预算'}</dt>
        <dd>{limit ? display(limit) : '不限额'}</dd></div>
    </dl>
  </section>;
}

function Xa26ProjectMetrics({ canSeeCost, amount, currency, resources, summary, days, onDays }) {
  const { current, previous, payg } = summary;
  const metrics = [
    [Activity, '请求数', current.requests, previous.requests, number, '当前项目请求'],
    [Database, '总 Token', current.tokens, previous.tokens, number, '输入 + 输出'],
    ...(canSeeCost ? [[Coins, '费用', usageMoney(current, currency), usageMoney(previous, currency), amount, '按已记录费用统计']]
      : [[Coins, '套内额度消耗', current.planTokens, undefined, number, '订阅实例抵扣'],
        [Database, '按量 Token', payg.tokens, undefined, number, '按量计费渠道']]),
    [CircleCheck, '成功率', usageSuccessRate(current), usageSuccessRate(previous), percent, '成功 / 已完成请求'],
  ];
  return <section className="xa26-project-card xa26-project-metrics" aria-label="指标总览">
    <div className="xa26-project-card-head"><h2>指标总览</h2>
      <div className="xa26-project-controls"><span className="xa26-project-caption">对比前 {days} 天 · 北京时间</span>
        <Xa26Segment options={periods} value={days} onChange={onDays} label="指标总览统计周期" /></div>
    </div>
    <div className="xa26-project-metric-grid">
      {metrics.map(([Icon, label, value, previousValue, format, note]) => <article key={label}>
        <span><Icon size={16} aria-hidden="true" />{label}</span>
        <strong>{format(value)}</strong>
        {previousValue !== undefined && <small>{change(value, previousValue, label === '成功率')}</small>}
        <small>{note}</small>
      </article>)}
    </div>
    <div className="xa26-project-metric-grid xa26-project-resources">
      {resources.map(([Icon, label, count, open]) => <article key={label}>
        <span><Icon size={16} aria-hidden="true" />{label}</span>
        <strong>{number(count)}</strong>
        <Button type="primary" theme="borderless" aria-label={`${label} 查看详情`} onClick={open}>查看详情</Button>
      </article>)}
    </div>
  </section>;
}

function Xa26ProjectRanking({ metric, records, models, now, projectId, currency, amount, nameFor, onNavigate }) {
  const [days, setDays] = useState(7);
  const [dimension, setDimension] = useState('modelId');
  const isCost = metric === 'fees';
  const title = isCost ? '费用排行' : '调用量排行';
  const end = shanghaiDate(now);
  const start = shanghaiDate(new Date(now.getTime() - (days - 1) * DAY));
  const report = useMemo(() => tenantUsageReport({ records, models, now,
    filters:{ category:USAGE_OVERVIEW, billing:null, projectId }, range:{ start,end } }), [records, models, now, projectId, start, end]);
  const rows = usageRanking(report, dimension, metric, currency).slice(0,5);
  return <section className="xa26-project-card" aria-label={title}>
    <div className="xa26-project-card-head"><h2>{title} <small>Top 5</small></h2>
      <div className="xa26-project-controls">
        <Xa26Segment options={[[ 'modelId', '按模型' ], [ 'keyId', '按密钥' ]]} value={dimension} onChange={setDimension} label={`${title}维度`} />
        <Xa26Segment options={periods} value={days} onChange={setDays} label={`${title}统计周期`} />
      </div>
    </div>
    {rows.length ? <div className="xa26-project-ranking-scroll"><table>
      <thead><tr><th scope="col">排名</th><th scope="col">{dimension === 'modelId' ? '模型' : 'API 密钥'}</th>
        <th scope="col">{isCost ? '费用' : '调用量'}</th><th scope="col">占比</th></tr></thead>
      <tbody>{rows.map(({ id, amount:value, share }, index) => <tr key={id}>
        <td>{index + 1}</td><td><Button theme="borderless" onClick={() => onNavigate('usage', { [dimension]:id, days })}>{nameFor(id, dimension)}</Button></td>
        <td>{isCost ? amount(value) : number(value)}</td><td><div className="xa26-project-ranking-share">
          <progress max="100" value={share ?? 0} aria-hidden="true" /><span>{percent(share)}</span></div></td>
      </tr>)}</tbody>
    </table></div> : <p className="xa26-project-ranking-empty">{isCost ? '暂无费用记录' : '暂无调用记录'}</p>}
  </section>;
}

function Xa26RecentCalls({ tenant, project, models, canSeeCost, onNavigate }) {
  const recent = usageDimensionRows(tenant.requests, { billing:null, projectId:project.id })
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)).slice(0, 5);
  const modelById = new Map(models.map(model => [model.id, model]));
  const columns = [
    { title:'调用时间', dataIndex:'createdAt', render:projectTime },
    { title:'模型', render:(_,row) => modelById.get(row.modelId)?.name || row.publicModelId || row.modelId || '—' },
    { title:'调用来源', render:(_,row) => row.keyId === experienceKeyId(project.id) ? '在线体验' : row.source || '—' },
    { title:'状态', render:(_,row) => {
      const status = row.httpStatus;
      if (!Number.isInteger(status)) return '—';
      return status >= 200 && status < 300 ? <Tag color="green">成功</Tag> : <Tag color="red">失败</Tag>;
    } },
    { title:'Token', render:(_,row) => {
      const meter = tenantUsageMeter(modelById.get(row.modelId) ?? { type:row.modelType }, row);
      const measured = usageValue(row, meter.fields);
      return meter.unit === 'Token' && measured.complete && row.usageConfirmed !== false ? number(measured.total) : '—';
    } },
    ...(canSeeCost ? [{ title:'费用', render:(_,row) => Number.isSafeInteger(row.charge?.micros) && /^[A-Z]{3}$/.test(row.charge.currency)
      ? (row.charge.micros / 1_000_000).toLocaleString('zh-CN', { style:'currency', currency:row.charge.currency, maximumFractionDigits:6 }) : '—' }] : []),
    { title:'操作', render:(_,row) => <Button theme="borderless" onClick={() => onNavigate('logs',{requestId:row.requestId || row.id})}>详情</Button> },
  ];
  return <section className="xa26-project-card xa26-project-recent" aria-label="最近调用">
    <div className="xa26-project-card-head"><h2>最近调用</h2><Button theme="borderless" onClick={() => onNavigate('logs')}>查看全部日志</Button></div>
    <Table columns={columns} dataSource={recent} rowKey={row => row.requestId || row.id}
      size="small" pagination={false} scroll={{x:720}} empty="暂无调用记录" />
  </section>;
}

function Xa26ProjectOverview({ tenant, project, onNavigate, balance, personalPlans, onOpenBudget,
  ownRecords = tenant.canManage === false && project.canManage === false }) {
  const [costDays, setCostDays] = useState(7);
  const [usageDays, setUsageDays] = useState(7);
  const [days, setDays] = useState(7);
  const [dimension, setDimension] = useState('modelId');
  const [metric, setMetric] = useState('tokens');
  const [selectedModels, setSelectedModels] = useState(null);
  const [metricDays, setMetricDays] = useState(7);
  const [selectedCurrency, setCurrency] = useState('CNY');
  const [fallbackTime] = useState(() => new Date());
  const source = tenant.report;
  const records = source?.records ?? empty;
  const models = source?.models ?? empty;
  const keys = source?.keys ?? empty;
  const now = source?.asOf || fallbackTime;
  const end = shanghaiDate(now);
  const month = Number(end.slice(5,7));
  const personal = tenant.identity?.spaceId === 'personal';
  const canSeeCost = tenant.canManage || personal;
  const showBudget = canSeeCost && !personal;
  const monthly = useMemo(() => tenantUsageReport({ records, models, now,
    filters:{ category:USAGE_OVERVIEW, billing:null, projectId:project.id }, range:{ start:end.slice(0,7) + '-01', end } }), [records, models, now, project.id, end]);
  const costs = useMemo(() => tenantUsageReport({ records, models, now,
    filters:{ category:USAGE_OVERVIEW, billing:null, projectId:project.id }, range:{ start:shanghaiDate(new Date(now.getTime() - (costDays - 1) * DAY)), end } }), [records, models, now, project.id, end, costDays]);
  const start = shanghaiDate(new Date(now.getTime() - (days - 1) * DAY));
  const usage = useMemo(() => tenantUsageReport({ records, models, now,
    filters:{ category:'文本模型', modelIds:null, billing:'按量付费', projectId:project.id },
    range:{ start:shanghaiDate(new Date(now.getTime() - (usageDays - 1) * DAY)), end } }), [records, models, now, project.id, end, usageDays]);
  const analysis = useMemo(() => tenantUsageReport({ records, models, now,
    filters:{ category:USAGE_OVERVIEW, billing:null, projectId:project.id }, range:{ start,end } }), [records, models, now, project.id, start, end]);
  const currencies = [...new Set([...monthly.summary.fees.keys(), ...costs.summary.fees.keys(), ...analysis.summary.fees.keys()])];
  const currency = currencies.includes(selectedCurrency) || !currencies.length ? selectedCurrency : currencies[0];
  const amount = value => value == null ? '—' : value.toLocaleString('zh-CN', { style:'currency', currency, maximumFractionDigits:6 });
  const field = canSeeCost ? metric : 'tokens';
  const labelsByModel = new Map(models.map(row => [row.id,row.name || row.modelId]));
  const labelsByKey = new Map(keys.map(row => [row.id,row.name]));
  const nameFor = (id, field) => (field === 'modelId' ? labelsByModel : labelsByKey).get(id) || (id === UNASSIGNED ? '未归属' : id);
  const modelNames = new Map(usageRanking(analysis, 'modelId', field, currency).map(({ id }) => [id, nameFor(id, 'modelId')]));
  for (const service of tenant.projectServices) {
    if (!service.callable || !projectServiceEnabled(project, service)) continue;
    const id = service.serviceModelId || service.modelKey;
    if (!modelNames.has(id)) modelNames.set(id, labelsByModel.get(id) || service.name || id);
  }
  const modelOptions = [...modelNames].map(([id, name], i) => ({ id, name, color:trendColors[i % trendColors.length] }));
  const chosen = new Map(selectXa26TrendModels(modelOptions, selectedModels).map(option => [option.id, option]));
  const ranking = usageRanking(analysis, dimension, field, currency)
    .filter(row => dimension !== 'modelId' || chosen.has(row.id));
  const valueFor = totals => !totals ? null : field === 'fees' ? usageMoney(totals, currency) : totals.tokens;
  const recordsByKey = dimension === 'keyId' && Map.groupBy(analysis.matched, row => row.keyId || UNASSIGNED);
  const series = ranking.map(({ id }) => {
    const buckets = dimension === 'modelId' ? analysis.buckets.map(row => row.models.get(id))
      : tenantUsageReport({ records:recordsByKey.get(id) || empty, models, now,
        filters:{ category:USAGE_OVERVIEW, billing:null, projectId:project.id, keyId:id }, range:{ start,end } }).buckets.map(row => row.totals);
    return { label:nameFor(id,dimension), color:chosen.get(id)?.color, values:buckets.map(valueFor) };
  });
  const composition = usageRanking(analysis, dimension, 'tokens', currency)
    .filter(row => dimension !== 'modelId' || chosen.has(row.id)).slice(0,5);
  const cacheTop = usageRanking(analysis, 'modelId', 'cacheHit', currency).slice(0,5);
  const saved = usageMoney(analysis.summary, currency, 'savings');
  const costTitle = tenant.internal ? '本月内部成本' : '本月费用';
  const feeTrend = tenant.internal ? '成本趋势' : '费用趋势';
  const summary = useMemo(() => {
    const make = (until, billing = null) => tenantUsageReport({ records, models, now:until,
      filters:{ category:USAGE_OVERVIEW, billing, projectId:project.id },
      range:{ start:shanghaiDate(new Date(until.getTime() - (metricDays - 1) * DAY)), end:shanghaiDate(until) } });
    return { current:make(now).summary, previous:make(new Date(now.getTime() - metricDays * DAY)).summary,
      payg:make(now, '按量付费').summary };
  }, [records, models, now, project.id, metricDays]);
  const resources = [
    [Database, '可用模型', new Set(tenant.projectServices.filter(row => projectServiceEnabled(project, row)).map(row => row.modelKey)).size, () => onNavigate('market')],
    [Route, '智能路由策略', (tenant.projectRouting?.routes ?? empty).filter(row => row.projectId === project.id).length, () => onNavigate('route')],
    [KeyRound, '业务 API Key', tenant.keys.filter(row => row.projectId === project.id).length, () => onNavigate('keys')],
  ];

  return <div className="xa26-project-overview" aria-label={project.name}>
    <div className="xa26-project-welcome"><h1>您好，欢迎使用 <span>工作台</span></h1>
      {personal && <div className="xa26-project-balance"><img alt="" width="32" height="32"
        src={`${import.meta.env.BASE_URL}assets/tenant-xa26/home/free-balance.png`} />账户余额 {balance == null ? '—' : balance.toFixed(2)+'元'}</div>}
    </div>
    <ProjectBudgetNotice project={project} spend={tenant.projectBudgets[project.id]} />
    <div className="xa26-project-overview-top">
      {canSeeCost && <article className="xa26-project-card xa26-project-cost" aria-label={costTitle}>
        <div className="xa26-project-cost-overview" data-budget={showBudget}>
          <div><div className="xa26-project-card-head"><h2>{costTitle}</h2>
            {currencies.length > 1 && <Select size="small" aria-label="币种" value={currency} onChange={setCurrency}
              optionList={currencies.map(value => ({ value,label:value }))} />}</div>
            <p className="xa26-project-value-label">{month}月{tenant.internal ? '累计成本' : '预计费用'}</p>
            <strong className="xa26-project-amount">{amount(usageMoney(monthly.summary, currency))}</strong>
          </div>
          {showBudget && (onOpenBudget ? <Xa26BudgetSummary project={project} spend={tenant.projectBudgets[project.id]} edit={onOpenBudget} />
            : <ProjectTokenBudget tenant={tenant} project={project} renderSummary={edit =>
              <Xa26BudgetSummary project={project} spend={tenant.projectBudgets[project.id]} edit={edit} />} />)}
        </div>
        <div className="xa26-project-trend-head"><span>{feeTrend}</span>
          <Xa26Segment options={periods} value={costDays} onChange={setCostDays} label={feeTrend + '统计周期'} /></div>
        <Xa26ProjectTrend title={feeTrend} report={costs} field="fees" color="#6654ea" currency={currency} />
      </article>}
      <article className="xa26-project-card" aria-label="按量计费用量">
        <div className="xa26-project-card-head"><h2>按量计费用量</h2>
          <Button theme="outline" onClick={() => onNavigate('usage', { days:usageDays })}>查看详情</Button></div>
        <p className="xa26-project-value-label">文本模型近 {usageDays} 天 Token 消耗量</p>
        <strong className="xa26-project-amount">{concise(usage.summary.tokens)}</strong>
        <div className="xa26-project-trend-head"><span>用量趋势</span>
          <Xa26Segment options={periods} value={usageDays} onChange={setUsageDays} label="用量趋势统计周期" /></div>
        <Xa26ProjectTrend title="用量趋势" report={usage} field="tokens" color="#1a6aff" />
      </article>
    </div>
    <article className="xa26-project-card" aria-labelledby="xa26-project-analysis">
      <div className="xa26-project-card-head"><h2 id="xa26-project-analysis">模型趋势与 Token 组成</h2>
        <div className="xa26-project-controls">
          <Xa26Segment options={[["modelId",'模型'],['keyId','API Key']]} value={dimension} onChange={setDimension} label="统计维度" />
          {canSeeCost && <Xa26Segment options={[["tokens",'Token'],['fees','费用']]} value={metric} onChange={setMetric} label="趋势指标" />}
          <Xa26Segment options={periods} value={days} onChange={setDays} label="分析统计周期" />
          {dimension === 'modelId' && <TenantXa26TrendPicker models={modelOptions} selectedIds={selectedModels} onChange={setSelectedModels} />}
        </div></div>
      <p className="xa26-project-caption">近 {days} 天 · {ownRecords && '仅统计本人数据 · '}缓存命中从输入中拆出，按记录字段统计</p>
      {series.length ? <Xa26CompositionTrend labels={analysis.buckets.map(row => bucketLabel(row.time).slice(0,5))}
        series={series} currency={field === 'fees' ? currency : undefined} />
        : <p className="xa26-project-analysis-empty">{dimension === 'modelId' && !chosen.size && modelOptions.length
          ? '请选择要查看的模型。' : `近 ${days} 天暂无${field === 'fees' ? '费用' : '用量'}数据`}</p>}
      {composition.length > 0 && <>
        <div className="xa26-composition-head"><span>Token 组成</span><span><i />输入 <i />缓存命中 <i />输出</span></div>
        <ul className="xa26-composition-list">{composition.map(({ id, group, amount:total }) => {
          const input = group.input == null ? null : group.input - (group.cacheHit ?? 0);
          const values = [input, group.cacheHit, group.output];
          const label = nameFor(id, dimension);
          return <li key={id}>
            <div className="xa26-composition-row"><Button theme="borderless" onClick={() => onNavigate('usage', { [dimension]:id, days })}>{label}</Button>
              <span>{concise(total)} Token{canSeeCost ? ` · ${amount(usageMoney(group, currency))}` : ''}</span></div>
            <div className="xa26-composition-bar" aria-hidden="true">{values.map((value,index) => <i key={index} style={{ width:total ? `${(value ?? 0) / total * 100}%` : 0 }} />)}</div>
            <div className="xa26-composition-meta">{['输入','缓存命中','输出'].map((name,index) => <span key={name}>{name} {concise(values[index])}</span>)}</div>
          </li>;
        })}</ul>
      </>}
    </article>
    <article className="xa26-project-card" aria-labelledby="xa26-project-cache">
      <div className="xa26-project-card-head"><h2 id="xa26-project-cache">Prompt 缓存分析</h2><span className="xa26-project-caption">近 {days} 天</span></div>
      {analysis.summary.cacheHit != null ? <div className="xa26-project-cache-grid">
        <div>
          <dl className="xa26-project-cache-metrics">
            <div><dt>缓存命中 Token</dt><dd>{number(analysis.summary.cacheHit)}</dd></div>
            <div><dt>缓存命中率</dt><dd>{percent(usageCacheRate(analysis.summary))}</dd></div>
            {canSeeCost && saved !== null && <div><dt>节省估算</dt><dd>{amount(saved)}</dd></div>}
          </dl>
          {canSeeCost && saved !== null && <p className="xa26-project-caption">按已记录的命中 Token 和单价估算</p>}
        </div>
        <div><h3>按模型命中 Top 5</h3>
          <ol className="xa26-project-cache-rank">{cacheTop.map(({ id, group, amount:value, share }, index) => <li key={id}>
            <span>{index + 1}</span><span>{nameFor(id,'modelId')}<progress max="100" value={share ?? 0} aria-label={nameFor(id,'modelId') + '命中占比'} /></span>
            <span>{number(value)}</span><span>{percent(usageCacheRate(group))}</span>
          </li>)}</ol></div>
      </div> : <p className="xa26-project-analysis-empty">暂无缓存统计</p>}
    </article>
    {personal && personalPlans}
    <Xa26ProjectMetrics canSeeCost={canSeeCost} amount={amount} currency={currency} resources={resources}
      summary={summary} days={metricDays} onDays={setMetricDays} />
    <div className="xa26-project-rankings">
      <Xa26ProjectRanking metric="requests" records={records} models={models} now={now} projectId={project.id}
        nameFor={nameFor} onNavigate={onNavigate} />
      {canSeeCost && <Xa26ProjectRanking metric="fees" records={records} models={models} now={now} projectId={project.id}
        currency={currency} amount={amount} nameFor={nameFor} onNavigate={onNavigate} />}
    </div>
    <Xa26RecentCalls tenant={tenant} project={project} models={models} canSeeCost={canSeeCost} onNavigate={onNavigate} />
  </div>;
}
