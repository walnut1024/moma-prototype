import { lazy, Suspense, useId, useMemo, useState } from 'react';
import { Activity, ArrowRight, ChartNoAxesColumn, ChevronDown, ChevronRight, CircleCheck, Coins, Database, Plus, Search, Zap } from 'lucide-react';
import { shanghaiDate } from '../call-log-data.mjs';
import { activeProjectSpendBudget } from '../project-token-budget.mjs';
import { projectServiceEnabled } from '../project-access.mjs';
import { tenantUsageReport, UNASSIGNED, USAGE_OVERVIEW, usageCacheRate, usageMoney, usageRanking, usageSuccessRate } from '../tenant-usage-report.mjs';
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

function ProjectCard({ row, index, monthly, tenant, canSeeMoney, onOpen, onSettings, onAssign, onDelete }) {
  const members = tenant.projectMembers?.[row.id]?.filter(member => member.role);
  const owner = members?.find(member => member.id === row.ownerId || member.self && row.ownerId === tenant.backendUserId)
    ?? tenant.organization?.members?.find(member => row.ownerId && member.userId === row.ownerId);
  const modelCount = tenant.projectServices?.filter(service => projectServiceEnabled(row, service)).length;
  const budget = activeProjectSpendBudget(row);
  const spend = tenant.projectBudgets?.[row.id];
  const monthlyTokens = row.tokenBudget?.period === 'month' ? row.tokenBudget.limit : null;
  const limit = monthlyTokens ?? budget?.amountMicros;
  const used = monthlyTokens ? spend?.tokens : spend?.spent;
  const percent = limit && used != null ? used / limit * 100 : null;
  let limitLabel = row.canManage ? '未设置' : '—';
  if (limit) limitLabel = monthlyTokens ? count(limit) + ' Token' : money(limit / 1_000_000, 'CNY');
  const budgetNote = !row.canManage ? '项目管理员可见' : !limit ? '未配置月预算'
    : percent == null ? '暂无用量数据' : '已使用 ' + pct(percent);
  const defaultProject = row.isDefault === true;
  const status = row.status ?? '—';
  return <article className="txh-project" data-theme={index % 3}>
    <div className="txh-project-entry">
      <div className="txh-project-cover">
        <img src={ASSETS + ['space-cobalt.webp', 'space-jade.webp', 'space-iris.webp'][index % 3]} width="86" height="86" alt="" />
        <div className="txh-project-title">
          <button type="button" disabled={status !== '正常'} className="txh-project-open" onClick={() => onOpen(row)} title={row.name}>
            <span>{row.name}</span><ChevronRight size={14} aria-hidden="true" />
          </button>
          {defaultProject && <span className="txh-tag">默认</span>}
          <span className="txh-project-status" data-active={status === '正常'}>{status}</span>
        </div>
        <p title={row.description}>{row.description || '暂无项目描述'}</p>
      </div>
      <div className="txh-project-body">
        <dl className="txh-project-stats">
          <div><dt>本月 Token</dt><dd>{tokenCount(monthly?.tokens ?? (monthly?.requests === 0 ? 0 : null))}</dd></div>
          <div><dt>本月调用</dt><dd>{count(monthly?.requests)}</dd></div>
          <div><dt>{canSeeMoney ? '本月费用' : '可用模型'}</dt><dd>{canSeeMoney ? moneySummary(monthly) : modelCount == null ? '—' : count(modelCount) + ' 个'}</dd></div>
        </dl>
        <div className="txh-budget">
          <div><span>{budget ? '项目预算' : '月预算'}</span><strong>{limitLabel}</strong></div>
          <div className="txh-track" aria-hidden="true"><i style={{ width:pct(Math.min(100, percent ?? 0)) }} /></div>
          <small>{budgetNote}</small>
        </div>
        <div className="txh-project-facts">
          <span>负责人 {owner?.name || '—'} · {members ? count(members.length) : '—'} 名成员</span>
          <span>创建于 {row.createdAt ? timeLabel(new Date(row.createdAt)) : '—'}</span>
        </div>
      </div>
    </div>
    <footer className="txh-project-footer">
      <button type="button" className="txh-link" onClick={() => onSettings(row)}>详情</button>
      {row.canManage && onAssign && <button type="button" className="txh-link" onClick={() => onAssign(row)}>分配资源</button>}
      {tenant.canCreateProject && !defaultProject && onDelete && <button type="button" className="txh-link txh-delete" onClick={() => onDelete(row)}>删除项目</button>}
    </footer>
  </article>;
}

function ProjectCards({ projects, projectIds, tenant, monthly, ready, canSeeMoney, onOpenProject, onProjectSettings,
  onCreateProject, onAssignProject, onDeleteProject, onPage }) {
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
          onAssign={onAssignProject} onDelete={onDeleteProject} />)}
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
  const labels = report.buckets.map(bucket => shanghaiDate(new Date(bucket.time)).slice(5));
  return <Suspense fallback={<div style={{ height }} role="status" aria-label="加载图表" />}>
    <TimeSeriesChart type="area" showData={false} overview compact unit={unit} height={height}
      labels={labels} label={label} series={datasets} />
  </Suspense>;
}

