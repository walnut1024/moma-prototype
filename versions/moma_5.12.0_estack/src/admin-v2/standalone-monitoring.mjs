import { displayLabel } from '../display-label.mjs';
import { callObservations, observationTime, observationBuckets } from './call-observations.mjs';
import { deploymentCallTimeline, deploymentEndpointCalls } from './deployment-monitoring.js';
import { deploymentInstances } from './deployments.js';
import { resourceMetricHistory } from './ops-resources.js';
import { cacheAttachments, cacheInstances } from './ops-models.js';
import { monitoringDashboards } from './monitoring-layout.mjs';

const cachePage = 'ops-cache-acceleration';
const minute = 60000;
const matches = (value, filter) => !filter?.length || filter.includes(String(value));
const point = (value, unit) => Number.isFinite(value) || typeof value === 'string' && value ? { value, unit } : {};
const options = (rows, label = row => row.displayName || row.name, id = row => row.id) => rows.map(row => ({
  value: String(id(row)), label: label(row) || String(id(row)),
}));
const unique = list => [...new Set(list.filter(value => value != null && value !== ''))];
const choice = (key, label, optionList, multi = false) => ({ key, label, optionList, multi });
const average = values => {
  const measured = values.filter(Number.isFinite);
  return measured.length ? measured.reduce((sum, value) => sum + value, 0) / measured.length : null;
};
const total = values => {
  const measured = values.filter(Number.isFinite);
  return measured.length ? measured.reduce((sum, value) => sum + value, 0) : null;
};
const formatLabels = times => times.map(time => observationTime(time).slice(11, 16));

const cacheDemoSamples = {
  'cache-nanjing': [
    { at: '2026-11-26T18:25:00+08:00', worker: 'worker-nj-a-01', hit: 63.1, occupancy: 41, reads: 329.4, writes: 211.5 },
    { at: '2026-11-26T18:30:00+08:00', worker: 'worker-nj-a-01', hit: 66.4, occupancy: 43, reads: 349.2, writes: 202.8 },
    { at: '2026-11-26T18:35:00+08:00', worker: 'worker-nj-a-01', hit: 64.8, occupancy: 44, reads: 381.8, writes: 213 },
    { at: '2026-11-26T18:40:00+08:00', worker: 'worker-nj-a-02', hit: 65.2, occupancy: 37, reads: 317, writes: 205.2 },
  ],
  'cache-suzhou': [{ at: '2026-11-26T18:40:00+08:00', worker: 'external', hit: 69, occupancy: 62, reads: 403, writes: 277 }],
};

export const cacheMonitoringSamples = row => (row.metrics || cacheDemoSamples[row.id] || [])
  .filter(sample => Number.isFinite(Date.parse(sample.at)));

export function monitoringRoute(group, filters = {}) {
  const params = new URLSearchParams({ group });
  for (const [key, value] of Object.entries(filters)) if (value != null && value !== '') params.set(key, value);
  return 'ops-monitoring?' + params;
}

export function monitoringGroup(params) {
  const group = params.get('group');
  if (Object.hasOwn(monitoringDashboards, group)) return group;
  if (params.has('cacheId')) return 'cache';
  if (params.has('workerId') || params.has('gpuId')) return 'worker';
  return 'model';
}

export const monitoringFilters = params => Object.fromEntries([...new Set(params.keys())]
  .filter(key => key !== 'group')
  .map(key => [key, params.getAll(key).flatMap(value => value.split(',')).filter(Boolean)]));

