import { useEffect, useMemo, useRef, useState } from 'react';
import { Activity, Box, ChevronDown, Clock, Layers, Link, RotateCw, Server, Shuffle } from 'lucide-react';
import AdminPageHeading from './AdminPageHeading.jsx';
import { useChannelText, useDisplayLabel } from './channel-language';
import { Button, Card, Select, Tabs } from './xa24/HaloUI.jsx';
import { DonutChart, HorizontalBarChart, TimeSeriesChart } from '../components/AnalyticsCharts.jsx';
import { MonitoringRangeSummary, MonitoringTimeRange, formatMonitoringTime } from './MonitoringTimeRange.jsx';
import { INFRASTRUCTURE_STORAGE, readInfrastructure } from './infrastructure-state.js';
import { resourceScopeFromParams } from './ops-resources.js';
import { monitoringDashboards } from './monitoring-layout.mjs';
import { monitoringFilters, monitoringGroup, monitoringInventory, monitoringPanelData, monitoringRoute } from './standalone-monitoring.mjs';
import artwork from './xa29-artwork/inference-monitoring.png';
import './standalone-monitoring.css';

const tabIcons = { model: Box, pd: Shuffle, worker: Server, cache: Layers, higress: Link, 'higress-ai': Activity };
const numeric = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2 });
const showValue = (value, unit) => value == null ? '—' : `${typeof value === 'number' ? numeric.format(value) : value}${unit ? ' ' + unit : ''}`;
const textTiles = { Model: 'model', 'Model Source Name': 'source-name', 'Model Source': 'source' };
const signedTiles = { 'Running Instances': 'positive', 'Unready Instances': 'negative', Runtime: 'runtime' };
const refreshChoices = [{ value: 'off', label: '关闭' }, { value: '30000', label: '30s' }, { value: '60000', label: '1m' }];

function loadSavedSource() {
  try { return { source: readInfrastructure(), error: false }; }
  catch { return { source: {}, error: true }; }
}

export default function StandaloneMonitoring({ state, params, onNavigate, refresh, infrastructure }) {
  const group = monitoringGroup(params);
  const t = useChannelText();
  const board = monitoringDashboards[group];
  return <div className="xa24-page standalone-monitoring">
    <AdminPageHeading title={t('监控', 'Monitoring')} description={t('查看推理、算力和缓存服务的运行指标。', 'View inference, compute and cache service metrics.')}
      artwork={artwork} className="xa24-entry-header"/>
    <Card className="xa24-page-card monitoring-area" padding={0}>
      <div className="monitoring-body">
      <Tabs className="monitoring-tabs" activeKey={group} aria-label={t('监控分组', 'Monitoring groups')}
        onChange={next => onNavigate(monitoringRoute(next))}>
        {Object.entries(monitoringDashboards).map(([id, entry]) => {
          const Icon = tabIcons[id];
          const count = entry.sections.reduce((total, section) => total + section.panels.length, 0);
          return <Tabs.TabPane key={id} itemKey={id} tab={<span className="xa24-tab-label"><Icon size={16} aria-hidden="true"/>{t(entry.label, entry.english)} ({count})</span>}/>;
        })}
      </Tabs>
      <MonitoringDashboard key={group + ':' + params.toString()} {...{ group, board, state, params, refresh, infrastructure }}/>
      </div>
    </Card>
  </div>;
}

