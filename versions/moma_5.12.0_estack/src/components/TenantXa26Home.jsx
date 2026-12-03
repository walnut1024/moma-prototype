import { lazy, Suspense, useId, useMemo, useState } from 'react';
import { Activity, ArrowRight, ChartNoAxesColumn, ChevronDown, ChevronRight, Coins, Database, Plus, Search } from 'lucide-react';
import { shanghaiDate } from '../call-log-data.mjs';
import { bucketLabel } from '../usage-data.mjs';
import { activeProjectSpendBudget } from '../project-token-budget.mjs';
import { projectServiceEnabled } from '../project-access.mjs';
import { tenantUsageReport, UNASSIGNED, USAGE_OVERVIEW, usageCacheRate, usageMoney, usageRanking } from '../tenant-usage-report.mjs';
import TenantXa26TrendPicker, { selectXa26TrendModels } from './TenantXa26TrendPicker';
import './tenant-xa26-home.css';

const TimeSeriesChart = lazy(() => import('./AnalyticsCharts').then(({ TimeSeriesChart }) => ({ default: TimeSeriesChart })));
const ASSETS = import.meta.env.BASE_URL + 'assets/tenant-xa26/home/';
const DAY = 86_400_000;
const PALETTE = ['#326fea', '#6485e8', '#1ba7a3', '#9463df', '#bd79a5'];
const PERIODS = [['month', '本月'], ['30', '近 30 天'], ['7', '近 7 天']];
const RANK_DIMENSIONS = [['modelId', '模型'], ['keyId', 'API Key'], ['projectId', '项目']];
const EMPTY = [];
const count = value => value == null ? '—' : value.toLocaleString('zh-CN');
const tokenCount = value => {
  if (value >= 1_000_000) return (value / 1_000_000).toFixed(1) + 'M';
  if (value >= 1_000) return (value / 1_000).toFixed(1) + 'K';
  return count(value);
};
const pct = value => value == null ? '—' : value.toFixed(1) + '%';
const money = (amount, currency) => amount.toLocaleString('zh-CN', { style:'currency', currency, maximumFractionDigits:6 });
const moneySummary = (group, field = 'fees') => group ? [...group[field].keys()].sort()
  .map(currency => money(usageMoney(group, currency, field), currency)).join(' / ') || '—' : '—';
const timeLabel = date => new Intl.DateTimeFormat('zh-CN', {
  timeZone:'Asia/Shanghai', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', second:'2-digit', hourCycle:'h23',
}).format(date);
const periodLabel = period => PERIODS.find(([id]) => id === period)[1];

function periodRange(now, period) {
  const end = shanghaiDate(now);
  const start = period === 'month' ? end.slice(0, 7) + '-01' : shanghaiDate(new Date(now.getTime() - (Number(period) - 1) * DAY));
  return { start, end };
}

function buildReport(report, records, period, billing) {
  return tenantUsageReport({ records, models:report.models, now:report.asOf,
    filters:{ category:USAGE_OVERVIEW, billing }, range:periodRange(report.asOf, period) });
}

function Toggle({ options, value, onChange, label }) {
  return <div className="txh-toggle" role="group" aria-label={label}>
    {options.map(([id, text]) => <button key={id} type="button" aria-pressed={id === value} onClick={() => onChange(id)}>{text}</button>)}
  </div>;
}

