import { displayLabel } from '../display-label.mjs';
import { displayBaseUrl } from './channel-health-catalogue.mjs';
import { attemptsForMetric, observationFilters, observationGroups, observationKey, observationTime, observationWindow, filterObservations } from './call-observations.mjs';
import { percentile } from './observability.js';

const minuteMs = 60_000;
const dayMs = 86_400_000;
const sampleStep = 15 * minuteMs;
const sampleUpstreams = new Set([
  ['provider-moma', 'showcase-channel-moma-self', 'glm-5.3'],
  ['provider-moma', 'showcase-channel-moma-self', 'deepseek-v4-flash-0731'],
  ['provider-moma', 'showcase-channel-moma-resale', 'glm-5.3'],
  ['provider-moma', 'showcase-channel-moma-resale', 'deepseek-v4-flash-0731'],
  ['provider-deepseek-official', 'showcase-channel-deepseek-official', 'deepseek-v4-flash-0731'],
  ['provider-zhipu-direct', 'showcase-channel-zhipu-official', 'glm-5.3'],
  ['provider-kimi-official', 'supplier-review-CH-301', 'kimi-k2'],
  ['provider-ark-official', 'supplier-review-CH-201', 'doubao-pro'],
  ['provider-ark-official', 'supplier-review-CH-201', 'doubao-seed'],
  ['provider-ark-official', 'supplier-review-CH-202', 'doubao-pro'],
  ['provider-ark-official', 'supplier-review-CH-203', 'doubao-pro'],
].map(parts => JSON.stringify(parts)));
const sampleCatalogue = [
  ['moma', '移动云 MoMA', '自营对话', 'moma-chat.example.invalid/v1', 'glm-5.3'],
  ['deepseek', 'DeepSeek', '华北推理', 'deepseek-chat.example.invalid/v1', 'deepseek-v4-flash-0731'],
  ['ark', '火山方舟', '北京 Chat Completions', 'ark-beijing.example.invalid/api/v3', 'doubao-seed-1-6-250615'],
  ['moonshot', '月之暗面 Kimi', '对话模型', 'kimi-chat.example.invalid/v1', 'kimi-k2.6'],
].map(([slug, providerName, purpose, address, upstreamModelId]) => {
  const provider = 'channel-health-example-provider-' + slug;
  const channel = 'channel-health-example-channel-' + slug;
  return { provider, providerName, channel, channelName:providerName + ' - ' + purpose,
    endpoint:channel, upstreamModelId, callId:upstreamModelId, channelModel:JSON.stringify([provider, channel, upstreamModelId]),
    baseUrl:'https://' + address, exampleConnection:true, enabled:true };
});
export const availabilityDefinition = '最近3天内服务成功响应请求的平均比例。';

export function channelHealthObservationFilters(params) {
  const { tenant: _tenant, project: _project, purpose: _purpose, ...filters } = observationFilters(params, '24h');
  return filters;
}

const successPercent = ({ success, count }) => count ? success * 100 / count : null;

// Keep the entire rolling availability window on one source per group.
export function channelHealthSampleObservations(sourceCatalogue, recordedAttempts, window, now = Date.now()) {
  const catalogue = sourceCatalogue.filter(row => !row.exampleConnection);
  const sampleGroups = new Set();
  const recentStart = now - 3 * dayMs;
  if (!window || window.end <= Math.max(window.start, recentStart) || window.start >= now) {
    return { catalogue, attempts:recordedAttempts, sampleGroups };
  }
  const observed = new Set(recordedAttempts.filter(({ at }) =>
    (at >= window.start && at < window.end) || (at >= recentStart && at < now)).map(row => row.channelModel));
  const known = catalogue.filter(({ channelModel }) => sampleUpstreams.has(channelModel) && !observed.has(channelModel));
  const examples = !known.length && !observed.size ? sampleCatalogue : [];
  const samples = [];
  for (const { channelModel, provider, providerName, channel, channelName, endpoint, upstreamModelId, callId } of [...known, ...examples]) {
    if (sampleGroups.has(channelModel)) continue;
    sampleGroups.add(channelModel);
    const seed = Array.from(channelModel).reduce((sum, letter) => (Math.imul(sum, 31) + letter.codePointAt(0)) >>> 0, 0);
    const identity = { provider, providerName, channel, channelName, endpoint, upstreamModelId, channelModel, callId,
      channelModelName:displayLabel(channelName, upstreamModelId), source:'模拟观测', modelType:'text', tokenMeter:true };
    for (let slot = Math.ceil(recentStart / sampleStep); slot * sampleStep < now; slot++) {
      const time = slot * sampleStep;
      const busyMinute = slot % 4 === seed % 4;
      const count = busyMinute ? 10 + seed % 5 : 1;
      const degraded = busyMinute && seed % 3 === 0 && Math.floor(slot / 4) % 31 === seed % 31;
      for (let index = 0; index < count; index++) {
        const at = time + index * 2700;
        if (at >= now) break;
        const variation = slot * 37 + index * 19 + seed;
        const failed = (degraded && index < Math.ceil(count / 3)) || variation % (89 + seed % 47) === 0;
        const timeout = failed && variation % 2 === 0;
        const input = failed ? null : 430 + variation % 2520;
        const output = failed ? null : 55 + variation * 29 % 370;
        const cached = failed ? null : Math.floor(input * (22 + seed % 20 + variation % 27) / 100);
        const ttft = failed ? null : 185 + seed % 230 + variation * 7 % 320;
        const generationDuration = failed ? null : Math.round(output * 1000 / (42 + seed % 62 + variation % 33));
        samples.push({ ...identity, id:JSON.stringify(['channel-health-example', channelModel, slot, index]), at,
          outcome:failed ? 'failed' : 'success', status:failed ? timeout ? 504 : 503 : 200,
          code:failed ? timeout ? 'upstream_timeout' : 'upstream_unavailable' : null, timeout,
          input, output, cached, ttft, generationDuration });
      }
    }
  }
  return { catalogue:examples.length ? [...catalogue, ...examples] : catalogue,
    attempts:samples.length ? [...recordedAttempts, ...samples] : recordedAttempts, sampleGroups };
}