function MonitoringDashboard({ group, board, state, params, refresh, infrastructure }) {
  const labelWithDetail = useDisplayLabel();
  const t = useChannelText();
  const [saved, setSaved] = useState(loadSavedSource);
  const [filters, setFilters] = useState(() => {
    const selected = monitoringFilters(params);
    if (group !== 'model' || params.size > 1) return selected;
    const rows = (state.deployments ?? []).filter(row => !row.retiredAt);
    const current = rows.find(row => row.status === '运行中') || rows[0];
    return current ? { ...selected, deploymentId: [current.id] } : selected;
  });
  const [collapsed, setCollapsed] = useState({});
  const [initialScope] = useState(() => resourceScopeFromParams(params));
  const [period, setPeriod] = useState(initialScope.period ?? board.range * 60000);
  const [range, setRange] = useState(initialScope.range ?? null);
  const [frequency, setFrequency] = useState('30000');
  const [status, setStatus] = useState({ busy: false, error: false });
  const inFlight = useRef(false);
  const reloadRef = useRef(null);
  const source = infrastructure ?? saved.source;
  const standalone = group === 'higress' || group === 'higress-ai';
  const inventory = useMemo(() => monitoringInventory(group, state, source, filters, labelWithDetail), [group, state, source, filters, labelWithDetail]);
  const latest = inventory.times.filter(Number.isFinite).reduce((last, at) => Math.max(last ?? at, at), null);
  const end = range?.[1] ?? latest ?? Date.now();
  const start = range?.[0] ?? end - period;
  const data = useMemo(() => monitoringPanelData(group, inventory, [start, end]), [group, inventory, start, end]);
  const dateScope = { range, period, setRange, choosePeriod: value => { setRange(null); setPeriod(value); } };
  const count = board.sections.reduce((total, section) => total + section.panels.length, 0);

  useEffect(() => {
    const sync = event => {
      if (event.key === INFRASTRUCTURE_STORAGE || event.key == null) setSaved(loadSavedSource());
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  const reload = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setStatus({ busy: true, error: false });
    try {
      if (!infrastructure) {
        const restored = loadSavedSource();
        if (restored.error) throw Error();
        setSaved(restored);
      }
      await refresh?.();
      setStatus({ busy: false, error: false });
    } catch {
      setStatus({ busy: false, error: true });
    } finally {
      inFlight.current = false;
    }
  };
  reloadRef.current = reload;
  useEffect(() => {
    if (frequency === 'off') return;
    const timer = window.setInterval(() => reloadRef.current(), Number(frequency));
    return () => window.clearInterval(timer);
  }, [frequency]);

  const change = (key, value) => {
    const next = { ...filters, [key]: Array.isArray(value) ? value : value ? [value] : [] };
    const nextInventory = monitoringInventory(group, state, source, next, labelWithDetail);
    for (const field of nextInventory.filterOptions) {
      const allowed = new Set(field.optionList.map(option => option.value));
      next[field.key] = next[field.key]?.filter(item => allowed.has(item));
    }
    setFilters(next);
    setRange(null);
  };

  return <div className={`monitoring-board${standalone ? ' monitoring-board-native' : ''}`} data-monitoring-page
    data-active-group={group} tabIndex={0} aria-label={t(board.label, board.english)}>
    <div className="monitoring-toolbar">
      {!standalone && <div className="monitoring-source"><span>{t('数据源', 'Data source')}</span>
        <span>{t('监控样本', 'Monitoring samples')}<ChevronDown size={12} aria-hidden="true"/></span></div>}
      {inventory.filterOptions.map(({ key, label, optionList, multi }) => <div className="monitoring-filter" key={key}>
        <span aria-hidden="true">{t(label)}</span>
        <Select className="monitoring-filter-select" aria-label={t(label)} size="small"
          value={multi ? filters[key] || [] : filters[key]?.[0] || ''} multiple={multi} filter={optionList.length > 8}
          placeholder={t('全部', 'All')} optionList={multi ? optionList : [{ value: '', label: t('全部', 'All') }, ...optionList]}
          showClear={multi} disabled={!optionList.length} transfer maxTagCount={1}
          onChange={value => change(key, value)}/>
      </div>)}
      {group === 'pd' && <div className="monitoring-source"><span>{t('请求计数角色', 'Counted role')}</span>
        <span title={t('未采集请求所属的角色。', 'Request roles were not recorded.')}>{t('未采集', 'Unavailable')}</span></div>}
      <div className="monitoring-time-controls">
        <Clock size={16} aria-hidden="true"/>
        <MonitoringTimeRange scope={dateScope}/>
        <div className="monitoring-refresh">
          <Button loading={status.busy} icon={<RotateCw size={16} aria-hidden="true"/>} onClick={reload}>{t('刷新', 'Refresh')}</Button>
          <Select className="monitoring-frequency" size="small" aria-label={t('自动刷新间隔', 'Auto-refresh interval')}
            value={frequency} optionList={refreshChoices} onChange={setFrequency} transfer/>
        </div>
      </div>
    </div>
    <div className="monitoring-note" role="status">
      {standalone && <span>{labelWithDetail(t(board.label, board.english), `${count} ${t('个面板', 'panels')}`)} / {t('监控样本', 'Monitoring samples')}</span>}
      <MonitoringRangeSummary range={range}/>
      {!range && latest != null && <span>{t('数据截至', 'Data through')} {formatMonitoringTime(latest)}</span>}
      {(status.error || !infrastructure && saved.error) && <span className="monitoring-error">{t('读取监控数据失败，请重试。', 'Unable to load telemetry. Try again.')}</span>}
    </div>
    {board.sections.map(section => {
      const hidden = collapsed[section.title] === true;
      return <section className="monitoring-section" key={section.title}>
        {section.title && <button type="button" className="monitoring-section-toggle" aria-expanded={!hidden}
          onClick={() => setCollapsed(current => ({ ...current, [section.title]: !hidden }))}>
          <ChevronDown size={12} aria-hidden="true"/>{t(section.label, section.title)}
        </button>}
        {!hidden && <div className="monitoring-panels">
          {section.panels.map((panel, index) => <MonitoringPanel key={panel.title + index}
            panel={panel} metric={data[panel.title]} group={group} section={section.title}/>)}
        </div>}
      </section>;
    })}
  </div>;
}

function MonitoringPanel({ panel, metric, group, section }) {
  const t = useChannelText();
  const title = t(panel.label, panel.title);
  const textTile = typeof metric?.value === 'string' && textTiles[panel.title];
  const style = group === 'model' && section === 'Summary' ? {
    '--monitor-span': { Model: 12, 'Model Source Name': 8, 'Model Source': 4 }[panel.title] ?? 4,
  } : undefined;
  let content = <p className="monitoring-no-data">{t('暂无数据', 'No data')}</p>;
  if ((panel.type === 'stat' || panel.type === 'gauge') && metric?.value != null) {
    content = <div className="monitoring-value" data-tone={textTile || signedTiles[panel.title]}>{showValue(metric.value, metric.unit)}</div>;
  } else if (metric?.rows?.length && (panel.type === 'table' || panel.type === 'stat')) {
    content = <table className="monitoring-table"><thead><tr>{(metric.columns || ['指标', '数值']).map(label => <th key={label} scope="col">{t(label)}</th>)}</tr></thead>
      <tbody>{metric.rows.map((row, index) => <tr key={row.name + index}><td>{row.name}</td><td>{showValue(row.value)}</td></tr>)}</tbody></table>;
  } else if (metric?.rows?.length && panel.type === 'piechart') {
    content = <DonutChart label={title} rows={metric.rows.map(row => ({ label: row.name, value: row.value }))} height={165} showData={false}/>;
  } else if (metric?.rows?.length && ['bargauge', 'barchart'].includes(panel.type)) {
    content = <HorizontalBarChart label={title} rows={metric.rows} unit={metric.unit} height={165} showData={false}/>;
  } else if (metric?.series?.some(row => row.values.some(Number.isFinite)) && ['timeseries', 'graph'].includes(panel.type)) {
    content = <TimeSeriesChart label={title} labels={metric.labels} series={metric.series} unit={metric.unit} height={178} compact showData={false}/>;
  }
  return <article className="monitoring-panel" data-kind={panel.type}
    data-context-tile={textTiles[panel.title] && group === 'model' && section === 'Summary' ? 'true' : undefined}
    style={style}>
    <h3>{title}</h3>
    {content}
  </article>;
}
