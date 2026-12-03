// echarts 按需引入：仅注册项目实际用到的图表/组件/渲染器，替代全量 import 减小包体积
// 后续新增图表类型（如 scatter）或组件（如 TitleComponent）时，MUST 在此补充注册
import * as echarts from 'echarts/core'
import { BarChart, LineChart, PieChart } from 'echarts/charts'
import { DataZoomComponent, GridComponent, LegendComponent, LegendScrollComponent, TooltipComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'

echarts.use([
  BarChart,
  LineChart,
  PieChart,
  DataZoomComponent,
  GridComponent,
  LegendComponent,
  // tokenTrendChart 图例使用 type: 'scroll'，需滚动图例组件
  LegendScrollComponent,
  TooltipComponent,
  CanvasRenderer
])

export default echarts