export function channelHealthPerformance(rows) {
  const cacheSamples = rows.filter(row => row.input > 0 && Number.isFinite(row.cached));
  const input = cacheSamples.reduce((total, row) => total + row.input, 0);
  const cached = cacheSamples.reduce((total, row) => total + row.cached, 0);
  return {
    ttft: percentile(attemptsForMetric(rows, 'ttft').map(row => row.ttft), 0.5),
    otps: percentile(attemptsForMetric(rows, 'otps').map(row => row.output * 1000 / row.generationDuration), 0.5),
    cacheRate: input ? cached * 100 / input : null,
  };
}

function availabilityByChannel(attempts, filters, now) {
  const start = now - 3 * dayMs;
  const healthStart = observationWindow({ period: 'today' }, now).start - 2 * dayMs;
  const groups = observationGroups(filterObservations(attempts, filters, { start, end: now }), 'channelModel');
  return new Map(groups.map(({ id, rows }) => {
    const minutes = new Map();
    const periods = Array.from({ length: 3 }, (_, index) => ({
      label: observationTime(start + index * dayMs).slice(5, 16) + ' 至 ' + observationTime(start + (index + 1) * dayMs).slice(5, 16),
      success: 0, count: 0,
    }));
    let hasHealthObservations = false;
    for (const row of rows) {
      if (row.outcome === 'success' || row.outcome === 'failed') {
        const period = periods[Math.floor((row.at - start) / dayMs)];
        period.count++;
        if (row.outcome === 'success') period.success++;
      }
      if (row.at < healthStart) continue;
      hasHealthObservations = true;
      if ((row.status >= 400 && row.status < 500) ||
          row.code === 'upstream_rate_limit' ||
          (row.outcome !== 'success' && row.outcome !== 'failed')) continue;
      const minute = Math.floor(row.at / minuteMs);
      const bucket = minutes.get(minute) ?? { total: 0, success: 0 };
      bucket.total++;
      if (row.outcome === 'success') bucket.success++;
      minutes.set(minute, bucket);
    }
    let eligible = 0, healthy = 0;
    for (const bucket of minutes.values()) {
      if (bucket.total < 10) continue;
      eligible++;
      if (bucket.success / bucket.total >= 0.8) healthy++;
    }
    const totals = periods.reduce((total, period) => ({ success: total.success + period.success, count: total.count + period.count }),
      { success: 0, count: 0 });
    const health = !hasHealthObservations ? '暂无观测' : !eligible ? '样本不足' : healthy === eligible ? '健康' : '异常';
    return [id, { available: successPercent(totals), health,
      periods: periods.map(period => ({ ...period, rate: successPercent(period) })) }];
  }));
}

export function channelHealthRows(catalogue, groups, filters, attempts, now = Date.now()) {
  const availability = availabilityByChannel(attempts, filters, now);
  const rows = new Map(groups.map(group => [group.id, { ...group.rows[0], id: group.id, attempts: group.rows }]));
  for (const item of catalogue) {
    if (filters.supply && !filters.supply.some(([provider, channel]) =>
      (provider === null || provider === item.provider) && (channel === null || channel === item.channel))) continue;
    if (['upstreamModelId', 'endpoint'].some(key => filters[key] && !filters[key].includes(observationKey(item, key)))) continue;
    const row = rows.get(item.channelModel);
    rows.set(item.channelModel, { ...item, id: item.channelModel, attempts: row?.attempts ?? [],
      costs: item.cost ? [...(row?.costs ?? []), item.cost] : undefined, enabled: item.enabled || row?.enabled === true });
  }
  return [...rows.values()].map(row => {
    const uptime = availability.get(row.id);
    return { ...row, ...channelHealthPerformance(row.attempts), count: row.attempts.length,
      baseUrl: row.baseUrl || displayBaseUrl(row.endpointBaseUrl), health: uptime?.health ?? '暂无观测', uptime,
      enabledLabel: row.enabled == null ? null : row.enabled ? '已启用' : '已停用' };
  }).sort((a, b) => Number(Boolean(a.exampleConnection)) - Number(Boolean(b.exampleConnection)) ||
    Number(b.health === '异常') - Number(a.health === '异常') || b.count - a.count);
}