function ProjectScope({ projects, projectIds, onChange }) {
  const popup = useId();
  const selected = projectIds.length ? projectIds : null;
  const [draft, setDraft] = useState(selected);
  const [query, setQuery] = useState('');
  const normalized = query.trim().toLocaleLowerCase();
  const visible = projects.filter(project => project.name.toLocaleLowerCase().includes(normalized));
  const label = projectIds.length === 1 ? projects.find(project => project.id === projectIds[0])?.name
    : projectIds.length > 1 ? '已选 ' + projectIds.length + ' 个项目空间' : '全部项目空间';
  return <>
    <button type="button" className="txh-control txh-scope-trigger" popoverTarget={popup}
      onClick={() => { setDraft(selected); setQuery(''); }}>
      {label || '全部项目空间'} <ChevronDown size={13} aria-hidden="true" />
    </button>
    <div className="txh-scope-menu" id={popup} popover="auto">
      <label className="txh-search"><input type="search" value={query} onChange={event => setQuery(event.target.value)}
        placeholder="搜索项目空间名称" aria-label="筛选项目空间名称" /><Search size={15} aria-hidden="true" /></label>
      <div className="txh-scope-options">
        <label><input type="radio" checked={draft === null} name={popup + '-all'} onChange={() => setDraft(null)} />全部项目空间</label>
        {visible.map(project => <label key={project.id}><input type="checkbox" checked={draft?.includes(project.id) ?? false}
          onChange={event => setDraft(ids => event.target.checked ? [...(ids ?? EMPTY), project.id] : ids.filter(id => id !== project.id))} />{project.name}</label>)}
        {!visible.length && <p>暂无匹配的项目空间</p>}
      </div>
      <button type="button" className="txh-control txh-primary" popoverTarget={popup} popoverTargetAction="hide"
        disabled={draft?.length === 0} onClick={() => onChange(draft ?? [])}>完成</button>
    </div>
  </>;
}

function ProjectCard({ row, index, monthly, tenant, canSeeMoney, onOpen, onSettings, onOrder, onDelete }) {
  const modelCount = tenant.projectServices?.filter(service => projectServiceEnabled(row, service)).length;
  const budget = activeProjectSpendBudget(row);
  const spend = tenant.projectBudgets?.[row.id];
  const monthlyTokens = row.tokenBudget?.period === 'month' ? row.tokenBudget.limit : null;
  const limit = monthlyTokens ?? budget?.amountMicros;
  const used = monthlyTokens ? spend?.tokens : spend?.spent;
  const percent = limit && used != null ? used / limit * 100 : null;
  const defaultProject = row.isDefault === true || row.id === tenant.identity?.defaultProjectId;
  const status = row.status ?? '—';
  let tone = status === '正常' ? 'normal' : 'stopped';
  let statusLabel = status;
  if (row.canManage && tone === 'normal' && percent !== null) {
    if (percent >= 100) {
      tone = monthlyTokens || budget?.stop ? 'stopped' : 'reached';
      statusLabel = tone === 'stopped' ? '调用已停止' : '已达预算';
    } else if (budget && percent >= budget.warnAt) {
      tone = 'warning';
      statusLabel = '接近预算';
    }
  }
  return <article className="txh-project" data-theme={index % 3}>
    <div className="txh-project-entry">
      <div className="txh-project-cover">
        <img src={ASSETS + ['space-cobalt.webp', 'space-jade.webp', 'space-iris.webp'][index % 3]} width="86" height="86" alt="" />
        <div className="txh-project-title">
          <button type="button" disabled={status !== '正常'} className="txh-project-open" onClick={() => onOpen(row)} title={row.name}>
            <span>{row.name}</span><ChevronRight size={14} aria-hidden="true" />
          </button>
          {defaultProject && <span className="txh-tag">默认</span>}
          <span className="txh-project-status" data-tone={tone}>{statusLabel}</span>
        </div>
        <p title={row.description}>{row.description || '暂无项目描述'}</p>
      </div>
      <div className="txh-project-body">
        <dl className="txh-project-stats">
          <div><dt>本月 Token</dt><dd>{tokenCount(monthly?.tokens ?? (monthly?.requests === 0 ? 0 : null))}</dd></div>
          <div><dt>本月调用</dt><dd>{count(monthly?.requests)}</dd></div>
          <div><dt>{canSeeMoney ? '本月费用' : '可用模型'}</dt><dd>{canSeeMoney ? moneySummary(monthly) : modelCount == null ? '—' : count(modelCount) + ' 个'}</dd></div>
        </dl>
      </div>
    </div>
    <footer className="txh-project-footer">
      <button type="button" className="txh-link" onClick={() => onSettings(row)}>详情</button>
      {row.canManage && status === '正常' && onOrder && <button type="button" className="txh-link" onClick={() => onOrder(row)}>立即订购</button>}
      {tenant.canCreateProject && !defaultProject && onDelete && <button type="button" className="txh-link" onClick={() => onDelete(row)}>删除项目</button>}
    </footer>
  </article>;
}