export function monitoringInventory(group, state, source, filter, labelWithDetail = displayLabel) {
  const deployments = (state.deployments ?? []).filter(row => !row.retiredAt && (group !== 'pd' || row.roles));
  const nodes = source['ops-nodes'] ?? [];
  const gpu = source['ops-gpus'] ?? [];
  const caches = source[cachePage] ?? [];
  const topology = (state.clusters ?? []).filter(cluster => !cluster.retiredAt);
  const scoped = rows => rows.filter(row => matches(row.clusterId, filter.clusterId));
  const clusterChoice = choice('clusterId', '集群', options(topology));
  if (group === 'model' || group === 'pd') {
    const models = scoped(deployments);
    const visible = models.filter(row => matches(row.id, filter.deploymentId));
    const instances = deploymentInstances(visible, source);
    const allCalls = state.requests?.length && !filter.instanceId?.length && !filter.role?.length
      ? [...new Map(visible.flatMap(row => deploymentEndpointCalls(row, state)).map(row => [row.id, row])).values()] : [];
    const roleOptions = options(unique(instances.map(row => row.role)).map(id => ({
      id, name: { prefill: '预填充', decode: '解码', router: '路由' }[id] || id,
    })));
    const instanceScope = instances.filter(row => matches(row.id, filter.instanceId) && matches(row.role, filter.role));
    const scopedDeployments = filter.instanceId?.length
      ? visible.filter(row => instanceScope.some(instance => instance.deployment.id === row.id)) : visible;
    return {
      filterOptions: [clusterChoice, choice('deploymentId', '模型', options(models)), group === 'pd'
        ? choice('role', '角色', roleOptions, true) : choice('instanceId', '模型实例', options(instances))],
      deployments: scopedDeployments, instances: instanceScope, calls: allCalls,
      times: allCalls.map(row => row.at),
    };
  }
  if (group === 'worker') {
    const nodeOptions = scoped(nodes);
    const selectedNodes = nodeOptions.filter(row => matches(row.id, filter.workerId));
    const nodeIds = new Set(selectedNodes.map(row => row.id));
    const gpuOptions = scoped(gpu).filter(row => nodeIds.has(row.nodeId));
    const devices = gpuOptions.filter(row => matches(row.id, filter.gpuId) && matches(row.chipIndex, filter.gpuChip));
    const deviceNodeIds = new Set(devices.map(row => row.nodeId));
    const workers = filter.gpuId?.length || filter.gpuChip?.length ? selectedNodes.filter(row => deviceNodeIds.has(row.id)) : selectedNodes;
    const nodeNames = new Map(workers.map(row => [row.id, row.name]));
    const samples = [...workers.map(row => ({ label: row.name, readings: resourceMetricHistory(row) })),
      ...devices.map(row => ({ label: labelWithDetail(nodeNames.get(row.nodeId) || row.nodeId, row.index == null ? row.name : 'GPU ' + row.index), readings: resourceMetricHistory(row, true) }))];
    return {
      filterOptions: [clusterChoice, choice('workerId', '工作节点', options(nodeOptions), true),
        choice('gpuId', 'GPU 索引', options(gpuOptions, row => labelWithDetail(row.index == null ? row.name : 'GPU ' + row.index, selectedNodes.find(node => node.id === row.nodeId)?.name || row.nodeId)), true),
        choice('gpuChip', 'GPU 芯片索引', options(unique(gpuOptions.map(row => row.chipIndex)).map(id => ({ id, name: String(id) })), undefined), true)],
      workers, devices, samples, times: samples.flatMap(row => [...row.readings.keys()]),
    };
  }
  if (group === 'cache') {
    const services = scoped(caches);
    const visible = services.filter(row => matches(row.id, filter.cacheId));
    const records = { ...source, deployments };
    const workers = new Map(visible.flatMap(row => cacheInstances(row, records)).map(row => [row.id, row]));
    const attached = new Map(visible.flatMap(row => cacheAttachments(row, records)).map(row => [row.id, row]));
    const samples = visible.filter(row => !filter.attachedModel?.length || cacheAttachments(row, records).some(deployment =>
      matches(deployment.id, filter.attachedModel))).flatMap(row => {
      const byWorker = new Map();
      for (const sample of cacheMonitoringSamples(row)) {
        if (!matches(sample.worker, filter.workerId)) continue;
        if (!byWorker.has(sample.worker)) byWorker.set(sample.worker, new Map());
        byWorker.get(sample.worker).set(Date.parse(sample.at), sample);
      }
      return [...byWorker].map(([id, readings]) => ({ label: labelWithDetail(row.name, workers.get(id)?.name || id), readings }));
    });
    return {
      filterOptions: [clusterChoice, choice('cacheId', '缓存服务', options(services)),
        choice('workerId', '工作节点', options([...workers.values()]), true),
        choice('attachedModel', '关联模型', options([...attached.values()]), true)],
      samples, times: samples.flatMap(row => [...row.readings.keys()]),
    };
  }
  const { requests, attempts } = callObservations(state);
  if (group === 'higress') {
    return {
      filterOptions: [choice('gateway', '网关', [])],
      requests, attempts, times: [...requests, ...attempts].map(row => row.at),
    };
  }
  const filterOptions = [
    choice('aiModel', 'AI 模型', observationChoices(attempts, 'model', 'modelName'), true),
    choice('aiRoute', 'AI 路由', observationChoices(attempts, 'projectRouteId', 'projectRouteId'), true),
    choice('aiConsumer', 'AI 消费方', observationChoices(attempts, 'tenant', 'tenantName'), true),
    choice('aiCluster', 'AI 集群', observationChoices(attempts, 'endpoint', 'endpointName'), true),
  ];
  const calls = attempts.filter(row => row.endpoint && matches(row.model, filter.aiModel) &&
    matches(row.projectRouteId, filter.aiRoute) && matches(row.tenant, filter.aiConsumer) && matches(row.endpoint, filter.aiCluster));
  return { filterOptions, calls, times: calls.map(row => row.at) };
}

