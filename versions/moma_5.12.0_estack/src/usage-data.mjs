import { displayLabel } from './display-label.mjs';
import mockConfig from './mock/catalogues.json' with { type: 'json' };
import { shanghaiDate } from './call-log-data.mjs';
import { MODEL_TYPE_LABELS } from './model-types.mjs';

export const usageModels = mockConfig["usage-data.mjs"]["usageModels"];

export const languageMetering = mockConfig["usage-data.mjs"]["languageMetering"];
export const usageModelGroups = [
  { id: '语言模型', name: MODEL_TYPE_LABELS.text, types: ['文本模型'] },
  { id: '多模态理解', name: MODEL_TYPE_LABELS.multimodal, types: ['多模态模型'] },
  { id: '视觉模型', name: MODEL_TYPE_LABELS.visual, types: ['视觉理解', '图片生成', '视频生成'] },
  { id: '语音模型', name: MODEL_TYPE_LABELS.audio, types: ['语音合成', '语音识别'] },
  { id: '向量模型', name: MODEL_TYPE_LABELS.embedding, types: ['向量模型'] },
  { id: '排序模型', name: MODEL_TYPE_LABELS.rerank, types: ['重排模型'] },
];
export const fields = {
  videoSeconds: ['视频总时长', '秒', '已计量的视频时长，不是请求响应耗时。'],
  successRate: ['成功率', '%', '成功次数 ÷ 请求次数。'],
  latencyP95: ['P95 响应时延', '秒', '95% 的成功请求响应耗时不超过此值，按请求样本计算。'],
  models: ['调用模型数', '个', '所选范围内实际产生请求的去重模型数。'],
  success: ['成功次数', '次', '成功完成的业务请求数。'],
  failure: ['失败次数', '次', '未成功完成的业务请求数，包含其他异常状态。'],
  failureRate: ['失败率', '%', '失败次数 ÷ 调用总量；按原始请求数计算，不平均各时间段的百分比。'],
  average: ['平均单次请求 Token', 'Token/次', '已确认 Token 总量 ÷ 有 Token 计量的请求数，包含这些模型的失败请求。'],
  paidInput: ['付费输入 Token', 'Token', '服务商记录的需计费输入 Token；缓存折扣不等于免费。'],
  paidOutput: ['付费输出 Token', 'Token', '需计费的输出 Token，包含付费思考及非思考输出。'],
  cacheCreate: ['显式缓存创建', 'Token', '显式写入缓存的 Token，不能与缓存读取量相加当作输入总量。'],
  cacheRead: ['显式缓存命中', 'Token', '读取显式缓存的输入 Token，已包含在输入总量中。'],
  cacheRate: ['隐式缓存命中率', '%', '隐式缓存命中 Token ÷ 输入 Token。'],
  explicitRate: ['显式缓存命中率', '%', '显式缓存命中 Token ÷ 输入 Token，与隐式缓存分别统计。'],
  thinking: ['付费思考 Token', 'Token', '付费输出中的思考部分，仅适用于提供该计量字段的模型。'],
  nonThinking: ['付费非思考 Token', 'Token', '付费输出中的非思考部分；两部分之和等于付费输出 Token。'],
  latencyMin: ['最小响应时延', '秒', '区间内成功请求耗时的最小值。'],
  latencyMax: ['最大响应时延', '秒', '区间内成功请求耗时的最大值。'],
  rpm: ['平均 RPM', '次/分钟', '调用总量 ÷ 已观测分钟数，包含无请求的完整时间段。'],
  tpm: ['平均 TPM', 'Token/分钟', 'Token 总量 ÷ 已观测分钟数；仅用于提供 Token 计量的模型。'],
  inputMinute: ['每分钟输入 Token', 'Token/分钟', '时间桶内输入 Token ÷ 已观测分钟数，包含无请求分钟。'],
  cacheReadMinute: ['每分钟读缓存 Token', 'Token/分钟', '时间桶内隐式与显式缓存命中 Token 之和 ÷ 已观测分钟数；命中量已包含在输入 Token 中。'],
  cacheCreateMinute: ['每分钟写入缓存 Token', 'Token/分钟', '时间桶内已记录的显式缓存写入 Token ÷ 已观测分钟数；未记录的隐式写入不计入。'],
  cacheReadTotal: ['读缓存总 Token', 'Token', '时间桶内隐式与显式缓存命中 Token 之和，已包含在输入 Token 中。'],
  explicitReadMinute: ['每分钟读显式缓存 Token', 'Token/分钟', '时间桶内显式缓存命中 Token ÷ 已观测分钟数。'],
  inputPerRequest: ['平均输入 Token（TPR）', 'Token/次', '本页 TPR 指 Tokens Per Request；已确认输入 Token ÷ 有输入 Token 计量的请求数，包含这些模型的失败请求。'],
  outputPerRequest: ['平均输出 Token（TPR）', 'Token/次', '本页 TPR 指 Tokens Per Request；已确认输出 Token ÷ 有输出 Token 计量的请求数，包含这些模型的失败请求。'],
  ttft: ['平均 TTFT', '秒', '成功流式请求从发出到收到首个 Token 的平均时间。'],
  ttftMin: ['最小 TTFT', '秒', '成功流式请求的最小首 Token 时延。'],
  ttftMax: ['最大 TTFT', '秒', '成功流式请求的最大首 Token 时延。'],
  outputMinute: ['输出 Token / 分钟', 'Token/分钟', '输出 Token ÷ 已观测分钟数，表示时间窗口吞吐。'],
  outputSecond: ['输出 Token / 秒', 'Token/秒', '输出 Token ÷ 已观测秒数，表示时间窗口吞吐，不是单请求解码速度。'],
  status2: ['2xx', '次', '返回 2xx 状态码的请求数。'],
  status4: ['4xx', '次', '返回 4xx 状态码的请求数。'],
  status5: ['5xx', '次', '返回 5xx 状态码的请求数。'],
  statusOther: ['其他', '次', '其他状态码或未获得 HTTP 响应的请求数。'],
  textIn: ['文本输入', 'Token', '文本模态输入 Token。'],
  imageIn: ['图片输入', 'Token', '图片模态输入 Token，不是图片张数。'],
  videoIn: ['视频输入', 'Token', '视频模态输入 Token，不是视频秒数。'],
  audioIn: ['音频输入', 'Token', '音频模态输入 Token，不是音频秒数。'],
  textOut: ['文本输出', 'Token', '文本模态输出 Token。'],
  audioOut: ['音频输出', 'Token', '音频模态输出 Token；文本与音频相加为输出总量。'],
  videoNormal: ['含视频输入（普通）', 'Token', '含视频输入、普通分辨率档的计量 Token。'],
  video1080: ['含视频输入（1080p）', 'Token', '含视频输入、1080p 档的计量 Token。'],
  noVideoNormal: ['无视频输入（普通）', 'Token', '不含视频输入、普通分辨率档的计量 Token。'],
  noVideo1080: ['无视频输入（1080p）', 'Token', '不含视频输入、1080p 档的计量 Token。'],
  metered: ['计量 Token', 'Token', '四个互斥计量档位的 Token 之和；接口未提供独立时长，不换算为秒。'],
  requests: ['请求次数', '次', '所选区间内的业务请求数，含成功和失败请求，不包含异步任务状态轮询。'],
  total: ['总 Token', 'Token', '所选模型已确认的 Token 用量；可拆分模型按输入与输出之和计，不可拆分模型按其 Token 计量总量计。缓存不重复相加。'],
  input: ['输入 Token', 'Token', '包含缓存命中；视觉理解图片折算计入输入，重排包含 query 与 documents。'],
  output: ['输出 Token', 'Token', '模型响应消耗的 Token。'],
  cache: ['隐式缓存命中', 'Token', '输入中自动命中缓存的 Token，已计入输入与总量。'],
  images: ['成功生成图片', '张', '成功生成的图片张数，一次请求可以生成多张图片。'],
  audio: ['识别音频时长', '秒', '成功处理的输入音频时长，不是请求响应耗时。'],
  characters: ['合成字符数', '字符', '成功完成语音合成的输入字符数，不是 Token 数。'],
  latency: ['平均响应时延', '秒', '成功请求总耗时 ÷ 成功次数；异步任务按提交到完成计，不是音视频内容时长。'],
};
const calls = ['调用次数趋势', ['success', 'failure']];
const latency = ['响应时延', ['latency'], { variants: { 平均: ['latency'], 最小: ['latencyMin'], 最大: ['latencyMax'] } }];
const throughput = ['吞吐趋势', ['rpm'], { variants: { RPM: ['rpm'], TPM: ['tpm'] } }];
const status = ['调用状态分布', ['status2', 'status4', 'status5', 'statusOther'], { defaultType: 'bar', stacked: true }];
const common = [latency, throughput, status];
const tokenSummary = ['total', 'input', 'output', 'average'];
const llm = { summary: tokenSummary, charts: [calls,
  ['Token 用量趋势', ['input', 'output', 'cache'], { variants: { 总量: ['input', 'output', 'cache'], 付费: ['paidInput', 'paidOutput'] } }], ...common,
  ['缓存 Token 趋势', ['cache', 'cacheCreate', 'cacheRead']],
  ['缓存命中率', ['cacheRate', 'explicitRate']],
  ['付费输出构成', ['thinking', 'nonThinking'], { defaultType: 'bar', stacked: true }],
  ['首 Token 时延', ['ttft'], { variants: { 平均: ['ttft'], 最小: ['ttftMin'], 最大: ['ttftMax'] } }],
  ['输出吞吐', ['outputMinute'], { variants: { 每分钟: ['outputMinute'], 每秒: ['outputSecond'] } }],
] };
const inputOnly = { summary: ['input', 'average'], charts: [calls, ['输入 Token 趋势', ['input']], ...common] };
const nonToken = (title, key) => ({ summary: [key, 'latency'], charts: [calls, [title, [key]], latency, ['吞吐趋势', ['rpm']], status] });
export const usageViews = {
  文本模型: llm,
  视觉理解: llm,
  多模态模型: { summary: tokenSummary, charts: [calls, ['Token 用量趋势', ['input', 'output']], ...common, ['输入模态用量', ['textIn', 'imageIn', 'videoIn', 'audioIn']], ['输出模态用量', ['textOut', 'audioOut']]] },
  图片生成: nonToken('图片生成趋势', 'images'),
  视频生成: { summary: ['metered', 'average'], charts: [calls, ['视频计量趋势', ['videoNormal', 'video1080', 'noVideoNormal', 'noVideo1080']], ...common] },
  语音合成: nonToken('合成字符数趋势', 'characters'),
  语音识别: nonToken('识别音频时长趋势', 'audio'),
  向量模型: inputOnly,
  重排模型: inputOnly,
};
export function dateRange(days, now = new Date()) {
  const end = shanghaiDate(now);
  const start = new Date(Date.parse(`${end}T00:00:00+08:00`) - (days - 1) * 86400000);
  return { start: shanghaiDate(start), end };
}
export function usagePeriod(preset, now = new Date()) {
  if (preset === 'today') return dateRange(1, now);
  const previous = new Date(Date.parse(`${shanghaiDate(now)}T00:00:00+08:00`) - 1);
  return dateRange(preset === 'yesterday' ? 1 : preset === '7d' ? 7 : 30, previous);
}
const empty = () => ({ requests: 0, success: 0, failure: 0, status2: 0, status4: 0, status5: 0, statusOther: 0, duration: 0, observedMinutes: 0, modelNames: new Set(), modelRequests: {}, latencySamples: [] });
function add(target, sample) {
  for (const [key, value] of Object.entries(sample)) {
    if (key === 'latencySamples') target.latencySamples.push(...value);
    else if (key === 'modelNames') value.forEach(name => target.modelNames.add(name));
    else if (key === 'modelRequests') for (const [name, count] of Object.entries(value)) target.modelRequests[name] = (target.modelRequests[name] || 0) + count;
    else if (key.endsWith('Min')) target[key] = Math.min(target[key] ?? Infinity, value);
    else if (key.endsWith('Max')) target[key] = Math.max(target[key] ?? -Infinity, value);
    else target[key] = (target[key] ?? 0) + value;
  }
}
function derived(row) {
  const { modelNames, latencySamples, ...result } = row;
  result.latencySamples = latencySamples;
  result.successRate = row.requests ? row.success / row.requests * 100 : null;
  const sorted = [...latencySamples].sort((a,b) => a[0]-b[0]);
  let count = 0;
  result.latencyP95 = null;
  for (const [duration, weight] of sorted) { count += weight; if (count >= row.success * .95) { result.latencyP95 = duration; break; } }
  result.models = modelNames.size;
  result.failureRate = row.requests ? row.failure / row.requests * 100 : null;
  result.latency = row.success ? row.duration / row.success : null;
  result.rpm = row.observedMinutes ? row.requests / row.observedMinutes : null;
  const tokens = row.total ?? row.metered ?? row.input;
  if (tokens !== undefined) {
    result.average = row.requests ? tokens / row.requests : null;
    result.tpm = row.observedMinutes ? tokens / row.observedMinutes : null;
  }
  if (row.input !== undefined) {
    result.inputMinute = row.observedMinutes ? row.input / row.observedMinutes : null;
    result.inputPerRequest = row.requests ? row.input / row.requests : null;
  }
  if (row.output !== undefined) {
    result.outputMinute = row.observedMinutes ? row.output / row.observedMinutes : null;
    result.outputPerRequest = row.requests ? row.output / row.requests : null;
  }
  if (row.cache !== undefined || row.cacheRead !== undefined) {
    result.cacheReadTotal = (row.cache ?? 0) + (row.cacheRead ?? 0);
    result.cacheReadMinute = row.observedMinutes ? result.cacheReadTotal / row.observedMinutes : null;
    if (row.cacheCreate !== undefined) result.cacheCreateMinute = row.observedMinutes ? row.cacheCreate / row.observedMinutes : null;
    if (row.cacheRead !== undefined) {
      result.explicitReadMinute = row.observedMinutes ? row.cacheRead / row.observedMinutes : null;
      result.explicitRate = row.input ? row.cacheRead / row.input * 100 : null;
    }
    if (row.cache !== undefined) result.cacheRate = row.input ? row.cache / row.input * 100 : null;
  }
  if (row.ttftDuration !== undefined) result.ttft = row.success ? row.ttftDuration / row.success : null;
  if (result.outputMinute !== undefined) result.outputSecond = result.outputMinute == null ? null : result.outputMinute / 60;
  return result;
}
export function selectedUsageTypes(groups, modelIds = null) {
  return usageModelGroups.filter(group => groups === null || groups.includes(group.id))
    .flatMap(group => group.types)
    .filter(type => modelIds === null || usageModels[type].some(id => modelIds.includes(id)));
}
function languageSeries(model, title) {
  const profile = languageMetering[model] ?? {};
  const tiers = profile.tiers ?? [];
  const shortTier = tier => tier.replace('0＜输入长度≤', '≤').replace('＜输入长度≤', '–');
  const byTier = (suffix, label) => tiers.map((tier, index) => ({ key: `tier${index}${suffix}`, label: shortTier(tier), fullLabel: displayLabel(tier, label) }));
  if (title === '输入 Token 数') {
    if (tiers.length) return byTier('Input', '输入');
    if (profile.cachedInput) return [{ key: 'uncachedInput', label: '缓存未命中输入' }, { key: 'cachedInput', label: '缓存命中输入' }];
  }
  if (title === '输出 Token 数') {
    if (tiers.length && profile.modes) return tiers.flatMap((tier, index) => [
      { key: `tier${index}ThinkingOutput`, label: displayLabel(shortTier(tier), '思考'), fullLabel: displayLabel(tier, '思考模式输出') },
      { key: `tier${index}PlainOutput`, label: displayLabel(shortTier(tier), '非思考'), fullLabel: displayLabel(tier, '非思考模式输出') },
    ]);
    if (tiers.length) return byTier('Output', '输出');
    if (profile.modes) return [{ key: 'thinkingModeOutput', label: '思考模式输出' }, { key: 'plainModeOutput', label: '非思考模式输出' }];
  }
  if (title === '读缓存总 Token 数' && tiers.length) return byTier(profile.cachedInput ? 'CachedInput' : 'Cache', profile.cachedInput ? '输入缓存命中' : '缓存读取');
  if (title === '写入缓存总 Token 数' && tiers.length) return byTier('Create', '显式缓存创建');
  if (title === '区间内命中显式缓存总 Token 数' && tiers.length) return byTier('Explicit', '显式缓存命中');
  return null;
}
export function selectedMeteringView(types, modelIds = null) {
  const tokenKeys = new Set();
  for (const type of types) {
    if (['文本模型', '视觉理解'].includes(type)) meteringView('文本模型').charts.forEach(([, [key]]) => tokenKeys.add(key));
    else if (type === '多模态模型') ['total', 'input', 'output', 'tpm', 'inputMinute', 'outputMinute', 'inputPerRequest', 'outputPerRequest'].forEach(key => tokenKeys.add(key));
    else if (['向量模型', '重排模型'].includes(type)) ['total', 'input', 'tpm', 'inputMinute', 'inputPerRequest'].forEach(key => tokenKeys.add(key));
    else if (type === '视频生成') ['total', 'tpm'].forEach(key => tokenKeys.add(key));
  }
  const extras = [['图片生成', 'images', '图片生成量'], ['语音识别', 'audio', '识别音频时长'], ['语音合成', 'characters', '合成字符数']].filter(([type]) => types.includes(type));
  const singleLanguageModel = types.length === 1 && types[0] === '文本模型' && modelIds?.length === 1 ? modelIds[0] : null;
  const profile = singleLanguageModel ? languageMetering[singleLanguageModel] ?? {} : null;
  const charts = meteringView('文本模型').charts.filter(([, [key]]) => tokenKeys.has(key)).filter(([, [key]]) => {
    if (!profile) return true;
    if (key === 'cacheReadTotal' && profile.cachedInput && !profile.tiers) return false;
    if (['cacheReadMinute', 'cacheReadTotal'].includes(key)) return !!profile.cache;
    if (['cacheCreateMinute', 'cacheCreate', 'explicitReadMinute', 'cacheRead'].includes(key)) return !!profile.explicit;
    return true;
  }).map(([title, keys, options]) => {
    if (!profile) return [title, keys, options];
    const series = languageSeries(singleLanguageModel, title);
    return series ? [title === '读缓存总 Token 数' && profile.cachedInput && profile.tiers ? '输入缓存命中 Token 数' : title, series.map(item => item.key), { series }] : [title, keys, options];
  });
  return { summary: tokenKeys.size ? ['total', 'input', 'output', 'average'] : extras.map(([, key]) => key), nonTokenSummary: extras.map(([, key]) => key), charts: [...charts, ...extras.map(([, key, title]) => [title, [key]])] };
}
export function usageNumber(value) {
  if (value === null || value === undefined) return '—';
  if (Math.abs(value) >= 1e9) return `${(value / 1e9).toFixed(2)} B`;
  if (Math.abs(value) >= 1e6) return `${(value / 1e6).toFixed(2)} M`;
  return value.toLocaleString('zh-CN', { maximumFractionDigits: 2 });
}
export function bucketLabel(time) {
  return new Date(time + 8 * 3600000).toISOString().slice(5, 16).replace('T', ' ');
}
export function usageCSV(data, view, billing, type) {
  const columns = [...new Set([...view.summary, ...view.charts.flatMap(([, keys, options]) => [...keys, ...Object.values(options?.variants ?? {}).flat()])])];
  const labels = Object.fromEntries(view.charts.flatMap(([, , options]) => options?.series?.map(({ key, label, fullLabel }) => [key, fullLabel ?? label]) ?? []));
  const quote = value => `"${String(value).replaceAll('"', '""')}"`;
  const perModel = data.types !== undefined;
  const models = [...new Set(data.buckets.flatMap(row => Object.keys(row.modelUsage || {})))];
  const rows = perModel ? data.buckets.flatMap(row => models.map(model => [billing, type, model, bucketLabel(row.time), ...columns.map(key => row.modelUsage?.[model]?.[key] ?? '')])) : data.buckets.map(row => [billing, type, bucketLabel(row.time), ...columns.map(key => row[key] ?? '')]);
  return '\ufeff' + [['计费来源', '模型类型', ...(perModel ? ['模型 ID'] : []), '时间（北京时间）', ...columns.map(key => `${labels[key] ?? fields[key]?.[0] ?? key}（${fields[key]?.[1] ?? 'Token'}）`)], ...rows].map(row => row.map(quote).join(',')).join('\n');
}

