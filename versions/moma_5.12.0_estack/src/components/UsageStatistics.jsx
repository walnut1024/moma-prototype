import { displayLabel } from '../display-label.mjs';
import {useTenantData} from '../useTenantData';
import {tenantUsageData,tenantUsageTypes} from '../usage-data.mjs';
import FrontPageHeader from "./FrontPageHeader";
import { Activity, AudioLines, ChartNoAxesCombined, CircleCheck, CircleX, Coins, Database, Download, FileText, Image, Layers3, Upload } from "lucide-react";
import { useContext, useEffect, useId, useMemo, useState } from 'react';
import { ArrowUp, ChevronDown, ChevronLeft, ChevronRight, Info, RefreshCw } from 'lucide-react';
import { Banner, Button, Checkbox, DatePicker, Popover, RadioGroup, Select, Tabs, Tooltip } from '@douyinfe/semi-ui';
import SavedFilterViews from './SavedFilterViews';
import { FilterField, FilterPresets, FilterReset, FilterToolbar, FilterViewRow, TIME_PRESETS } from './FilterControls';
import { SemiDateRange as DateRange, SemiMultiPick as MultiPick } from '../admin-v2/SemiAnalyticsFilters';
import { TimeSeriesChart } from './AnalyticsCharts';
import { bucketLabel, dateRange, fields, usageCSV, usageNumber, observationView, selectedMeteringView, selectedUsageTypes, usagePeriod, usageModelGroups } from '../usage-data.mjs';
import { MODEL_TYPE_LABELS, modelTypeLabel } from '../model-types.mjs';
import './usage-statistics.css';
import { maskApiKey } from '../api-key-utils.mjs';
import { TenantXa26Context } from '../tenant-xa26-context.mjs';
import { tenantUsageReport, usageMoney } from '../tenant-usage-report.mjs';

function Choice({ label, value, onChange, options, placeholder, disabled }) {
  const labelId=useId();
  return <><span id={labelId} className="sr-only">{label}</span>
    <Select value={value} onChange={onChange} aria-labelledby={labelId} placeholder={placeholder} disabled={disabled}
      optionList={options.map(([value,label])=>({value,label}))} />
  </>;
}
function Hint({ label, children }) {
  return <Tooltip content={<div className="us-tooltip-copy">{children}</div>}>
    <Button theme="borderless" type="tertiary" size="small" icon={<Info size={14}/>} aria-label={`${label}说明`} className="us-info"/>
  </Tooltip>;
}
const languageChartHints = {
  '总 Token 数': '输入 Token 数 + 输出 Token 数；读缓存命中已包含在输入 Token 中，不重复相加。',
  '输入 Token 数': '请求（Prompt）部分消耗的 Token 数量，包含读缓存命中的 Token。',
  '输出 Token 数': '模型响应（Completion）部分消耗的 Token 数量。',
  '每分钟总 Token 数（TPM）': '每分钟输入 Token 数 + 每分钟输出 Token 数。',
  '每分钟输入 Token 数（TPM）': '每分钟输入侧的 Token 吞吐量（tokens/min）。',
  '每分钟输出 Token 数（TPM）': '每分钟输出侧的 Token 吞吐量（tokens/min）。',
  '每分钟读缓存 Token 数': '单位时间内命中缓存的 Token 数，包含隐式与显式缓存；已计入输入 Token。',
  '每分钟写入缓存 Token 数': '单位时间内创建缓存的 Token 数；本页仅统计已记录的显式缓存写入，部分模型支持。',
  '读缓存总 Token 数': '所选区间内命中缓存的总 Token 数，包含隐式与显式缓存；已计入输入 Token。',
  '写入缓存总 Token 数': '所选区间内创建显式缓存的总 Token 数，仅特定模型支持，具体以模型计量说明为准。',
  '每分钟读显式缓存 Token 数': '每分钟命中显式缓存的 Token 数，仅特定模型支持。',
  '区间内命中显式缓存总 Token 数': '所选区间内命中显式缓存的总 Token 数，仅特定模型支持。',
  '平均输入 Token（TPR）': 'TPR 指 Tokens Per Request（每请求 Token 数）。每请求输入 Token 的平均值＝输入 Token 总数 ÷ 有输入计量的请求数。',
  '平均输出 Token（TPR）': 'TPR 指 Tokens Per Request（每请求 Token 数）。每请求输出 Token 的平均值＝输出 Token 总数 ÷ 有输出计量的请求数。',
};
const observationCategories = [['文本模型', MODEL_TYPE_LABELS.text], ['多模态模型', MODEL_TYPE_LABELS.multimodal],
  ['视觉模型', MODEL_TYPE_LABELS.visual], ['音频模型', MODEL_TYPE_LABELS.audio], ['向量模型', MODEL_TYPE_LABELS.embedding],
  ['重排模型', MODEL_TYPE_LABELS.rerank]];