function ProjectCards({ projects, projectIds, tenant, monthly, ready, canSeeMoney, onOpenProject, onProjectSettings,
  onCreateProject, onOrder, onDeleteProject, onPage }) {
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState(false);
  const grid = useId();
  const search = query.trim().toLocaleLowerCase();
  const matches = projects.filter(row => (!projectIds.length || projectIds.includes(row.id)) &&
    row.name.toLocaleLowerCase().includes(search));
  return <section className="txh-projects" aria-label="项目空间">
    <div className="txh-section-head">
      <div><h2>项目空间 <span className="txh-count">{matches.length}</span></h2>
        <p>{canSeeMoney ? '本月用量按项目汇总，费用仅租户管理员可见。' : '本月用量按项目汇总。'}</p></div>
      <div className="txh-tools">
        <label className="txh-search"><input type="search" value={query} onChange={event => { setQuery(event.target.value); setExpanded(false); }}
          placeholder="搜索项目空间名称" aria-label="搜索项目空间名称" /><Search size={15} aria-hidden="true" /></label>
        {tenant.canCreateProject && <button type="button" className="txh-control txh-primary"
          onClick={onCreateProject ?? (() => onPage('projects'))}><Plus size={15} aria-hidden="true" />新建项目</button>}
      </div>
    </div>
    {matches.length ? <div className="txh-project-grid" id={grid}>
      {(expanded ? matches : matches.slice(0, 3)).map(row =>
        <ProjectCard key={row.id} row={row} index={projects.indexOf(row)} monthly={monthly?.rankings.projectId.get(row.id) ?? (ready ? { tokens:0, requests:0, fees:new Map() } : null)}
          tenant={tenant} canSeeMoney={canSeeMoney} onOpen={onOpenProject} onSettings={onProjectSettings}
          onOrder={onOrder} onDelete={onDeleteProject} />)}
    </div> : <div className="txh-empty">
      <p>{search ? '暂无符合条件的项目。' : '暂无可访问的项目空间。'}</p>
      {!projects.length && <button type="button" className="txh-link" onClick={() => onPage('model-market')}>
        浏览模型广场 <ArrowRight size={13} aria-hidden="true" />
      </button>}
    </div>}
    {matches.length > 3 && <button type="button" className="txh-link txh-expand" aria-expanded={expanded} aria-controls={grid}
      onClick={() => setExpanded(!expanded)}>{expanded ? '收起' : '查看全部 ' + matches.length + ' 个项目空间'} <ChevronDown size={13} aria-hidden="true" /></button>}
  </section>;
}

function RankList({ rows, nameOf, format = count, secondary, empty = '当前周期暂无调用记录。' }) {
  return rows.length ? <ol className="txh-ranks">{rows.slice(0, 5).map((row, index) =>
    <li key={row.id} style={{ '--rank-ink': PALETTE[index] }}>
      <span className="txh-rank-index">{index + 1}</span>
      <div className="txh-rank-main"><div><span title={nameOf(row.id)}>{nameOf(row.id)}</span><strong>{format(row.amount)}</strong></div>
        <div className="txh-track" aria-hidden="true"><i style={{ width:pct(row.share ?? 0) }} /></div></div>
      <span className="txh-rank-share">{secondary ? secondary(row) : pct(row.share)}</span>
    </li>)}</ol> : <p className="txh-empty">{empty}</p>;
}

function AnalysisChart({ report, datasets, label, unit = 'Token', height = 240, empty = '当前周期暂无可绘制数据。' }) {
  if (!datasets.some(row => row.values.some(value => value != null))) return <p className="txh-empty" style={{ minHeight:height }}>{empty}</p>;
  const labels = report.buckets.map(bucket => report.days === 1 ? bucketLabel(bucket.time) : bucketLabel(bucket.time).slice(0, 5));
  return <Suspense fallback={<div style={{ height }} role="status" aria-label="加载图表" />}>
    <TimeSeriesChart type="area" stacked legendAtTop showData={false} overview compact unit={unit} height={height}
      labels={labels} label={label} series={datasets} />
  </Suspense>;
}