function observationChoices(rows, key, label) {
  return [...new Map(rows.filter(row => row[key]).map(row => [row[key], { value: row[key], label: row[label] || row[key] }])).values()];
}

function seriesMetric(samples, range, key, unit, convert = value => value) {
  const [start, end] = range;
  const times = unique(samples.flatMap(row => [...row.readings.keys()]).filter(time => start <= time && time <= end)).sort((a, b) => a - b);
  const series = samples.map(({ label, readings }) => ({ label, values: times.map(at => {
    const sample = readings.get(at);
    return sample ? convert(sample[key], sample) ?? null : null;
  }) })).filter(row => row.values.some(Number.isFinite));
  const latest = series.map(row => row.values.findLast(Number.isFinite));
  return { labels: formatLabels(times), series, unit, average: average(latest), total: total(latest) };
}

function callMetric(rows, range, unit, value, seriesKey, seriesName = seriesKey) {
  const [start, end] = range;
  const list = rows.filter(row => start <= row.at && row.at <= end);
  const buckets = list.length ? observationBuckets(list, { start, end: end + 1 }, end - start <= 7200000 ? 'minute' : 'hour') : [];
  const series = seriesKey ? observationChoices(list, seriesKey, seriesName) : [{ label: '合计' }];
  return { labels: buckets.map(bucket => observationTime(bucket.start).slice(11, 16)), unit, series: series.map(({ value: id, label }) => ({
    label, values: buckets.map(bucket => {
      const current = id == null ? bucket.rows : bucket.rows.filter(row => row[seriesKey] === id);
      return current.length ? value(current, (bucket.end - bucket.start) / minute) : null;
    }),
  })) };
}