const observationPeriod = (preset, now) => preset === 'yesterday' ? usagePeriod('yesterday', now) : dateRange(Number(preset) || 3, now);
const xaUsageTabIcons = [FileText, Image, Layers3, AudioLines, ChartNoAxesCombined, Activity];
const snapshotFormatter = new Intl.DateTimeFormat('sv-SE', {timeZone:'Asia/Shanghai', dateStyle:'short', timeStyle:'medium'});
const millionNumber = value => value == null ? '—' : value.toLocaleString('zh-CN',{maximumFractionDigits:6});

function Trend({ id, title, keys: defaultKeys, options = {}, data, scaled = false, language = false, million = false }) {
  const [variant, setVariant] = useState(Object.keys(options.variants || {})[0]);
  const keys = options.variants?.[variant] || defaultKeys;
  const names = Object.fromEntries(options.series?.map(({ key, label }) => [key, label]) ?? []);
  const models = [...new Set(data.buckets.flatMap(row => Object.keys(row.modelUsage || {})))];
  const modelSeries = scaled && !options.series && keys.length === 1 && models.length > 0 && data.buckets.some(row => row.modelUsage);
  let series = title === '模型请求次数趋势'
    ? Object.keys(data.summary.modelRequests || {}).map(name => ({ label: name, values: data.buckets.map(row => row.modelRequests?.[name] || 0) }))
    : modelSeries ? models.filter(model => data.buckets.some(row => Number.isFinite(row.modelUsage?.[model]?.[keys[0]]))).map(model => ({ label: model, values: data.buckets.map(row => row.modelUsage?.[model]?.[keys[0]] ?? null) }))
    : keys.map(key => ({ label: names[key] ?? fields[key]?.[0] ?? key, values: data.buckets.map(row => row[key]), dashed: key === 'cache', color: key === 'failure' ? '#d94a4a' : undefined }));
  const unit = fields[keys[0]]?.[1] ?? 'Token';
  const inMillions = million && unit.startsWith('Token') && series.length > 0;
  if ((modelSeries || title === '模型请求次数趋势') && series.length > 1) series = [{ label: ['ms', '%', 'Token/秒', 'Token/次'].includes(unit) ? '整体' : '总量', total: true, values: data.buckets.map(row => row[keys[0]] ?? null) }, ...series];
  return <section id={id} className="us-chart">
    <div className="us-chart-head"><h3>{title}<Hint label={title}>{language && languageChartHints[title] ? <p>{languageChartHints[title]}</p> : keys.map(key => <p key={key}>{names[key] ?? fields[key]?.[0] ?? key}：{fields[key]?.[2] ?? '按所选模型的计量档位统计。'}</p>)}{options.series && <p>各条线为该模型的计量分项，相加得到本图总量。</p>}{scaled && unit === 'Token/分钟' && <p>图表各点为当前时间桶的每分钟平均量，不是单个自然分钟峰值。</p>}{scaled && ['读缓存总 Token 数', '写入缓存总 Token 数', '区间内命中显式缓存总 Token 数'].includes(title) && <p>图表按时间桶展示；所选区间总量为各点之和。</p>}</Hint></h3>
      <div className="us-chart-tools">{options.variants && <Choice label={`${title}指标`} value={variant} onChange={setVariant} options={Object.keys(options.variants).map(key => [key, key])} />}</div>
    </div>
    {data.summary.requests ? <TimeSeriesChart labels={data.buckets.map(row => bucketLabel(row.time))}
      series={inMillions ? series.map(item=>({...item, values:item.values.map(value=>value == null ? value : value / 1_000_000)})) : series}
      unit={inMillions ? `百万 ${unit}` : unit} valueFormatter={inMillions ? millionNumber : undefined} label={title} /> : <div className="us-empty">暂无用量数据</div>}
  </section>;
}
function ChartNavigation({ charts, type }) {
  const [open, setOpen] = useState(true);
  const [active, setActive] = useState(0);
  useEffect(() => {
    const update = () => {
      const sections = charts.map((_, index) => document.getElementById(`usage-chart-${index}`));
      const index = Math.max(0, sections.findLastIndex(section => section?.getBoundingClientRect().top <= 190));
      setActive(previous => Math.floor(previous / 2) === Math.floor(index / 2) ? previous : index);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, [type]);
  return <aside className={`us-chart-nav${open ? '' : ' is-collapsed'}`} aria-label="图表导航">
    <div className="us-chart-nav-head"><strong>{open && '图表导航'}</strong><Button theme="borderless" type="tertiary"
      aria-label={open ? '收起图表导航' : '展开图表导航'} aria-expanded={open}
      icon={open ? <ChevronRight size={16}/> : <ChevronLeft size={16}/>} onClick={() => setOpen(value => !value)} /></div>
    {open && <><nav>{charts.map(([title], index) => <Button key={title} theme="borderless" type="tertiary"
      className={active === index ? 'active' : ''} aria-current={active === index ? 'location' : undefined}
      onClick={() => { setActive(index); document.getElementById(`usage-chart-${index}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}>{title}</Button>)}</nav>
      <Button className="us-back-top" type="tertiary" icon={<ArrowUp size={14}/>} onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>回到顶部</Button></>}
  </aside>;
}
function Metrics({ title, keys, summary }) {
  return <div className="us-summary-section">{title && <h3>{title}</h3>}<div className="us-metrics" style={{ '--metric-count': keys.length }}>{keys.map(key => <div className="us-metric" key={key}><span>{fields[key][0]}<Hint label={fields[key][0]}>{fields[key][2]}</Hint></span><strong>{usageNumber(summary[key])}<small>{fields[key][1] === 'Token' || summary[key] == null ? '' : ` ${fields[key][1]}`}</small></strong></div>)}</div></div>;
}
function OverviewGroup({ label, hint, value, unit, details, icon: Icon, tone, comparison }) {
  return <div className="us-overview-group"><span>{Icon && <Icon className="xa26-usage-metric-icon" data-tone={tone} size={16} aria-hidden="true"/>}
    {label}<Hint label={label}>{hint}</Hint></span><strong>{typeof value === 'string' ? value : unit?.startsWith('百万') ? millionNumber(value) : usageNumber(value)}{unit && value != null && <small> {unit}</small>}</strong>
    {comparison && <small className="xa27-usage-comparison">环比 {comparison}</small>}
    {details?.length > 0 && <div className="us-overview-details">{details.map(([name, amount]) => <span key={name}>{name} <b>{usageNumber(amount)}</b></span>)}</div>}</div>;
}
function UsageOverview({ summary, previous, view, days, xa26, million, fees }) {
  const tokenSupported = view.charts.some(([, keys]) => keys.some(key => ['total', 'input', 'tpm'].includes(key)));
  const tokenTotal = tokenSupported ? summary.total ?? (summary.requests?null:0) : null;
  const groups = [
    { label: 'Token调用总量', hint: '所选时段已计量的 Token 总量；张、秒、字符等其他单位不计入。', value: tokenTotal, unit: 'Token' },
    { label: '模型调用次数', hint: '所选时段的模型请求数，包含成功与失败请求。', value: summary.requests, unit: '次' },
    { label: '日均Token调用量', hint: 'TPD 全称 Token Per Day（每日 Token 数）。Token 调用总量除以所选北京时间自然日数，含无调用日；今日按 1 日计算。', value: tokenTotal === null ? null : tokenTotal / days, unit: 'TPD' },
    { label: 'TPM峰值', hint: 'TPM 全称 Tokens Per Minute（每分钟 Token 数）。按请求发生的自然分钟汇总 Token，取区间内最大值；不使用图表的小时或日采样值。', value: tokenTotal === null ? null : summary.peakTpm, unit: 'TPM' },
    { label: 'TPM均值', hint: 'TPM 全称 Tokens Per Minute（每分钟 Token 数）。Token 调用总量除以已观测分钟数，包含无调用分钟。', value: tokenTotal === null ? null : summary.tpm ?? 0, unit: 'TPM' },
  ];
  if (xa26) {
    const metric = (key, label, icon, tone) => ({label, metricId:key, value:summary[key] ?? null, unit:fields[key][1], hint:fields[key][2], icon, tone});
    const rows = [
      metric('models','调用模型数',Layers3),
      metric('success','调用成功次数',CircleCheck,'success'),
      metric('failure','调用失败次数',CircleX,'danger'),
      ...(tokenSupported ? [
        {...groups[0], metricId:'total', label:'Token 总量', icon:Layers3},
        {metricId:'input', label:'输入 Token 总量', value:summary.input ?? (summary.requests ? null : 0), unit:'Token', hint:languageChartHints['输入 Token 数'], icon:Download},
        {metricId:'output', label:'输出 Token 总量', value:summary.output ?? (summary.requests ? null : 0), unit:'Token', hint:languageChartHints['输出 Token 数'], icon:Upload},
        metric('average','单次请求平均 Token 数',ChartNoAxesCombined),
      ] : []),
      ...(view.nonTokenSummary || []).map(key=>metric(key,fields[key][0],Activity)),
      {label:'费用',hint:'仅统计筛选范围内已确认的费用。',value:fees,icon:Coins},
      metric('successRate','成功率',CircleCheck,'success'),
      ...(tokenSupported ? [metric('cacheRate','缓存命中率',Database)] : []),
    ];
    return <>
      <h2 className="xa26-usage-summary-heading">指标总览</h2>
      <div className="us-overview-groups" style={{'--overview-count':5}}>{rows.map(group=>{
        const inMillions = million && group.unit?.startsWith('Token');
        const baseline = previous?.[group.metricId];
        const difference = group.value - baseline;
        const rate = group.unit === '%';
        const change = rate ? difference : baseline ? difference / baseline * 100 : null;
        const comparison = Number.isFinite(group.value) && Number.isFinite(baseline) && change != null
          ? `${change > 0 ? '+' : ''}${usageNumber(change)}${rate ? ' 个百分点' : '%'}` : '—';
        return <OverviewGroup key={group.label} {...group} comparison={comparison} unit={inMillions ? `百万 ${group.unit}` : group.unit}
          value={inMillions && group.value != null ? group.value / 1_000_000 : group.value}/>;
      })}</div>
    </>;
  }
  return <><div className="us-overview-groups" style={{ '--overview-count': groups.length }}>{groups.map(group => <OverviewGroup key={group.label} {...group} />)}</div>{view.nonTokenSummary?.length > 0 && <Metrics title="其他计量" keys={view.nonTokenSummary} summary={summary} />}</>;
}
export default function UsageStatistics({ observation = false, projectScope, overview = false, onSpaceLogs }) {
  const xa26 = useContext(TenantXa26Context);
  const tenant=useTenantData();
  const xa27 = xa26 && !observation;
  const scopedProject=tenant.projects.find(row=>row.id===projectScope?.id);
  const selectedProjects = new Set(projectScope?.ids);
  const records=projectScope?.id ? tenant.requests.filter(row=>scopedProject && row.projectId===scopedProject.id &&
    (!projectScope.modelId || row.modelId===projectScope.modelId))
    : selectedProjects.size ? tenant.requests.filter(row=>selectedProjects.has(row.projectId)) : tenant.requests;
  const scopedModel=tenant.models.find(row=>row.id===projectScope?.modelId);
  const scopedKey=tenant.logKeys.find(row=>row.id===projectScope?.keyId && row.projectId===scopedProject?.id);
  const scopedDays=[7,30].includes(projectScope?.days) ? projectScope.days : 1;
  const [billing, setBilling] = useState(observation ? '全部' : '按量付费');
  const [category, setCategory] = useState(observation ? '文本模型' : '语言模型');
  const [visual, setVisual] = useState('视觉理解'), [audio, setAudio] = useState('语音合成');
  const type = category === '视觉模型' ? visual : category === '音频模型' ? audio : category;
  const [modelIds, setModelIds] = useState(null);
  const [apiKeyId, setApiKeyId] = useState(projectScope?.keyId || null);
  const [apiKeyIds, setApiKeyIds] = useState(null);
  const [provider, setProvider] = useState('');
  const [source, setSource] = useState('');
  const [unitView, setUnitView] = useState('');
  const [showNotice, setShowNotice] = useState(true);
  const scopeKeys = projectScope?.id ? tenant.logKeys.filter(row=>scopedProject && row.projectId===scopedProject.id)
    : selectedProjects.size ? tenant.logKeys.filter(row=>selectedProjects.has(row.projectId)) : tenant.logKeys;
  const keyOptions = scopeKeys.filter(row=>(row.billingType || '按量付费')===billing);
  const selectedKey = keyOptions.find(key => key.id === apiKeyId);
  const providers = new Map(tenant.services.filter(service=>service.providerName).map(service=>[service.id,service.providerName]));
  const providerOptions = [...new Set(providers.values())].sort((a,b)=>a.localeCompare(b,'zh-CN'));
  const matchesProvider = request => !provider || providers.get(request.serviceId)===provider;
  const unitModes = category==='视觉模型' ? [['duration','时长产出型'],['images','图片产出型'],['tokens','Token消耗型']]
    : category==='语音模型' ? [['audio','语音识别'],['characters','语音合成']] : [];
  const activeUnit = unitView || unitModes[0]?.[0];
  const displayTypes = {duration:['视频生成'],images:['图片生成'],tokens:['视觉理解'],audio:['语音识别'],characters:['语音合成']};
  const selectedTypes = xa27 && displayTypes[activeUnit] ? displayTypes[activeUnit] : selectedUsageTypes([category], null);
  const matchesUnit = row=>{
    const usage=row.usage || {};
    const measured = {duration:usage.seconds,images:usage.images,tokens:usage.input,audio:usage.seconds,characters:usage.characters}[activeUnit];
    return !activeUnit || measured!=null || !Object.values(usage).some(Number.isFinite);
  };
  const reportRecords = xa27 ? records.filter(row=>matchesProvider(row) && (!source || row.source===source) && matchesUnit(row)) : records;
  const modelOptions=tenant.models.filter(row=>reportRecords.some(request=>request.modelId===row.id)||(!projectScope?.id && !provider &&
    tenant.services.some(service=>service.modelKey===row.id))).map(row=>({id:row.modelId,name:row.name}));
  const [now, setNow] = useState(() => new Date());
  const [million, setMillion] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(0);
  const [range, setRange] = useState(() => dateRange(scopedDays));
  const [preset, setPreset] = useState(observation ? '1' : scopedDays > 1 ? 'custom' : 'today'), [minutes, setMinutes] = useState('60');
  const [notice, setNotice] = useState('');
  useEffect(() => {
    if (scopedKey?.billingType) setBilling(scopedKey.billingType);
    const label = modelTypeLabel(scopedModel?.type);
    const group = observation ? observationCategories.find(([, name]) => name === label)?.[0]
      : usageModelGroups.find(row => row.name === label)?.id;
    if (group) setCategory(group);
  }, [scopedKey?.billingType,scopedModel?.type,observation]);
  const observationModels=observation?modelOptions:[];
  const observationKeys=scopeKeys.map(key=>({id:key.id,name:key.name,searchText:key.keyId}));
  const streaming = observation && ['文本模型', '视觉理解'].includes(type);
  const view = observation ? { ...observationView, charts: [...observationView.charts, ...(streaming ? [['首 Token 时延', ['ttft']], ['输出吞吐', ['outputSecond']]] : [])] }
    : xa27 && activeUnit==='duration' ? {nonTokenSummary:['videoSeconds'],charts:[['视频总时长趋势',['videoSeconds']]]} : selectedMeteringView(selectedTypes, modelIds);
  const rangeDays = (Date.parse(range.end) - Date.parse(range.start)) / 86400000 + 1;
  const error = !Number.isFinite(rangeDays) || rangeDays < 1 ? '请选择有效的起止日期。' : rangeDays > 31 ? '单次最多查看 31 天，请缩小日期范围。' : !observation && !selectedTypes.length ? '请选择至少一个模型 ID。' : '';
  const bucketMinutes = observation || xa27 ? Number(minutes) : rangeDays === 1 ? 10 : 60;
  const usageOptions = {records:reportRecords,models:tenant.models,billing,modelIds,apiKeyIds:observation?apiKeyIds:null,apiKeyId:observation?null:apiKeyId,...range,minutes:bucketMinutes,now,types:tenantUsageTypes(category,observation&&category==='视觉模型'?visual:undefined)};
  const data = tenantUsageData(usageOptions);
  const priorDate = date => new Date(Date.parse(date)-rangeDays*86400000).toISOString().slice(0,10);
  const previous = xa27 && !error ? tenantUsageData({...usageOptions,start:priorDate(range.start),end:priorDate(range.end),minutes:1440}).summary : null;
  const report = tenant.report;
  const fees = useMemo(() => {
    if (!xa26 || observation || !report) return null;
    const scopedIds = new Set(reportRecords.map(row=>row.requestId || row.id));
    const modelsById = new Map(report.models.map(row=>[row.id,row.modelId]));
    const source = report.records.filter(row=>scopedIds.has(row.requestId || row.id) && (modelIds === null ||
      modelIds.includes(row.publicModelId) || modelIds.includes(row.modelId) || modelIds.includes(modelsById.get(row.modelId))));
    const {summary} = tenantUsageReport({records:source,models:report.models,filters:{category,billing,modelIds:null,keyId:apiKeyId},range,now});
    return [...summary.fees.keys()].map(currency=>usageMoney(summary,currency).toLocaleString('zh-CN',{
      style:'currency',currency,maximumFractionDigits:6,
    })).join(' / ') || null;
  }, [xa26,observation,report,reportRecords,modelIds,category,billing,apiKeyId,range,now]);
  const changeType = (value, setter) => { setter(value); setModelIds(null); };
  function exportData() {
    const label = observation ? observationCategories.find(([id]) => id === category)?.[1] || category
      : usageModelGroups.find(group => group.id === category)?.name || category;
    const url = URL.createObjectURL(new Blob([usageCSV(data, view, billing, label)], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = `${billing}-${label}-${range.start}-${range.end}.csv`; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); setNotice('已导出当前筛选范围的用量趋势');
  }
  const changeBilling = value => { setBilling(value); setApiKeyId(null); };
  const sourceOptions = [...new Set(records.map(row=>row.source).filter(Boolean))].map(value=>[value,value==='网页端调用'?'在线体验':value]);
  const refreshUsage = automatic => {
    const next = new Date();
    setNow(next);
    if (preset !== 'custom') setRange(observation ? observationPeriod(preset, next) : usagePeriod(preset, next));
    setNotice(automatic ? '用量已自动刷新' : '用量已刷新');
  };
  useEffect(() => {
    if (!autoRefresh) return;
    const timer = window.setInterval(() => refreshUsage(true), autoRefresh * 1000);
    return () => window.clearInterval(timer);
  }, [autoRefresh, now, preset, observation]);
  const refreshTime = value => value.toLocaleTimeString('zh-CN', { timeZone: 'Asia/Shanghai', hour12: false });
  const autoLabel = { 30: '30 秒', 60: '1 分钟', 300: '5 分钟' }[autoRefresh];
  const savedValue = observation
    ? { category, visual, audio, modelIds, apiKeyIds, preset, range, minutes }
    : { category, billing, modelIds, apiKeyId, preset, range, ...(xa27 && {provider,source,unitView,minutes}) };
  const periodName = observation ? ({ '1': '今日', yesterday: '昨日', '3': '近 3 天', '7': '近 7 天', '30': '近 30 天' }[preset] || '自定义') : ({ today: '今日', yesterday: '昨日', '7d': '近 7 天', '30d': '近 30 天' }[preset] || '自定义');
  const viewGroups = [
    { label: '模型类别', text: observation ? observationCategories.find(([id]) => id === category)?.[1] || category : category },
    ...(type === category ? [] : [{ label: '任务类型', text: type }]),
    { label: '时间', text: `${periodName}（${range.start} — ${range.end}）` },
    ...(observation ? [{ label: '统计粒度', text: { '5': '5 分钟', '60': '1 小时', '1440': '1 天' }[minutes] }] : [{ label: '计费方式', text: billing }]),
    { label: '模型 ID', items: modelIds === null ? null : modelIds, all: '全部模型' },
    { label: 'API Key', items: observation ? apiKeyIds === null ? null : apiKeyIds.map(id => observationKeys.find(key => key.id === id)?.name ?? id) : apiKeyId ? [selectedKey?.name ?? apiKeyId] : null, all: '全部 Key' },
  ];
  const applySaved = value => {
    if (!value || !usageModelGroups.some(group => group.id === value.category) && !observation) return;
    const current = new Date();
    const customRange = value.range?.start && value.range?.end && value.range.start <= value.range.end ? value.range : dateRange(1, current);
    setNow(current);
    if (observation) {
      const nextCategory = ['文本模型', '多模态模型', '视觉模型', '音频模型', '向量模型', '重排模型'].includes(value.category) ? value.category : '文本模型';
      setCategory(nextCategory); setVisual(value.visual || '视觉理解'); setAudio(value.audio || '语音合成');
      setModelIds(Array.isArray(value.modelIds) ? value.modelIds : value.dimension === 'Model ID' && value.targets?.length ? value.targets : null);
      setApiKeyIds(Array.isArray(value.apiKeyIds) ? value.apiKeyIds : value.dimension === 'API Key' && value.targets?.length ? value.targets : null);
      setMinutes(['5', '60', '1440'].includes(value.minutes) ? value.minutes : '60');
      setPreset(value.preset || '3'); setRange(value.preset === 'custom' ? customRange : observationPeriod(value.preset || '3', current));
    } else {
      setCategory(value.category); setBilling(['按量付费', 'Token Plan'].includes(value.billing) ? value.billing : '按量付费');
      setModelIds(value.modelIds === null || Array.isArray(value.modelIds) ? value.modelIds : null);
      setApiKeyId(value.apiKeyId || null); setPreset(value.preset || 'today');
      setRange(value.preset === 'custom' ? customRange : usagePeriod(value.preset || 'today', current));
      if (xa27) { setProvider(value.provider || '');setSource(value.source || '');setUnitView(value.unitView || '');
        setMinutes(['5','60','1440'].includes(value.minutes)?value.minutes:'60'); }
    }
  };
  const datePicker = <DateRange start={range.start} end={range.end} maxDays={31}
    trigger={xa26 ? <Button aria-label="自定义日期范围" aria-pressed={preset==='custom'}>自定义</Button> : undefined}
    onChange={value => { setRange(value); setPreset('custom'); }}/>;
  const timePresets = <FilterPresets value={preset}
    onChange={value => { const current = new Date(); setNow(current); setPreset(value); if(value!=='custom')setRange(observation ? observationPeriod(value, current) : usagePeriod(value, current)); }}
    items={observation ? [['1', '今日'], ['yesterday', '昨日'], ['7', '近 7 天'], ['30', '近 30 天']] : xa27 ? [...TIME_PRESETS,['custom','自定义']] : TIME_PRESETS}>
    {xa26 && !xa27 && datePicker}
  </FilterPresets>;
  const resetFilters = () => {
    const current = new Date(); setNow(current); setPreset(observation ? '1' : 'today'); setRange(observation ? observationPeriod('1', current) : usagePeriod('today', current));
    setCategory(observation ? '文本模型' : '语言模型'); setBilling(observation ? '全部' : '按量付费'); setVisual('视觉理解'); setAudio('语音合成'); setApiKeyIds(null); setMinutes('60'); setModelIds(null); setApiKeyId(null);
    setProvider('');setSource('');setUnitView('');
  };
  const projectLabel = projectScope?.id ? scopedProject ? xa27 && tenant.canManage === false && scopedProject.canManage === false
    ? displayLabel(scopedProject.name, '仅我的记录') : '所属项目：' + scopedProject.name
    : tenant.error || (!tenant.identity ? '正在加载项目…' : '当前空间无权访问此项目') : '';
  const categories = observation ? observationCategories : usageModelGroups.map(group => [group.id, group.name]);
  const orderedCategories = xa26 ? [categories[0], categories[2], categories[1], ...categories.slice(3)] : categories;
  const categoryTabs = <Tabs className="us-category-tabs" activeKey={category}
    onChange={value => { if (observation) changeType(value, setCategory); else { setCategory(value); setModelIds(null); setUnitView(''); } }}
    tabList={orderedCategories.map(([itemKey,tab],index)=>{
      const Icon = xaUsageTabIcons[index];
      return {itemKey,tab:xa27 && itemKey==='多模态理解' ? '多模态模型' : tab,icon:xa26 ? <Icon size={14} aria-hidden="true"/> : undefined};
    })} />;
  const viewControls = <FilterViewRow className="us-view-row"><SavedFilterViews scope={`${tenant.identity?.key || 'anonymous'}:${observation ? 'tenant-observation' : 'tenant-usage'}:${projectScope?.id || 'space'}`}
    value={savedValue} onApply={applySaved} groups={viewGroups} disabled={!!error}/></FilterViewRow>;
  return <div className={observation ? "us-page us-observation" : "us-page us-metering"}><FrontPageHeader title={overview ? "空间用量" : observation ? "调用观测" : "用量统计"}
      description={xa26 ? '观测模型的使用情况以及性能指标。' : overview ? "汇总当前空间内你有权查看的用量" : observation ? "查看调用成功率、响应时延与运行趋势" : "查看不同计费方式下的实际模型用量"}
      actions={xa26 || onSpaceLogs ? <>{xa26 && projectLabel && <span className="xa26-usage-project-label" role="status">{projectLabel}</span>}
        {xa26 && <div className="xa26-usage-snapshot"><span>快照更新时间</span>{report?.asOf
          ? <time dateTime={report.asOf.toISOString()}>{snapshotFormatter.format(report.asOf)}（北京时间）</time> : <span>—</span>}</div>}
        {onSpaceLogs && <Button type="tertiary" onClick={onSpaceLogs}>空间调用日志</Button>}</> : undefined}
      icon={observation ? Activity : ChartNoAxesCombined} />
    {!xa26 && projectLabel && <p className="us-foot" role="status">{projectLabel}</p>}
    {tenant.internal && !observation && <p className="us-foot">企业内用（项目费用为内部成本）</p>}
    {xa27 && showNotice && <Banner className="xa26-usage-notice" type="info" onClose={()=>setShowNotice(false)} description={
      <><strong>注意：</strong><ol><li>最新调用可能尚未显示，请稍后刷新查看。</li>{!tenant.internal && <li>Token Plan 用量单独统计，请查看
        <Button className="xa27-usage-plan-link" theme="borderless" size="small" onClick={()=>changeBilling(billing==='Token Plan'?'按量付费':'Token Plan')}>{billing==='Token Plan'?'按量付费':'Token Plan'}</Button>明细。</li>}</ol></>}/>}
    {!xa26 && categoryTabs}
    <div className="us-content">
      {xa26 && categoryTabs}
      <div className="us-filter-panel"><FilterToolbar className="us-filters">
        {xa26 ? <div className="xa26-usage-time-row"><FilterField label="时间范围"><div className="xa27-usage-period">
          {timePresets}{xa27 && preset==='custom' && <><div className="xa27-range-wide"><DatePicker type="dateRange" aria-label="自定义时间范围" format="yyyy-MM-dd"
            value={[range.start,range.end]} onChangeWithDateFirst={false}
            onChange={value=>{if(Array.isArray(value)&&value.length===2)setRange({start:value[0],end:value[1]});}}/>
          </div><div className="xa27-range-narrow"><DateRange start={range.start} end={range.end} label="" maxDays={31}
            onChange={setRange}/></div></>}
        </div></FilterField>
          <Checkbox checked={million} onChange={event=>setMillion(event.target.checked)}>按百万 Token 显示用量</Checkbox></div> : <>{timePresets}{datePicker}</>}
        {observation && category === '视觉模型' && <Choice label="视觉任务类型" value={visual} onChange={value => changeType(value, setVisual)} options={['视觉理解', '图片生成', '视频生成'].map(x => [x, x])} />}
        {observation && category === '音频模型' && <Choice label="音频任务类型" value={audio} onChange={value => changeType(value, setAudio)} options={['语音合成', '语音识别'].map(x => [x, x])} />}
        {xa27 && <FilterField label="服务商"><Choice label="服务商" value={provider || undefined} placeholder="请选择模型服务商"
          onChange={value=>{setProvider(value);setModelIds(null);}} options={[['','全部服务商'],...providerOptions.map(name=>[name,name])]}/></FilterField>}
        <FilterField label={xa27?'模型名称':'模型 ID'}>{xa27 ? <Select aria-label="模型名称" placeholder="全部" multiple filter max={5} maxTagCount={1}
          showClear value={modelIds || []} optionList={modelOptions.map(({id,name})=>({value:id,label:name}))}
          onChange={value=>setModelIds(value?.length?value:null)}/> : <MultiPick key={category} label="模型 ID" value={modelIds} onChange={setModelIds}
          items={observation ? observationModels : modelOptions} searchPlaceholder="搜索模型，如 DeepSeek-V4-Pro" />}</FilterField>
        {xa27 && <FilterField label="调用来源"><Choice label="调用来源" value={source} onChange={setSource}
          options={[['','全部'],...sourceOptions]}/></FilterField>}
        {observation ? <FilterField label="API Key"><MultiPick label="API Key" value={apiKeyIds} onChange={setApiKeyIds} items={observationKeys} searchPlaceholder="搜索 API Key 名称或 ID" /></FilterField> : <FilterField label={xa27?'API Key名称':'API Key'} labelId="usage-key-filter-label">
          <Select className="us-key-select" aria-labelledby="usage-key-filter-label" value={apiKeyId || ''} onChange={value => setApiKeyId(value || null)}
            placeholder="全部 Key" filter={(query,option) => String(option.search || option.label).toLowerCase().includes(query.trim().toLowerCase())}
            optionList={[{value:'',label:xa27?'全部':'全部 Key'}, ...keyOptions.map(key=>({
              value:key.id, label:xa27?key.name:`${maskApiKey(key.secretPreview)} (${key.name})`, search:`${key.name} ${key.id}`,
            }))]} />
        </FilterField>}
        {xa27 && <FilterField label="用户"><Choice label="用户" placeholder="全部用户" options={[]} disabled/></FilterField>}
        {xa27 ? <FilterField label={<span>时间精度<Hint label="时间精度">根据所选时间范围切换图表统计粒度。</Hint></span>}>
          <Choice label="时间精度" value={minutes} onChange={setMinutes} options={[[ '5','按 5 分钟'],['60','按小时'],['1440','按天']]}/>
        </FilterField> : observation ? <FilterField label="统计粒度"><Choice label="统计粒度" value={minutes} onChange={setMinutes}
          options={[["5", "5 分钟"], ["60", "1 小时"], ["1440", "1 天"]]} /></FilterField> : <FilterField label="数据范围">
          <RadioGroup type="button" value={billing} onChange={event => changeBilling(event.target.value)}
            aria-label="数据范围" options={['按量付费','Token Plan'].map(value=>({value,label:value}))}/>
        </FilterField>}
        {!xa26 && <FilterReset onClick={resetFilters}/>}
        <div className="us-actions">
          {xa26 ? <><Button theme="solid" onClick={()=>{tenant.reload();refreshUsage(false);}}>查询</Button><FilterReset label="重置" onClick={resetFilters}/>
            {xa27 && <Button theme="borderless" type="tertiary" aria-label="立即刷新用量" icon={<RefreshCw size={16}/>}
              onClick={()=>{tenant.reload();refreshUsage(false);}}/>}</>
            : <Button type="tertiary" aria-label={observation ? '立即刷新调用观测' : '立即刷新用量'} title="立即刷新"
              icon={<RefreshCw size={16}/>} onClick={() => refreshUsage(false)} />}
          {!observation && !xa27 && <Popover trigger="click" position="bottomRight" content={<div className="us-refresh-popover">
            <strong>自动刷新</strong>
            <RadioGroup value={autoRefresh} aria-label="自动刷新频率"
              onChange={event => { const seconds=event.target.value; setAutoRefresh(seconds); if (seconds) refreshUsage(false); }}
              options={[[0,'关闭'],[30,'每 30 秒'],[60,'每 1 分钟'],[300,'每 5 分钟']].map(([value,label])=>({value,label}))} />
            <small>上次刷新：{refreshTime(now)}{autoRefresh > 0 && <> · 下次刷新：{refreshTime(new Date(now.getTime() + autoRefresh * 1000))}</>}</small>
          </div>}>
            <Button type="tertiary" icon={<ChevronDown size={14}/>} iconPosition="right"
              aria-label={`自动刷新设置${autoLabel ? `，每 ${autoLabel}` : '，已关闭'}`}>{autoLabel ? displayLabel('自动', autoLabel) : '自动刷新'}</Button>
          </Popover>}
          {!xa27 && <Button type="tertiary" aria-label={observation ? '导出调用观测' : '导出用量'} title="导出当前趋势"
            icon={<Download size={16}/>} disabled={!!error || !data.summary.requests} onClick={exportData} />}
        </div>
      </FilterToolbar>
      {!xa27 && viewControls}</div>
      {xa27 && unitModes.length > 0 && <FilterPresets className="xa27-usage-units" label="计量方式" value={activeUnit} items={unitModes} onChange={setUnitView}/>}
      {error ? <p className="us-error" role="alert">{error}</p> : <><section className="us-summary">{observation ? <Metrics keys={view.summary} summary={data.summary} /> : <UsageOverview summary={data.summary} previous={previous} view={view} days={rangeDays} xa26={xa26} million={million} fees={fees} />}</section>
      {xa26 && <h2 className="xa26-usage-summary-heading xa26-usage-chart-heading">用量统计</h2>}
      <div className="us-chart-layout"><div className="us-charts">{view.charts.map(([title, keys, options], index) => <Trend key={`${type}-${title}`} id={`usage-chart-${index}`} title={title} keys={keys} options={options} data={data} scaled={!observation} language={!observation && category === '语言模型'} million={million} />)}</div><ChartNavigation key={view.charts.map(([title]) => title).join('|')} charts={view.charts} type={category} /></div></>}
      <div className="us-foot"><span role="status">{notice}</span>{xa27 && <Button type="tertiary" size="small" aria-label="导出用量"
        icon={<Download size={16}/>} disabled={!!error || !data.summary.requests} onClick={exportData}>导出用量</Button>}<span>北京时间</span></div>
      {xa27 && viewControls}
    </div>
  </div>;
}