export const observationView = { summary: ['requests','successRate','failure','latency','latencyP95'], charts: [calls, ['失败率趋势',['failureRate']], ['响应时延',['latency','latencyP95'],{variants:{'平均 / P95':['latency','latencyP95'],最小:['latencyMin'],最大:['latencyMax']}}], ['请求速率',['rpm']], status] };
export function meteringView(type) {
  const view = usageViews[type];
  if (['文本模型', '视觉理解', '多模态模型', '向量模型', '重排模型'].includes(type)) {
    const charts = [
      ['总 Token 数', ['total']],
      ['输入 Token 数', ['input']],
      ['输出 Token 数', ['output']],
      ['每分钟总 Token 数（TPM）', ['tpm']],
      ['每分钟输入 Token 数（TPM）', ['inputMinute']],
      ['每分钟输出 Token 数（TPM）', ['outputMinute']],
      ['每分钟读缓存 Token 数', ['cacheReadMinute']],
      ['每分钟写入缓存 Token 数', ['cacheCreateMinute']],
      ['读缓存总 Token 数', ['cacheReadTotal']],
      ['写入缓存总 Token 数', ['cacheCreate']],
      ['每分钟读显式缓存 Token 数', ['explicitReadMinute']],
      ['区间内命中显式缓存总 Token 数', ['cacheRead']],
      ['平均输入 Token（TPR）', ['inputPerRequest']],
      ['平均输出 Token（TPR）', ['outputPerRequest']],
    ];
    const available = type === '文本模型' || type === '视觉理解' ? charts : charts.filter(([, [key]]) => type === '多模态模型' ? !key.toLowerCase().includes('cache') && !['explicitReadMinute'].includes(key) : ['input', 'inputMinute', 'inputPerRequest'].includes(key));
    return { summary: view.summary, charts: available };
  }
  const excluded = new Set(['响应时延','吞吐趋势','调用状态分布','首 Token 时延','输出吞吐']);
  return {summary:view.summary.filter(key => key !== 'latency'),charts:view.charts.filter(([title]) => !excluded.has(title)).map(([title,keys,options]) => title === '调用次数趋势' ? ['模型请求次数趋势',['requests']] : [title,keys,options])};
}