function PlanPanel({ plans, projects }) {
  const groups = new Map();
  for (const plan of plans) {
    const id = plan.projectId ?? '';
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(plan);
  }
  return <section className="txh-panel" aria-label="Token Plan 额度">
    <div className="txh-section-head"><h2>Token Plan 额度 <span className="txh-count">{plans.length}</span></h2><span>仅统计额度，不含金额</span></div>
    {groups.size ? <div className="txh-plans">
      {[...groups].map(([id, orders]) => <article className="txh-plan-group" key={id}>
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
  onOpenProject, onProjectSettings, onCreateProject, onAssignProject, onDeleteProject, onPage }) {
  const [period, setPeriod] = useState('month');
  const [dimension, setDimension] = useState('modelId');
  const [analysisMode, setAnalysisMode] = useState('tokens');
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
    return { selected, monthly, scopedMonth,
      payg:internal ? selected : buildReport(report, scoped, period, '按量付费'),
      plans:internal ? null : buildReport(report, scoped, period, 'Token Plan') };
  }, [report, period, projectIds, internal]);
  const usage = analytics?.selected;
  const total = usage?.summary;
  const payg = analytics?.payg.summary;
  const planUsage = analytics?.plans?.summary;
  const range = periodLabel(period);
  const filters = availableProjects.filter(row => projectIds.includes(row.id));
  const scopeLabel = filters.length > 1 ? '已选 ' + filters.length + ' 个项目空间' : filters[0]?.name || '全部项目空间';
  const plans = internal || !canSeeMoney ? EMPTY : (tenant.plans ?? EMPTY)
    .filter(item => !item.product?.name?.includes('Coding') && (!projectIds.length || projectIds.includes(item.projectId)));
  const names = {
    modelId:new Map(report?.models.map(model => [model.id, model.name || model.modelId])),
    keyId:new Map(report?.keys?.map(key => [key.id, key.name])),
    projectId:new Map(availableProjects.map(project => [project.id, project.name])),
  };
  for (const row of usage?.matched ?? EMPTY) if (row.modelId && row.publicModelId && !names.modelId.has(row.modelId)) names.modelId.set(row.modelId, row.publicModelId);
  const dims = RANK_DIMENSIONS;
  const modeDimension = dims.some(([id]) => id === dimension) ? dimension : 'modelId';
  const name = (id, dim = modeDimension) => names[dim].get(id) || (id === UNASSIGNED ? '未归属' : id);
  const ranked = usage ? usageRanking(usage, modeDimension, 'requests') : EMPTY;
  const modelTokens = usage ? usageRanking(usage, modeDimension, 'tokens').slice(0, 5) : EMPTY;
  const cacheRows = usage ? usageRanking(usage, 'modelId', 'cacheHit') : EMPTY;
  const currencies = total ? [...total.fees.keys()] : EMPTY;
  const currency = currencies.length === 1 ? currencies[0] : undefined;
  const costs = canSeeMoney && usage && currency ? usageRanking(usage, modeDimension, 'fees', currency) : EMPTY;
  const chartData = analysisMode === 'fees' ? costs.slice(0, 5) : modelTokens;
  const trendSources = modeDimension === 'modelId' ? usage?.buckets : chartData.length && usage
    ? chartData.map(row => {
      const subset = usage.matched.filter(item => (item[modeDimension] || UNASSIGNED) === row.id);
      return buildReport(report, subset, period, null).buckets;
    }) : EMPTY;
  const modelTrend = chartData.map((row, index) => ({
    label:name(row.id), color:PALETTE[index],
    values:(modeDimension === 'modelId' ? trendSources : trendSources[index]).map(bucket => {
      const group = modeDimension === 'modelId' ? bucket.models.get(row.id) : bucket.totals;
      if (!group?.requests) return 0;
      return analysisMode === 'fees' ? usageMoney(group, currency) : group.tokens;
    }),
  }));
  return <div className="tenant-xa26-home">
    <section className="txh-hero" style={{ '--txh-hero-art':"url('" + ASSETS + "global-hero.webp')" }}>
      <div className="txh-hero-head">
        <h1>欢迎使用 <span>概览</span></h1>
        <p>{scopeLabel} · {range}{report && ' · 更新于 ' + timeLabel(report.asOf)}</p>
        <div className="txh-tools">
          {availableProjects.length > 0 && <ProjectScope projects={availableProjects} projectIds={projectIds} onChange={onProjectFilterChange} />}
          <Toggle options={PERIODS} value={period} onChange={setPeriod} label="统计周期" />
          <button className="txh-control" type="button" onClick={tenant.reload}>刷新</button>
        </div>
      </div>
      {canSeeMoney && <dl className="txh-funds">
        <div><dt>账户余额</dt><dd>—</dd><small>暂无账户余额数据</small></div>
        <div><dt>本月费用</dt><dd>{moneySummary(analytics?.scopedMonth.summary)}</dd><small>按北京时间自然月累计</small></div>
        <div><dt>按量费用</dt><dd>{moneySummary(payg)}</dd><small>{range}</small></div>
      </dl>}
    </section>
    {tenant.error && <p className="txh-empty" role="alert">{tenant.error}</p>}
    {!report && !tenant.error && <p className="txh-empty" role="status">正在加载首页…</p>}
    <ProjectCards projects={availableProjects} projectIds={projectIds} tenant={tenant} monthly={analytics?.monthly} ready={Boolean(report)}
      canSeeMoney={canSeeMoney} onOpenProject={onOpenProject} onProjectSettings={onProjectSettings}
      onCreateProject={onCreateProject} onAssignProject={onAssignProject} onDeleteProject={onDeleteProject} onPage={onPage} />
    <section className="txh-usage" aria-label="用量指标">
      <h2>用量指标</h2>
      <div className="txh-kpis">
        {!internal && <div><span><Coins size={15} aria-hidden="true" />套内额度消耗</span>
          <strong>{tokenCount(planUsage?.planTokens ?? (planUsage?.requests === 0 ? 0 : null))}</strong><small>订阅实例抵扣 {count(planUsage?.requests)} 次调用</small></div>}
        <div><span><Zap size={15} aria-hidden="true" />{internal ? 'Token 用量' : '按量 Token 用量'}</span>
          <strong>{tokenCount(payg?.tokens ?? (payg?.requests === 0 ? 0 : null))}</strong><small>{range} · 输入 + 输出</small></div>
        <div><span><Activity size={15} aria-hidden="true" />请求数</span><strong>{count(total?.requests)}</strong><small>当前统计范围内的请求</small></div>
        <div><span><CircleCheck size={15} aria-hidden="true" />成功率</span><strong>{pct(total && usageSuccessRate(total))}</strong><small>成功 / 已完成请求</small></div>
        <div><span><Database size={15} aria-hidden="true" />缓存命中率</span><strong>{pct(total && usageCacheRate(total))}</strong><small>{total?.cacheHit == null ? '按已记录的输入 Token 加权' : '命中 ' + count(total.cacheHit) + ' 个输入 Token'}</small></div>
      </div>
    </section>
    {!internal && <PlanPanel plans={plans} projects={availableProjects} />}
    <div className="txh-analytics">
      <section className="txh-panel" aria-label="Token 用量趋势">
        <div className="txh-section-head"><h2><Activity size={17} aria-hidden="true" />Token 用量趋势</h2><span>{range}</span></div>
        <AnalysisChart report={usage} label="Token 用量趋势" datasets={usage ? [
          { label:internal ? 'Token 用量' : '按量 Token', color:PALETTE[0], values:analytics.payg.buckets.map(row => row.totals.tokens ?? (payg.tokens !== null && !row.totals.requests ? 0 : null)) },
          ...(planUsage?.planTokens == null ? [] : [{ label:'套内额度消耗', color:PALETTE[2], values:analytics.plans.buckets.map(row => row.totals.planTokens ?? (row.totals.requests ? null : 0)) }]),
        ] : EMPTY} />
      </section>
      <section className="txh-panel" aria-label="调用量排行">
        <div className="txh-section-head"><h2><ChartNoAxesColumn size={17} aria-hidden="true" />调用量排行 <span className="txh-count">Top 5</span></h2>
          <Toggle options={dims} value={modeDimension} onChange={setDimension} label="排行维度" /></div>
        <RankList rows={ranked} nameOf={name} />
      </section>
    </div>
    <div className="txh-analytics">
      <section className="txh-panel" aria-label="模型趋势与 Token 组成">
        <div className="txh-section-head"><h2><Activity size={17} aria-hidden="true" />模型趋势与 Token 组成</h2>
          <div className="txh-tools"><Toggle options={dims} value={modeDimension} onChange={setDimension} label="组成维度" />
            {canSeeMoney && <Toggle options={[[ 'tokens', 'Token' ], [ 'fees', '费用' ]]} value={analysisMode} onChange={setAnalysisMode} label="趋势指标" />}</div>
        </div>
        <p className="txh-analysis-note">{range} · {dims.find(([id]) => id === modeDimension)[1]}维度 · 按记录字段统计</p>
        <AnalysisChart report={usage} label="模型趋势" unit={analysisMode === 'fees' ? currency || '' : 'Token'} height={220}
          datasets={modelTrend} empty={analysisMode === 'fees' && currencies.length > 1 ? '多币种费用详情见账单' : undefined} />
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
    {canSeeMoney && <section className="txh-panel" aria-label="费用排行">
      <div className="txh-section-head"><h2><ChartNoAxesColumn size={17} aria-hidden="true" />费用排行 <span className="txh-count">Top 5</span></h2>
        <span>{range} · 仅租户管理员可见</span></div>
      <RankList rows={costs} nameOf={name} format={amount => money(amount, currency)}
        empty={currencies.length > 1 ? '多币种费用详情见账单' : '当前周期暂无费用记录。'} />
    </section>}
  </div>;
}