export function monitoringPanelData(group, inventory, range) {
  const within = rows => rows.filter(row => range[0] <= row.at && row.at <= range[1]);
  if (group === 'model' || group === 'pd') {
    const { deployments, instances, calls } = inventory;
    const uniqueValue = key => {
      const values = unique(deployments.map(row => row[key]));
      return values.length === 1 ? values[0] : undefined;
    };
    const ready = instances.length ? instances.filter(row => row.state === 'running').length : total(deployments.map(row => row.readyReplicas));
    const missing = instances.length ? instances.length - ready : total(deployments.map(row =>
      Number.isFinite(row.replicas) && Number.isFinite(row.readyReplicas) ? Math.max(0, row.replicas - row.readyReplicas) : null));
    const timeline = deploymentCallTimeline(calls, ...range, ['avg', 'p50', 'p95', 'p99']);
    const timelineChart = key => {
      const chart = timeline.charts.find(panel => panel.key === key);
      return chart ? { ...chart, labels: timeline.labels } : {};
    };
    const rpm = callMetric(calls, range, 'req/min', (rows, time) => rows.length / time);
    const throughput = callMetric(calls, range, 'Token/s', (rows, time) => {
      const count = total(rows.map(row => row.output));
      return count == null ? null : count / (time * 60);
    });
    return {
      'Desired Instances': point(instances.length ? instances.length : deployments.length ? total(deployments.map(row => row.replicas)) : null),
      'Running Instances': point(ready), 'Unready Instances': point(missing),
      Runtime: point(uniqueValue('backend')), Model: point(uniqueValue('modelName') || uniqueValue('name')),
      'Model Source Name': point(uniqueValue('repository') || uniqueValue('weightPath')),
      'Model Source': point(uniqueValue('source')), 'Instances Ready': point(ready), 'Instances Missing': point(missing),
      'Requests per Minute': point(within(calls).length ? within(calls).length * minute / (range[1] - range[0]) : null, 'req/min'),
      'Total Requests per Minute': rpm, 'Request Rate (per minute)': rpm,
      'Model Token Generation Throughput': throughput, 'Generation Tokens Throughput': throughput, 'Token Throughput': timelineChart('tokens'),
      'End-to-End Request Latency': timelineChart('duration'), 'End-to-End Request Latency (client-visible)': timelineChart('duration'),
      'Time To First Token Latency': timelineChart('ttft'),
      'Request Status': callMetric(calls, range, '次', rows => rows.length, 'outcome'),
      'Prompt Tokens Throughput': callMetric(calls, range, 'Token/s', (rows, time) => {
        const count = total(rows.map(row => row.input));
        return count == null ? null : count / (time * 60);
      }),
      'Assigned Devices': { rows: instances.flatMap(row => row.devices.map(device => ({ name: row.name, value: device.name }))), columns: ['模型实例', '设备'] },
    };
  }
  if (group === 'worker') {
    const { samples, workers, devices } = inventory;
    const metric = (key, unit, convert) => seriesMetric(samples, range, key, unit, convert);
    const usage = metric('utilization', '%');
    const vram = metric('vramUsed', '%', (used, row) => Number.isFinite(used) && row.vram > 0 ? used / row.vram * 100 : null);
    const heat = metric('temperature', '°C');
    const power = metric('power', 'W');
    return {
      Summary: { rows: workers.length || devices.length ? [{ name: '工作节点总数', value: workers.length }, { name: 'GPU 总数', value: devices.length }] : [] },
      'Average GPU Utilization': point(usage.average, '%'), 'Average VRAM Utilization': point(vram.average, '%'),
      'Average GPU Temperature': point(heat.average, '°C'), 'Average GPU Power': point(power.average, 'W'),
      'VRAM Size': point(total(devices.map(row => row.vram)), 'GiB'), 'Memory Size': point(total(workers.map(row => row.memoryGiB)), 'GiB'),
      'CPU Cores': point(total(workers.map(row => row.cpuCores))),
      GPUs: { rows: devices.map(row => ({ name: row.name, value: workers.find(worker => worker.id === row.nodeId)?.name || row.nodeId })), columns: ['GPU', '工作节点'] },
      'GPU Utilization': usage, 'VRAM Utilization': vram, 'CPU Utilization': metric('cpu', '%'),
      'System Memory Usage': metric('memoryUsedGiB', 'GiB'), 'GPU Mem Usage': metric('vramUsed', 'GiB'), 'GPU Temperature': heat,
      'GPU Power Usage': power,
    };
  }
  if (group === 'cache') {
    const metric = (key, unit, convert) => seriesMetric(inventory.samples, range, key, unit, convert);
    const hit = metric('hit', '%'), occupancy = metric('occupancy', '%'), l1 = metric('l1Usage', 'GiB'), l2 = metric('l2Usage', 'GiB');
    const reads = metric('reads', 'MiB/s'), writes = metric('writes', 'MiB/s');
    return {
      'Hit Rate': { ...hit, ...point(hit.average, '%') }, 'L1 Usage Ratio': { ...occupancy, ...point(occupancy.average, '%') },
      'L1 Memory Usage': { ...l1, ...point(l1.total, 'GiB') }, 'L2 Usage': { ...l2, ...point(l2.total, 'GiB') },
      'Lookup Token Throughput': metric('lookups', 'Token/s'),
      'Transfer Throughput': { labels: reads.labels, unit: 'MiB/s',
        series: [...reads.series.map(row => ({ ...row, label: '读取 ' + row.label })), ...writes.series.map(row => ({ ...row, label: '写入 ' + row.label }))] },
    };
  }
  if (group === 'higress') {
    const { requests, attempts } = inventory;
    const downstream = within(requests), upstream = within(attempts);
    const non5xx = rows => {
      const statuses = rows.map(row => row.status).filter(status => Number.isFinite(status) && status >= 100);
      return statuses.length ? statuses.filter(status => status < 500 || status >= 600).length * 100 / statuses.length : null;
    };
    return {
      'Downstream Request Volume': point(downstream.length || null, '次'),
      'Upstream Request Volume': point(upstream.length || null, '次'),
      'Downstream Success Rate (non-5xx responses)': point(non5xx(downstream), '%'),
      'Upstream Success Rate (non-5xx responses)': point(non5xx(upstream), '%'),
      'Downstream Request Duration': callMetric(requests, range, 'ms', rows => average(rows.map(row => row.duration))),
      'Upstream Request Duration': callMetric(attempts, range, 'ms', rows => average(rows.map(row => row.duration))),
    };
  }
  const calls = within(inventory.calls);
  const endpoints = observationChoices(calls, 'endpoint', 'endpointName');
  const grouped = Map.groupBy(calls, row => row.endpoint);
  const rows = endpoints.map(({ value: id, label }) => ({ name: label, value: grouped.get(id).length }));
  const counts = rows.map(row => row.value);
  return {
    'Request Rate by Endpoint (ai_cluster)': callMetric(calls, range, 'req/s', (entries, time) => entries.length / (time * 60), 'endpoint', 'endpointName'),
    'Avg Duration by Endpoint': callMetric(calls, range, 'ms', entries => average(entries.map(row => row.duration)), 'endpoint', 'endpointName'),
    'Request Share by Endpoint': { rows }, 'Current Load by Endpoint': { rows, unit: '次' },
    'Active Endpoints': point(endpoints.length || null), 'Balance Ratio (max/min)': point(counts.length ? Math.max(...counts) / Math.min(...counts) : null),
    'Per-Endpoint Totals': { rows, columns: ['端点', '请求次数'] },
  };
}