// Tenant charts aggregate the same scoped request facts as the backend and call logs.
export function tenantUsageTypes(category, task) {
  if(category==='视觉模型'&&task)return {'视觉理解':['multimodal'],'图片生成':['image'],'视频生成':['video']}[task] || [];
  return {'语言模型':['text'],'文本模型':['text'],'多模态理解':['multimodal'],'多模态模型':['multimodal'],'视觉模型':['image','video'],'语音模型':['audio'],'音频模型':['audio'],'向量模型':['embedding'],'排序模型':['rerank'],'重排模型':['rerank']}[category] || [];
}
export function tenantUsageData({records=[],models=[],start,end,minutes=60,now=new Date(),billing='全部',modelIds=null,apiKeyIds=null,apiKeyId=null,types=null}) {
  const begin=Date.parse(`${start}T00:00:00+08:00`),finish=Math.min(Date.parse(`${end}T00:00:00+08:00`)+86400000,now.getTime());
  if(!Number.isFinite(begin)||!Number.isFinite(finish)||finish<=begin||finish-begin>31*86400000)return {summary:derived(empty()),buckets:[]};
  const summary=empty(),buckets=new Map(),minuteTokens=new Map();
  for(let time=begin;time<finish;time+=minutes*60000){const bucket=empty();bucket.observedMinutes=(Math.min(time+minutes*60000,finish)-time)/60000;buckets.set(time,bucket);}
  summary.observedMinutes=(finish-begin)/60000;
  const seen=new Set();
  for(const row of records){const identity=row.requestId||row.id;if(seen.has(identity))continue;seen.add(identity);
    const time=Date.parse(row.createdAt),model=models.find(item=>item.id===row.modelId),code=row.publicModelId || model?.modelId || row.modelId;
    if(time<begin||time>=finish||!Number.isFinite(time)||billing!=='全部'&&(row.billingType||'按量付费')!==billing||modelIds!==null&&!modelIds.includes(code)&&!modelIds.includes(row.modelId)&&!modelIds.includes(model?.modelId)||apiKeyIds!==null&&!apiKeyIds.includes(row.keyId)||apiKeyId!==null&&apiKeyId!==row.keyId||types&&!types.includes(model?.type))continue;
    const ok=row.httpStatus>=200&&row.httpStatus<300,usage=row.usage||{},duration=Number.isFinite(row.durationMs)?row.durationMs/1000:null;
    const sample={pendingMetering:!Number.isFinite(usage.input)&&!Number.isFinite(usage.images)&&!Number.isFinite(usage.seconds)&&!Number.isFinite(usage.characters)?1:0,durationSamples:ok&&duration!==null?1:0,requests:1,success:ok?1:0,failure:ok?0:1,status2:ok?1:0,status4:row.httpStatus>=400&&row.httpStatus<500?1:0,status5:row.httpStatus>=500?1:0,statusOther:row.httpStatus<200||row.httpStatus>=300&&row.httpStatus<400?1:0,modelNames:new Set([code]),modelRequests:{[code]:1}};
    if(ok&&duration!==null)Object.assign(sample,{duration,latencyMin:duration,latencyMax:duration,latencySamples:[[duration,1]]});
    for(const [from,to] of [['input','input'],['output','output'],['cached','cache'],['cacheWrite','cacheCreate'],['characters','characters'],['images','images'],['seconds',model?.type==='audio'?'audio':'videoSeconds']])if(Number.isFinite(usage[from]))sample[to]=usage[from];
    if(Number.isFinite(sample.input)&&Number.isFinite(sample.output)){sample.total=sample.input+sample.output;const minute=Math.floor(time/60000);minuteTokens.set(minute,(minuteTokens.get(minute)||0)+sample.total);}
    if(Number.isFinite(row.ttftMs))sample.ttftDuration=row.ttftMs/1000;
    add(summary,sample);add(buckets.get(begin+Math.floor((time-begin)/(minutes*60000))*minutes*60000),sample);
  }
  const result=derived(summary);result.latency=summary.durationSamples?summary.duration/summary.durationSamples:null;if(result.pendingMetering)result.average=null;result.peakTpm=Math.max(0,...minuteTokens.values());return {summary:result,buckets:[...buckets].map(([time,row])=>({time,...derived(row)})),minuteTokens,availableUntil:finish};
}
