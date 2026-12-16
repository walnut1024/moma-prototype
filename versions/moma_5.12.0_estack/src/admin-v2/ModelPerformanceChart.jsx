import { useMemo, useState } from 'react';
import { Activity, ChartNoAxesCombined, ChartNoAxesColumn, CircleDot, Clock, Layers } from 'lucide-react';
import { IconMaximize } from './xa24/HaloIcons.jsx';
import { Button } from './xa24/HaloUI.jsx';
import { LegendScrollComponent } from 'echarts/components';
import { use } from 'echarts/core';
import { Chart } from '../components/AnalyticsCharts';
import TableFieldHelp from '../components/TableFieldHelp';
import { AdminModal } from './AdminOverlay';
import { formatMetric } from './model-performance-charts';
import Xa28ChartIcon from './Xa28ChartIcon';
import noChartArtwork from './xa28-artwork/noChart.png';

use(LegendScrollComponent);

const summaryLabels = ['平均', '最高', '最低'];
const chartIcons = {
  calls: ChartNoAxesCombined, tokenVolume: Layers, rpm: Activity, tpm: Layers,
  outcomes: CircleDot, tokenSplit: CircleDot, histogram: ChartNoAxesColumn,
  ttft: Clock, tpot: Clock, e2e: Clock, cacheHit: ChartNoAxesCombined, otps: Activity, timeout: Clock,
};
const designerChartIcons = {
  calls: 'trend', tokenVolume: 'tokens', rpm: 'traffic', tpm: 'tokens',
  outcomes: 'distribution', tokenSplit: 'distribution', histogram: 'bars',
  ttft: 'time', tpot: 'time', e2e: 'time', cacheHit: 'trend', otps: 'traffic', timeout: 'time',
};
const chartTitleHelp = {
  tokenVolume: '成功采集的输入 Token 与输出 Token 的合计用量。',
  ttft: '从请求开始到收到首个输出 Token 的时间。',
  e2e: '从请求开始到最终响应完成的时间。',
  cacheHit: '按输入 Token 加权计算缓存命中比例。',
};

const metricAbbreviations = { ttft: 'TTFT', tpot: 'TPOT', e2e: 'E2E', otps: 'OTPS', rpm: 'RPM', tpm: 'TPM' };

export default function ModelPerformanceChart({ chart, children }) {
  const [expanded, setExpanded] = useState(false);
  const histogram = chart.key === 'histogram';
  const option = useMemo(() => histogram ? {
    ...chart.options,
    grid: { ...chart.options.grid, top: 26 },
    legend: { ...chart.options.legend, show: false },
  } : chart.options, [chart.options, histogram]);
  const detail = [metricAbbreviations[chart.key], chart.unit].filter(Boolean).join('，');
  const title = `${chart.title}（${detail}）`;
  const ChartIcon = chartIcons[chart.key];
  const close = () => setExpanded(false);

  return <section className={`performance-chart-card${histogram ? ' chart-wide' : ''}`}>
    <div className="performance-chart-heading">
      <h3>
        {designerChartIcons[chart.key] ? <Xa28ChartIcon kind={designerChartIcons[chart.key]}/>
          : ChartIcon && <ChartIcon size={16} aria-hidden="true"/>}
        <TableFieldHelp name={chart.title} description={chartTitleHelp[chart.key]}/>
        <span className="chart-unit">（{detail}）</span>
      </h3>
      <div className="performance-chart-actions">
        {children}
        {chart.hasData && <Button className="performance-expand-button" size="small" theme="borderless" type="tertiary"
          icon={<IconMaximize aria-hidden="true" />} aria-label={`放大${title}`} title="放大图表"
          onClick={() => setExpanded(true)} />}
      </div>
    </div>
    {chart.summary?.length > 0 && <div className="performance-chart-summary">
      {chart.summary.map((value, index) => <span key={summaryLabels[index]}>
        {summaryLabels[index]} <strong>{formatMetric(value, chart.unit)}</strong>
      </span>)}
    </div>}
    {chart.hasData
      ? <Chart option={option} label={title} height={histogram ? 228 : 206} />
      : <div className="performance-chart-empty">
        <img src={noChartArtwork} alt="" width="108"/>
        <span>暂无图表数据</span>
      </div>}
    {expanded && chart.hasData && <AdminModal visible centered closeOnEsc className="model-performance-popup"
      title={title} width="min(880px, calc(100vw - 32px))" onCancel={close}
      footer={<Button theme="light" onClick={close}>关闭</Button>}>
      <Chart option={chart.options} label={title} height={380} />
    </AdminModal>}
  </section>;
}