function PlanPanel({ plans, projects }) {
  const [expanded, setExpanded] = useState(false);
  const groupListId = useId();
  const groups = new Map();
  for (const plan of plans) {
    const id = plan.projectId ?? '';
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(plan);
  }
  return <section className="txh-panel" aria-label="Token Plan 额度">
    <div className="txh-section-head"><h2>Token Plan 额度 <span className="txh-count">{plans.length}</span></h2><span>仅统计额度，不含金额</span></div>
    {groups.size ? <div className="txh-plans" id={groupListId}>
      {[...groups].slice(0, expanded ? groups.size : 3).map(([id, orders]) => <article className="txh-plan-group" key={id}>
        <div className="txh-plan-group-title"><strong>{projects.find(row => row.id === id)?.name || '租户范围'}</strong><span>{orders.length} 个套餐</span></div>
        {orders.map(order => {
          const remaining = Number.isFinite(order.used) && order.entitlement > 0
            ? Math.max(0, order.entitlement - order.used) : null;
          const percent = remaining === null ? null : remaining / order.entitlement * 100;
          return <div className="txh-plan" key={order.id}>
            <Coins size={19} aria-hidden="true" />
            <div>
              <div className="txh-plan-line">
                <strong>{order.product?.name || 'Token Plan'}</strong>
                <small>{order.expiresAt ? shanghaiDate(new Date(order.expiresAt)) + ' 到期' : order.status}</small>
              </div>
              {percent !== null && <>
                <div className="txh-track" aria-hidden="true"><i style={{ width:pct(percent) }} /></div>
                <div className="txh-plan-line"><small>剩余 {count(remaining)} / 总额 {count(order.entitlement)}</small><small>{pct(percent)}</small></div>
              </>}
            </div>
          </div>;
        })}
      </article>)}
    </div> : <p className="txh-empty">暂无可用的 Token Plan</p>}
    {groups.size > 3 && <button type="button" className="txh-link txh-expand" aria-expanded={expanded} aria-controls={groupListId}
      onClick={() => setExpanded(value => !value)}>{expanded ? '收起' : `展开其余 ${groups.size - 3} 个项目`} <ChevronDown size={13} aria-hidden="true" /></button>}
  </section>;
}

function Composition({ rows, nameOf, canSeeMoney }) {
  return <>
    <div className="txh-composition-title"><strong>Token 组成</strong><span><i />输入 <i />缓存命中 <i />输出</span></div>
    <ul className="txh-composition">{rows.map(({ id, group }) => {
      const input = group.uncached + group.unknownInput;
      const cached = group.cacheHit;
      const output = group.output;
      const amounts = [input, cached, output];
      const total = input + (cached ?? 0) + (output ?? 0);
      return <li key={id}>
        <div className="txh-composition-title"><strong>{nameOf(id)}</strong><span>{tokenCount(group.tokens)} Token{canSeeMoney && ' · ' + moneySummary(group)}</span></div>
        <div className="txh-track" aria-hidden="true">{amounts.map((value, index) =>
          <i key={index} style={{ width:pct(total ? ((value ?? 0) / total) * 100 : 0) }} />)}</div>
        <div className="txh-composition-fields"><span>输入 {tokenCount(input)}</span><span>缓存命中 {tokenCount(cached)}</span><span>输出 {tokenCount(output)}</span></div>
      </li>;
    })}</ul>
  </>;
}

