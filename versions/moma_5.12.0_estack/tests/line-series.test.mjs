import test from 'node:test';
import assert from 'node:assert/strict';
import * as echarts from 'echarts';
import { lineSeries } from '../src/line-series.mjs';

test('trend lines stay smooth and marker-free through hover without bridging gaps', () => {
  const chart = echarts.init(null, null, { renderer: 'svg', ssr: true, width: 420, height: 256 });
  try {
    chart.setOption({
      animation: false,
      xAxis: { type: 'category', show: false, data: ['1', '2', '3', '4', '5', '6', '7'] },
      yAxis: { show: false },
      series: [{ ...lineSeries, data: [1, 4, 2, null, 0, 3, 2] }],
    });
    for (const type of [null, 'highlight', 'downplay']) {
      if (type) chart.dispatchAction({ type, seriesIndex: 0, dataIndex: 1 });
      const svg = chart.renderToSVGString();
      const line = svg.match(/<path d="([^"]+)" fill="none"/)?.[1];
      assert.match(line, /^M[^M]*C[^M]*M[^M]*C/);
      assert.doesNotMatch(svg, /<circle\b|<path d="[^"]+"[^>]*ecmeta_data_index=/);
    }
  } finally {
    chart.dispose();
  }
});