export default function TenantXa26Home({ tenant, internal, projects = EMPTY, projectIds = EMPTY, onProjectFilterChange,
  onOpenProject, onProjectSettings, onCreateProject, onOrder, onDeleteProject, onPage, balance,
  canSeePlans = tenant.canManage }) {
  const [period, setPeriod] = useState('month');
  const [dimension, setDimension] = useState('modelId');
  const [rankMetric, setRankMetric] = useState('requests');
  const [analysisMode, setAnalysisMode] = useState('tokens');
  const [selectedModels, setSelectedModels] = useState(null);
  const { report } = tenant;
  const canSeeMoney = !internal && tenant.canManage;
  const availableProjects = useMemo(() => projects.filter(row => row.status !== '已删除'), [projects]);
  const analytics = useMemo(() => {
    if (!report) return null;
    const scope = new Set(projectIds);
    const scoped = scope.size ? report.records.filter(row => scope.has(row.projectId)) : report.records;
    const monthly = buildReport(report, report.records, 'month', null);
    const scopedMonth = scoped === report.records ? monthly : buildReport(report, scoped, 'month', null);
    const selected = period === 'month' ? scopedMonth : buildReport(report, scoped, period, null);
    return { selected, monthly, scopedMonth };
  }, [report, period, projectIds]);
  const usage = analytics?.selected;
  const total = usage?.summary;
  const range = periodLabel(period);
  const filters = availableProjects.filter(row => projectIds.includes(row.id));
  const scopeLabel = filters.length > 1 ? '已选 ' + filters.length + ' 个项目空间' : filters[0]?.name || '全部项目空间';
  const plans = internal || !canSeePlans ? EMPTY : (tenant.plans ?? EMPTY)
    .filter(item => !item.product?.name?.includes('Coding') && (!projectIds.length || projectIds.includes(item.projectId)));
  const names = {
    modelId:new Map(report?.models.map(model => [model.id, model.name || model.modelId])),
    keyId:new Map(report?.keys?.map(key => [key.id, key.name])),
    projectId:new Map(availableProjects.map(project => [project.id, project.name])),
  };
  for (const row of usage?.matched ?? EMPTY) if (row.modelId && row.publicModelId && !names.modelId.has(row.modelId)) names.modelId.set(row.modelId, row.publicModelId);
  const name = (id, dim = 'modelId') => names[dim].get(id) || (id === UNASSIGNED ? '未归属' : id);
  const cacheRows = usage ? usageRanking(usage, 'modelId', 'cacheHit') : EMPTY;
  const currencies = total ? [...total.fees.keys()] : EMPTY;
  const currency = currencies.length === 1 ? currencies[0] : undefined;
  const showCostRank = canSeeMoney && rankMetric === 'fees';
  const ranked = usage && (!showCostRank || currency)
    ? usageRanking(usage, dimension, showCostRank ? 'fees' : 'requests', currency) : EMPTY;
  const trendField = canSeeMoney ? analysisMode : 'tokens';
  const modelRanking = usage && (trendField !== 'fees' || currency)
    ? usageRanking(usage, 'modelId', trendField, currency) : EMPTY;
  const modelOptions = modelRanking.map(({ id }, index) => ({ id, name:name(id), color:PALETTE[index % PALETTE.length] }));
  const chosen = selectXa26TrendModels(modelOptions, selectedModels);
  const chosenIds = new Set(chosen.map(row => row.id));
  const modelTokens = usage ? usageRanking(usage, 'modelId', 'tokens').filter(row => chosenIds.has(row.id)) : EMPTY;
  const modelTrend = chosen.map(row => ({ label:row.name, color:row.color,
    values:usage.buckets.map(bucket => {
      const group = bucket.models.get(row.id);
      if (!group?.requests) return 0;
      return trendField === 'fees' ? usageMoney(group, currency) : group.tokens;
    }),
  }));
  return <div className="tenant-xa26-home">
    <section className="txh-hero" style={{ '--txh-hero-art':"url('" + ASSETS + "global-hero.webp')" }}>
      <div className="txh-hero-head">
        <h1>欢迎使用 <span>概览</span></h1>
        <p>{scopeLabel}{report && ' · 更新于 ' + timeLabel(report.asOf)}</p>
        <div className="txh-tools">
          {availableProjects.length > 0 && <ProjectScope projects={availableProjects} projectIds={projectIds} onChange={onProjectFilterChange} />}
          <button className="txh-control" type="button" onClick={tenant.reload}>刷新</button>
        </div>
      </div>
      {canSeeMoney && <dl className="txh-funds">
        <div><dt>账户余额</dt><dd>{balance == null ? '—' : balance.toFixed(2)+' 元'}</dd><small>{balance == null ? '暂无账户余额数据' : '租户账户可用余额'}</small></div>
        <div><dt>本月费用</dt><dd>{moneySummary(analytics?.scopedMonth.summary)}</dd><small>按北京时间自然月累计</small></div>
      </dl>}
    </section>
    {tenant.error && <p className="txh-empty" role="alert">{tenant.error}</p>}
    {!report && !tenant.error && <p className="txh-empty" role="status">正在加载首页…</p>}
    <ProjectCards projects={availableProjects} projectIds={projectIds} tenant={tenant} monthly={analytics?.monthly} ready={Boolean(report)}
      canSeeMoney={canSeeMoney} onOpenProject={onOpenProject} onProjectSettings={onProjectSettings}
      onCreateProject={onCreateProject} onOrder={onOrder} onDeleteProject={onDeleteProject} onPage={onPage} />
    {!internal && <PlanPanel plans={plans} projects={availableProjects} />}
    <div className="txh-period-bar">
      <span>以下排行、模型趋势与缓存数据按所选周期统计</span>
      <Toggle options={PERIODS} value={period} onChange={setPeriod} label="统计周期" />
    </div>
    <section className="txh-panel" aria-label={canSeeMoney ? '调用量与费用排行' : '调用量排行'}>
      <div className="txh-section-head"><h2><ChartNoAxesColumn size={17} aria-hidden="true" />{canSeeMoney ? '调用量与费用排行' : '调用量排行'} <span className="txh-count">Top 5</span></h2>
        <div className="txh-tools">
          {canSeeMoney && <Toggle options={[[ 'requests', '调用量' ], [ 'fees', '费用' ]]} value={rankMetric} onChange={setRankMetric} label="排行指标" />}
          <Toggle options={RANK_DIMENSIONS} value={dimension} onChange={setDimension} label="排行维度" />
        </div>
      </div>
      <RankList rows={ranked} nameOf={id => name(id, dimension)} format={showCostRank ? value => money(value, currency) : count}
        empty={showCostRank ? currencies.length > 1 ? '多币种费用详情见账单' : '当前周期暂无产生费用的调用。' : undefined} />
    </section>
    <div className="txh-analytics">
      <section className="txh-panel" aria-label="模型趋势与 Token 组成">
        <div className="txh-section-head"><h2><Activity size={17} aria-hidden="true" />模型趋势与 Token 组成</h2>
          <div className="txh-tools">
            {canSeeMoney && <Toggle options={[[ 'tokens', 'Token' ], [ 'fees', '费用' ]]} value={analysisMode} onChange={setAnalysisMode} label="趋势指标" />}
            <TenantXa26TrendPicker models={modelOptions} selectedIds={selectedModels} onChange={setSelectedModels} />
          </div>
        </div>
        <p className="txh-analysis-note">{range} · 按模型统计 · 缓存命中从输入中拆出，按记录字段统计</p>
        <AnalysisChart report={usage} label="模型趋势" unit={trendField === 'fees' ? currency || '' : 'Token'} height={220}
          datasets={modelTrend} empty={trendField === 'fees' && currencies.length > 1 ? '多币种费用详情见账单' : modelOptions.length ? '请选择要查看的模型。' : undefined} />
        {modelTokens.length > 0 && <Composition rows={modelTokens} nameOf={name} canSeeMoney={canSeeMoney} />}
      </section>
      <section className="txh-panel" aria-label="Prompt 缓存分析">
        <div className="txh-section-head"><h2><Database size={17} aria-hidden="true" />Prompt 缓存分析</h2><span>{range}</span></div>
        {total?.cacheHit != null ? <>
          <div className="txh-cache-metrics"><div>缓存命中 Token<strong>{count(total.cacheHit)}</strong></div>
            <div>缓存命中率<strong>{pct(usageCacheRate(total))}</strong></div>
            {canSeeMoney && total.savings.size > 0 && <div>节省估算<strong>{moneySummary(total, 'savings')}</strong></div>}</div>
          <h3 className="txh-cache-title">按模型命中 Top 5</h3>
          <RankList rows={cacheRows} nameOf={id => name(id, 'modelId')} secondary={row => pct(usageCacheRate(row.group))} />
        </> : <p className="txh-empty">暂无缓存统计</p>}
      </section>
    </div>
  </div>;
}
