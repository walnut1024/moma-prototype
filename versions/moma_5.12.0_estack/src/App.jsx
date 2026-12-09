import { appBase, appProfile, profileAllowsTenantPage } from './prototype-ui.mjs';
import { ChannelLanguageContext } from './admin-v2/channel-language';
import {useTenantData} from './useTenantData';
import { marketModels } from './service-directory.mjs';
import ConsoleNavigation, { Xa26NavigationIcon } from './components/ConsoleNavigation';
import { consoleActiveItem } from './console-navigation.mjs';
import { tenantXa26ActiveItem, tenantXa26Navigation, tenantXa26ProjectFilter } from './tenant-xa26-navigation.mjs';
import { TenantXa26Context } from './tenant-xa26-context.mjs';
import { projectServiceEnabled, tenantProjectAdmin } from './project-access.mjs';
import { MarketAction, marketRequest, useCloudMarket } from './CloudMarket';
import MarketCatalogue from './MarketCatalogue.jsx';
import TenantXa26TrendPicker, { selectXa26TrendModels } from './components/TenantXa26TrendPicker.jsx';
import { readModelDetail, modelDetailLocation } from './model-detail-route.mjs';
import { Button as SemiButton, ConfigProvider, Modal, Input as SemiInput, Select as SemiSelect, Tabs as SemiTabs, Tag, Toast, Tooltip } from '@douyinfe/semi-ui';
import zhCN from '@douyinfe/semi-ui/lib/es/locale/source/zh_CN.js';
import DevelopmentNotes from './admin-v2/DevelopmentNotes';
import { AdminSideSheet as SideSheet } from './admin-v2/AdminOverlay';
import { AdminUIContext } from './components/admin-ui-context';
import FrontPageHeader from "./components/FrontPageHeader";
import AuthExperience, { AuthBanner, CustomerSessionGate, useAuthNavigation } from "./AuthExperience";
import { PortalLoginHeader } from './components/LoginPage';
import { LOGIN_BASE, openLogin } from './login-navigation.mjs';
import PrototypeUiSwitch from './PrototypeUiSwitch.jsx';
import { PLATFORM_EN_NAME, PLATFORM_LOGO, PLATFORM_NAME, platformNavigation } from './platform-navigation.mjs';
import './platform-navigation.css';
import { tenantXa27Location } from './tenant-xa27-navigation.mjs';
import { DEFAULT_SITE_LOGO, DEFAULT_USER_CONSOLE_NAME, DEFAULT_WORKBENCH_NAME, PRIVATE_SITE } from "./site-config.mjs";
import { agreementFromHash } from "./agreement-route.mjs";
import { useDeploymentLicense } from './useDeploymentLicense';
import { restoreSiteImage, useSiteChrome, useSiteConfig } from "./useSiteConfig";
import ProjectBudgetNotice from "./components/ProjectBudgetNotice";
import TenantAnnouncementDialog from './components/TenantAnnouncementDialog';
import { experiencePages, readProjectScope, useProjectSelection } from "./useProjectSelection";
import { MODEL_ORDER_BILLING_TYPES } from './model-order-display.mjs';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import "./styles.css";
import "./token-plan-keys.css";
import "./ranking.css";
import { shanghaiDate } from "./shanghai-date.mjs";
import {
  Activity,
  AudioLines,
  Calculator,
  ChevronLeft,
  ChartNoAxesCombined,
  CircleHelp,
  FileText,
  Images,
  KeyRound,
  History,
  House,
  Languages,
  Route,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Plug,
  X,
  ShoppingCart,
  ShieldCheck,
  Store,
  FolderKanban,
  UsersRound,
  Video,
} from "lucide-react";

import "./frontend-pages.css";
import "./model-catalogue.css";
import "./role-demo.css";
import "./tenant-xa26-shell.css";
import "./tenant-xa26-modules.css";

const A = appBase + 'assets/';
const languageKey = appProfile.languageKey;

const ModelOrderList = lazy(() => import('./ModelOrderList'));
const MarketModelDetail = lazy(() => import('./MarketModelDetail'));
const OrganizationWorkspace = lazy(() => import('./components/OrganizationWorkspace'));
const ConsoleHome = lazy(() => import('./components/ConsoleHome'));
const TenantXa26Home = lazy(() => import('./components/TenantXa26Home'));
const RoleDemo = lazy(() => import('./RoleDemo'));
const RoleDemoTools = lazy(() => import('./components/RoleDemoTools').then(module => ({ default: module.RoleDemoTools })));
const WorkspaceBilling = lazy(() => import('./components/WorkspaceBilling'));
const PublicAgreement = lazy(() => import('./components/PublicAgreement'));
const SmartRouting = lazy(() => import('./components/SmartRouting'));
const ProjectWorkspace = lazy(() => import('./components/ProjectWorkspace'));
const UnifiedApiKeys = lazy(() => import('./components/UnifiedApiKeys'));
const UsageStatistics = lazy(() => import('./components/UsageStatistics'));
const ModelExperience = lazy(() => import('./ModelExperience'));
const CallLogs = lazy(() => import('./CallLogs'));
const TextExperience = lazy(() => import('./TextExperience'));
const ModelComparison = lazy(() => import('./ModelComparison'));
const AdminConsoleV2 = lazy(() => import('./AdminConsoleV2'));
const CatalogueSlider = lazy(() => import('@douyinfe/semi-ui/lib/es/slider/index.js'));
const loadProjectConfiguration = () => import('./components/ProjectConfiguration');
const ProjectModels = lazy(() => loadProjectConfiguration().then(module => ({ default: module.ProjectModels })));
const ProjectSettings = lazy(() => loadProjectConfiguration().then(module => ({ default: module.ProjectSettings })));
const ProjectCreateDialog = lazy(() => loadProjectConfiguration().then(module => ({ default: module.ProjectCreateDialog })));
const ProjectAllocationDialog = lazy(() => loadProjectConfiguration().then(module => ({ default: module.ProjectAllocationDialog })));
const ProjectLifecycleDialog = lazy(() => loadProjectConfiguration().then(module => ({ default: module.ProjectLifecycleDialog })));
const ToolConnection = lazy(() => import('./components/ToolConnection'));

const navIcons = {
  首页: House, 项目: FolderKanban, 工具接入: Plug, 'Token 计算器': Calculator,
  概览: ChartNoAxesCombined, 项目概览: ChartNoAxesCombined, 模型体验: Languages, 使用设置: SlidersHorizontal, 项目设置: SlidersHorizontal,
  项目管理: FolderKanban, 我的项目: FolderKanban,
  空间总览: ChartNoAxesCombined,
  模型广场: Store,
  智能路由: Route,
  模型排行: Activity,
  文本生成: Languages,
  图片生成: Images,
  视频生成: Video,
  语音识别: AudioLines,
  模型订购: ShoppingCart,
  订购与账单: FileText,
  用量统计: ChartNoAxesCombined,
  调用观测: Activity,
  运行表现: Activity,
  调用日志: FileText,
  "API Key": KeyRound, "API 密钥": KeyRound,
  操作记录: History,
  '组织及成员': UsersRound,
  账户管理: ShieldCheck,
  按量付费: KeyRound,
  "Token Plan": Calculator,
};

const rankColors = ['#1a6aff','#f0852c','#1ca79b','#8b58d8','#d95983','#66a432','#456393','#ba9921','#419bb4','#ce4b3d'];

function ModelRanking({ xa26 }) {
  const [metric,setMetric]=useState('模型调用量'),[scale,setScale]=useState('log');
  const [range,setRange]=useState(7),[hotRange,setHotRange]=useState(7),[hidden,setHidden]=useState([]),[hovered,setHovered]=useState(null);
  const [period, setPeriod] = useState('week');
  const [rankPage, setRankPage] = useState(0);
  const [trendSelection,setTrendSelection] = useState(null);
  const [view,setView]=useState({rows:[],error:'',loading:true});
  useEffect(()=>{
    const controller=new AbortController();
    marketRequest('ranking',null,controller.signal).then(data=>setView({...data,error:'',loading:false}))
      .catch(error=>{if(!controller.signal.aborted)setView({rows:[],error:error.message,loading:false});});
    return ()=>controller.abort();
  },[]);
  const today=Date.parse(shanghaiDate(new Date())+'T00:00:00+08:00');
  const dayAt=offset=>shanghaiDate(new Date(today+offset*86400000));
  const periodDays = period === 'today' ? 1 : period === 'month' ? 30 : 7;
  const daysShown = xa26 ? periodDays : range;
  const mode=metric==='模型调用量'?'tokens':metric==='模型性能'?'duration':'successes';
  const unit=mode==='tokens'?' Token':mode==='duration'?' ms':'%';
  const fmt=value=>new Intl.NumberFormat('zh-CN',{maximumFractionDigits:1}).format(value)+unit;
  const compact=value=>new Intl.NumberFormat('zh-CN',{notation:'compact',maximumFractionDigits:1}).format(value);
  const rankTokens = value => {
    const scales = [[1e12,'T'],[1e9,'B'],[1e6,'M'],[1e3,'K']];
    const scale = scales.find(([limit])=>value >= limit);
    return scale ? (value/scale[0]).toFixed(1)+scale[1] : Math.round(value).toString();
  };
  const summed=new Map();
  for(const row of view.rows.filter(item=>item.day>=dayAt(1-(xa26 ? mode === 'tokens' ? periodDays : 7 : hotRange)))) {
    const prior=summed.get(row.id);
    summed.set(row.id,{...row,tokens:row.tokens+(prior?.tokens || 0),calls:row.calls+(prior?.calls || 0),successes:row.successes+(prior?.successes || 0)});
  }
  const successRate = row => row.calls ? 100*row.successes/row.calls : 0;
  const hot=[...summed.values()].sort(xa26 && mode === 'successes' ? (a,b)=>successRate(b)-successRate(a) || b.calls-a.calls :
    (a,b)=>b.tokens-a.tokens || b.calls-a.calls).slice(0,xa26 ? 20 : 10);
  const models=[...new Map(view.rows.map(row=>[row.id,row])).values()];
  const color=id=>rankColors[models.findIndex(row=>row.id===id)%rankColors.length];
  const trendModels = [...summed.values()].sort((a,b)=>b.tokens-a.tokens).map(row=>({id:row.id,name:row.name,color:color(row.id)}));
  const shownModels = xa26 ? selectXa26TrendModels(trendModels,trendSelection) : models;
  const shownOrder = new Map(shownModels.map((row,index)=>[row.id,index]));
  const days=Array.from({length:daysShown},(_,index)=>{
    const day=dayAt(index+1-daysShown), label=xa26 ? day : day.slice(5).replace(/^0/,'').replace('-','/');
    const rows=view.rows.filter(row=>row.day===day && shownOrder.has(row.id) && !hidden.includes(row.id));
    if (xa26) rows.sort((a,b)=>shownOrder.get(a.id)-shownOrder.get(b.id));
    const calls=rows.reduce((sum,row)=>sum+row.calls,0);
    const segments=rows.map(row=>({...row,value:mode==='tokens'?row.tokens:!calls?0:mode==='duration'?(row.duration || 0)/calls:100*row.successes/calls}));
    return {day,label,segments,total:segments.reduce((sum,row)=>sum+row.value,0)};
  });
  const maximum=Math.max(1,...days.map(row=>row.total));
  const magnitude = 10 ** Math.floor(Math.log10(maximum/5));
  const tickSize = ([1,2,5,10].find(value=>value*magnitude >= maximum/5) || 10)*magnitude;
  const max=xa26 ? Math.ceil(maximum/tickSize)*tickSize : maximum;
  const hover=hovered==null?null:days[hovered];
  const chooseRange=event=>{setHovered(null);setRange(Number(event.target.value));};
  const metricTabs = <nav className="metric-tabs" aria-label="排行指标">{(xa26 ? ['模型调用量','模型稳定性'] : ['模型调用量','模型性能','模型稳定性']).map(label=><button type="button" key={label} className={metric===label?'active':''}
    aria-pressed={metric===label} onClick={()=>{setMetric(label);setHovered(null);setRankPage(0);}}>{label}</button>)}</nav>;
  const legend = <div className="chart-legend">{shownModels.map(row=><button type="button" key={row.id} className={hidden.includes(row.id)?'muted':''} aria-pressed={!hidden.includes(row.id)}
    onClick={()=>setHidden(current=>current.includes(row.id)?current.filter(id=>id!==row.id):[...current,row.id])}>
    <i style={{background:color(row.id)}} aria-hidden="true"/>{row.name}</button>)}</div>;
  const rankArt = A+'tenant-xa26/ranking/';
  const noData = message => <div className="xa26-ranking-empty" role="status">
    {!view.loading && !view.error && !shownModels.length && <img src={rankArt+'noData.svg'} alt=""/>}<span>{message}</span>
  </div>;
  const isLogarithmic = !xa26 && scale === 'log';
  const axisValues = xa26 ? Array.from({length:Math.round(max/tickSize)+1},(_,index)=>Math.max(0,max-index*tickSize)) : isLogarithmic ? [max,Math.expm1(Math.log1p(max)/2),0] : [max,max/2,0];
  const plot = <div className={`stacked-chart ${xa26 ? 'linear' : scale}`} onMouseLeave={()=>setHovered(null)}>
    <div className="chart-axis">{axisValues.map((value,index)=><span key={index}>{xa26 ? rankTokens(value).replace(/\.0(?=[A-Z]$)/,'') : fmt(value)}</span>)}</div>
    <div className="chart-grid-lines" style={xa26 ? { '--xa26-grid-step':100/(axisValues.length-1)+'%' } : undefined}/>
    <div className="chart-bars">{days.map(({label,day,total,segments},index)=><div key={day} className="chart-column">
      <div className="stacked-bar" tabIndex={0} aria-label={day+'，'+fmt(total)} onMouseEnter={()=>setHovered(index)} onFocus={()=>setHovered(index)} onBlur={()=>setHovered(null)}
        style={{height:100*(isLogarithmic?Math.log1p(total)/Math.log1p(max):total/max)+'%'}}>
        {segments.filter(row=>row.value>0).map(row=><i key={row.id} style={{height:(100*row.value/total)+'%',background:color(row.id)}}/>)}
      </div>
      <small>{index===0 || index===days.length-1 || (xa26 && days.length<=7) || index%4===0?label:''}</small>
    </div>)}</div>
    {hover && <div className="chart-tooltip" style={{'--tip-x':((hovered+.5)/days.length*100)+'%'}}><b>{hover.day}</b>
      {hover.segments.map(row=><span key={row.id}><i style={{background:color(row.id)}}/>{row.name}<strong>{fmt(row.value)}</strong></span>)}
      <em>{fmt(hover.total)}</em></div>}
  </div>;
  if (xa26) {
    const periodLabel = {today:'今天',week:'本周',month:'本月'};
    return <section className="ranking-page xa26-ranking" style={{backgroundImage:`url(${rankArt}rankbg.svg)`}} aria-labelledby="xa26-ranking-title">
      <header className="xa26-ranking-hero"><h1 id="xa26-ranking-title">模型<span>排行榜</span><img src={rankArt+'toptitle.svg'} alt=""/></h1>{metricTabs}</header>
      {mode === 'tokens' && <section className="xa26-ranking-chart" aria-label="Token调用情况">
        <div className="xa26-ranking-heading">
          <img src={rankArt+'tokenrank.svg'} alt=""/><h2>Token调用情况</h2><small>展示{periodLabel[period]}的 Token 调用数据</small>
          <div className="xa26-ranking-controls">
            {!view.loading && trendModels.length > 0 && <TenantXa26TrendPicker models={trendModels} selectedIds={trendSelection}
              onChange={ids=>{setTrendSelection(ids);setHidden([]);setHovered(null);}}/>}
            <SemiSelect aria-label="调用时间范围" value={period} onChange={value=>{setPeriod(value);setHovered(null);setRankPage(0);}}
              optionList={Object.entries(periodLabel).map(([value,label])=>({value,label}))}/>
          </div>
        </div>
        {shownModels.length > 0 ? <>{legend}<span className="xa26-ranking-axis-title">消耗token</span>{plot}</> :
          noData(view.loading?'正在加载…':view.error || (trendModels.length?'请选择模型查看趋势':'暂无数据'))}
      </section>}
      <section className="xa26-ranking-results" aria-label={mode === 'tokens'?'热门模型':'稳定性最高模型'}>
        <div className="xa26-ranking-heading">
          <img src={rankArt+'hotmodel.svg'} alt=""/><h2>{mode === 'tokens'?'热门模型':'稳定性最高模型'}</h2>
          <Tooltip content={mode === 'tokens'?'按所选时间范围内的 Token 调用量排序。':'按最近 7 天已记录请求的成功率从高到低排序。'}>
            <button className="xa27-ranking-help" type="button" aria-label="排行口径说明"><CircleHelp size={14} /></button>
          </Tooltip>
        </div>
        {hot.length ? <ol className="xa26-rank-list" start={rankPage*10+1}>{hot.slice(rankPage*10,rankPage*10+10).map((row,index)=><li key={row.id}>
          <b>{!rankPage && index < 3 ? <img src={rankArt+['topone.svg','toptwo.svg','topthree.svg'][index]} alt={String(index+1)}/> : rankPage*10+index+1}</b>
          <span className="xa26-rank-letter" aria-hidden="true">{row.name.slice(0,1).toUpperCase()}</span>
          <span className="xa26-rank-model" title={row.name}>{row.name}{row.maker && <small>by {row.maker}</small>}</span>
          <strong>{mode === 'tokens' ? rankTokens(row.tokens)+' Tokens' : fmt(successRate(row))}</strong>
        </li>)}</ol> : noData(view.loading?'正在加载…':view.error || '暂无数据')}
        {hot.length > 10 && <SemiButton className="xa26-rank-more" theme="outline" icon={<ChevronLeft size={15}/>}
          aria-label={rankPage ? '查看前十名' : '查看更多排行'} aria-expanded={Boolean(rankPage)} onClick={()=>setRankPage(value=>value ? 0 : 1)}/>}
      </section>
    </section>;
  }
  return <div className="ranking-page">
    <FrontPageHeader title="模型排行榜" description="公开上架模型的模拟调用表现" icon={ChartNoAxesCombined}/>
    {metricTabs}
    <section className="rank-panel trend-panel">
      <div className="panel-title"><div><h2>{mode==='tokens'?'Token 调用趋势':mode==='duration'?'平均耗时趋势':'调用成功率趋势'}</h2>
        <p>按北京时间统计，最多保留最近 7 天的模拟调用</p></div>
        <div className="chart-tools"><select aria-label="时间范围" value={range} onChange={chooseRange}><option value={7}>近 7 日</option><option value={30}>近 30 日</option></select>
          <div className="scale-switch" aria-label="坐标刻度">{[['linear','线性'],['log','对数']].map(([id,label])=><button key={id} className={scale===id?'active':''} onClick={()=>setScale(id)}>{label}</button>)}</div></div>
      </div>
      {view.error && <p role="alert">{view.error}</p>}
      {!view.error && !view.rows.length && <p role="status">{view.loading?'正在加载…':'暂无公开模型的模拟调用记录'}</p>}
      {plot}{legend}
    </section>
    <section className="rank-panel"><div className="panel-title"><div><h2>热门模型</h2><p>按 Token 用量排序</p></div>
      <select aria-label="热门模型时间范围" value={hotRange} onChange={event=>setHotRange(Number(event.target.value))}><option value={7}>近 7 日</option><option value={30}>近 30 日</option></select></div>
      <div className="rank-list">{hot.map((row,index)=><button key={row.id} type="button">
        <b>{index+1}</b><img alt="" src={A+'model-1.jpg'}/><span>{row.name}<small>{row.maker}</small></span>
        <strong>{compact(row.tokens)} Tokens</strong></button>)}</div>
    </section>
  </div>;
}

function FilterSection({ title, count = 0, icon, children }) {
  const [open, setOpen] = useState(true);
  return (
    <section className="filter-section">
      <SemiButton block theme="borderless" type="tertiary" className="filter-section-toggle"
        aria-expanded={open} onClick={() => setOpen(!open)}>
        {icon && <img className="market-filter-icon" src={A+'tenant-xa26/market/'+icon} alt=""/>}
        <span>{title}</span>
        {count > 0 && <Tag size="small" color="blue">{count}</Tag>}
        <span className="filter-section-indicator" aria-hidden="true">{open ? "−" : "＋"}</span>
      </SemiButton>
      {open && <div className="filter-body">{children}</div>}
    </section>
  );
}

const frontPages = {
  home:'首页','model-ranking':'模型排行','tool-connection':'工具接入','token-calculator':'Token 计算器',
  'model-market':'模型广场','model-detail':'模型详情','model-order':'模型订购',
  'api-keys':'API 密钥','projects':'项目管理','my-projects':'我的项目','smart-route':'智能路由',
  'organization-members':'组织及成员','account-certification':'账户管理','call-logs':'调用日志','usage-statistics':'用量统计','call-observation':'调用观测',
  'project-models':'配额管理','project-logs':'调用日志留存','project-audit':'密钥操作记录',
  'space-overview':'空间总览', billing:'订购与账单', 'project-overview':'项目概览', 'project-settings':'项目设置',
};
const projectConfigPages = ['project-models','project-logs','project-audit'];
const projectPages = new Set(['project-overview','project-settings','smart-route','api-keys','experience','usage-statistics','call-observation','call-logs',...projectConfigPages]);
const projectReportPages = new Set(['usage-statistics','call-observation','call-logs']);

function frontPage(params) {
  const page=params.get('page');
  if (!profileAllowsTenantPage(appProfile, page)) return '首页';
  return (page==='experience' ? experiencePages[params.get('task')] : frontPages[page]) || '首页';
}
function frontDestination(label) {
  const task=Object.keys(experiencePages).find(key=>experiencePages[key]===label);
  return task ? ['experience',{task}] : [Object.keys(frontPages).find(key=>frontPages[key]===label) || 'model-market',{}];
}

function PrototypeApp() {
  const site = useSiteConfig();
  const [english, setEnglish] = useState(() => {
    try { return localStorage.getItem(languageKey) === 'en'; }
    catch { return false; }
  });
  const changeLanguage = value => {
    setEnglish(value);
    try { localStorage.setItem(languageKey, value ? 'en' : 'zh-CN'); }
    catch { /* The current selection still applies when storage is unavailable. */ }
  };
  const configuredWorkbenchName = site.workbenchName || DEFAULT_WORKBENCH_NAME;
  const workbenchName = english && configuredWorkbenchName === DEFAULT_WORKBENCH_NAME ? 'Token Admin Workbench' : configuredWorkbenchName;
  useSiteChrome(site);
  const auth = useAuthNavigation();
  const modeFromHash = () =>
    location.hash.startsWith("#/admin") ? "v2" : "front";
  if (location.pathname.includes("/order/serviceOrder")) {
    const order = <Suspense fallback={<p className="route-loading" role="status">正在加载模型订购…</p>}>
      <ModelOrderList standalone auth={auth} />
    </Suspense>;
    return <TenantXa26Context.Provider value={true}>
      <div className="tenant-xa26 tenant-xa26-standalone"><div className="front-main">{order}</div></div>
    </TenantXa26Context.Provider>;
  }
  const [catalogueScope, setCatalogueScope] = useState('all');
  const [entryService, setEntryService] = useState(() => new URLSearchParams(location.search).get('service') || '');
  const [marketAction,setMarketAction]=useState(null);
  const [entryChoice,setEntryChoice]=useState(null);
  const [activePage,setActivePage]=useState(()=>frontPage(new URLSearchParams(location.search))),
    [admin, setAdmin] = useState(modeFromHash),
    [adminBannerTarget, setAdminBannerTarget] = useState(null),
    [textCompare, setTextCompare] = useState(false),
    [query, setQuery] = useState(""),
    [filters, setFilters] = useState({}),
    [selected, setSelected] = useState(() => readModelDetail(location.search)),
    [sortMode, setSortMode] = useState("updated");
  const license = useDeploymentLicense(admin === 'v2');
  const market=useCloudMarket(admin==='front');
  const waitingForSession=admin==='front' && auth.requiresSession && !market.tenant;
  const projectTenant=useTenantData({ enabled:admin === 'front' && Boolean(market.tenant) });
  const [projectScope, setProjectScope] = useState(readProjectScope);
  const [projectAction, setProjectAction] = useState(null);
  const [xaProjectFilter, setXaProjectFilter] = useState(null);
  const [xaProjectDialog, setXaProjectDialog] = useState(null);
  const routingDirty = useRef(false);
  const adminDraftDirty = useRef(false);
  const routingLocation = useRef(location.href);
  const setRoutingDirty = useCallback(dirty => {
    routingDirty.current = dirty;
    if (dirty) routingLocation.current = location.href;
  }, []);
  useEffect(() => {
    const onUnload = event => { if (routingDirty.current) event.preventDefault(); };
    window.addEventListener('beforeunload',onUnload);
    return () => window.removeEventListener('beforeunload',onUnload);
  },[]);
  const owner = projectTenant.identity?.tenantId === market.tenant?.id ? projectTenant.identity?.key || '' : '';
  const { project, select:selectProject, active:activeProjects } =
    useProjectSelection(owner, owner ? projectTenant.projects : [], projectScope);
  const selectedProject = project?.id || '';
  const selectMarketProject = market.selectProject;
  useEffect(() => { selectMarketProject(selectedProject); }, [selectedProject, selectMarketProject]);
  const internal=market.tenant?.internal===true;
  const internalProjectServices = internal && owner ? projectTenant.projectServices : undefined;
  const personal=market.tenant?.type==='个人';
  const [activeRoute, routeParams] = frontDestination(activePage);
  const tenantXa26 = admin === 'front' && !auth.route && Boolean(market.tenant);
  const xaWelcome = tenantXa26 && activeRoute === 'home' && !personal;
  const xaProjectMode = tenantXa26 && (personal || Boolean(projectScope.id) ||
    (!projectScope.space && projectPages.has(activeRoute)));
  const xaScopeProjects = tenantXa26 && owner ? projectTenant.projects.filter(row=>row.status!=='已删除') : [];
  const xaProjectIds = tenantXa26ProjectFilter(xaProjectFilter?.owner === owner ? xaProjectFilter.ids : [], xaScopeProjects);
  const changeXaProjectFilter = ids => setXaProjectFilter({owner, ids:tenantXa26ProjectFilter(ids, xaScopeProjects)});
  const xaDialog = xaWelcome && owner && xaProjectDialog?.owner === owner ? xaProjectDialog : null;
  const checkoutKind = new URLSearchParams(location.search).get('checkout');
  const detailRoute = ['project-overview','project-settings'].includes(activeRoute);
  const workspaceRoute = detailRoute || ['projects','my-projects'].includes(activeRoute);
  const requestedSource = new URLSearchParams(location.search).get('from');
  const detailProject = owner && projectScope.id ? projectTenant.projects.find(row=>row.id===projectScope.id) : project;
  const projectList = projectTenant.canCreateProject && (activeRoute==='projects' || requestedSource==='projects' ||
    ((tenantXa26 || requestedSource!=='my-projects') && detailRoute && detailProject &&
      !projectTenant.accountProjects.some(row=>row.id===detailProject.id))) ? 'projects' : 'my-projects';
  const xaHomeProjectList = projectTenant.canCreateProject ? 'projects' : 'my-projects';
  const spaceLogs = activeRoute==='call-logs' && projectScope.space && !projectScope.id && market.tenant?.type!=='个人';
  const xaSpaceUsage = tenantXa26 && activeRoute === 'usage-statistics' && projectScope.space && !projectScope.id;
  const reportScope = { ...projectScope, id:xaSpaceUsage ? '' : projectScope.id || selectedProject, ids:xaSpaceUsage ? xaProjectIds : [] };
  const demoView = activeRoute === 'experience' ? routeParams.task : {
    'my-projects':'projects', 'account-certification':'account', 'organization-members':'organization',
  }[activeRoute] || activeRoute;
  const selectedSpace = market.spaces?.find(space => space.id === market.tenant?.id);
  const demoRole = personal ? 'personal' : tenantProjectAdmin(selectedSpace) ? 'tenantAdmin'
    : project?.canManage ? 'projectAdmin' : 'member';
  const projectRequired = projectPages.has(activeRoute) &&
    (projectReportPages.has(activeRoute) ? !spaceLogs && !xaSpaceUsage && !reportScope.id : detailRoute ? personal && !detailProject : !project);
  const openProjectPage = (row, page = 'my-projects', extra = {}, replace = false) => {
    const query = new URLSearchParams({page,...(row ? {project:row.id} : {}),...extra});
    if (!profileAllowsTenantPage(appProfile, query.get('page'))) return false;
    const next = location.pathname + '?' + query + location.hash;
    if (next !== location.pathname + location.search + location.hash) {
      if (routingDirty.current && !window.confirm('放弃未保存的修改？')) return;
      routingDirty.current = false;
      const tenantDestination = !auth.route && tenantXa27Location(appBase, query);
      if (tenantDestination) {
        if (replace) location.replace(tenantDestination);
        else location.assign(tenantDestination);
        return true;
      }
      if (replace) history.replaceState(null, '', next);
      else history.pushState(null, '', next);
      if (tenantXa26 && page !== activeRoute) window.scrollTo(0, 0);
    }
    if (row?.status === '正常' && (!row.tenantId || row.tenantId === market.tenant?.id)) selectProject(row.id);
    setSelected(readModelDetail(query));
    setProjectScope(readProjectScope(query));
    setEntryService(query.get('service') || '');
    setMarketAction(null);
    setProjectAction(null);
    setXaProjectDialog(null);
    if (page === 'experience') setTextCompare(false);
    setActivePage(frontPage(query));
    return true;
  };
  const openProjectTab = (row, view, from = projectList, params = {}) => {
    const page = personal && view==='keys' ? 'api-keys' : personal && view!=='overview' ? 'project-settings' : 'project-overview';
    const source = tenantXa26 && projectTenant.canCreateProject && row &&
      !projectTenant.accountProjects.some(memberProject=>memberProject.id===row.id) ? 'projects' : from;
    return openProjectPage(row,page,{...params,...(!personal ? {from:source} : {}),
      ...(view === 'members' || (view === 'overview' && !tenantXa26) ? {} : {view})});
  };
  const enterProject = async (row, action) => {
    try {
      if (row.tenantId && row.tenantId !== market.tenant?.id) {
        if (routingDirty.current && !window.confirm('放弃未保存的修改？')) return;
        await market.switchSpace(row.tenantId);
        routingDirty.current = false;
      }
      const view = action ? projectScope.view || 'members' : tenantXa26 ? 'overview' : 'members';
      if (openProjectTab(row,view,projectList) && action) setProjectAction(action);
    } catch(error) { Toast.error(error.message); }
  };
  useEffect(() => {
    if (personal && project && (['space-overview','projects','my-projects'].includes(activeRoute) || (tenantXa26 && activeRoute === 'home'))) {
      openProjectPage(project,'project-overview',{},true);
    }
  },[personal,project?.id,activeRoute,tenantXa26]);
  const projectExperience = (row, service) => openProjectPage(row, 'experience',
    { task:service?.tasks?.[0] || 'text', ...(service ? {service:service.id} : {}) });
  const marketServices=market.services;
  const models = useMemo(() => marketModels(marketServices, catalogueScope, market.cards), [marketServices, catalogueScope, market.cards]);
  const marketProviders = new Map(models.flatMap(model => [...model.providers]));
  const selectedCard = useRef('');
  useEffect(()=>{setMarketAction(null);setEntryChoice(null);},[owner]);
  const beginExperience = (service,row=project) => {
    if (!owner) { setEntryChoice({kind:'blocked',message:projectTenant.error || '正在加载项目，请稍后重试。'}); return; }
    if (!service.callable) {
      setEntryChoice({kind:!internal && service.canOrder && !service.ordered && projectTenant.canManage ? 'order' : 'blocked', service,
        message:internal ? '当前企业尚未获得此模型授权，请联系企业管理员。' : !service.ordered ? projectTenant.canManage ? '请先为当前空间订购此模型服务。' : '请联系企业管理员订购此模型服务。' : service.reason || '此模型服务当前不可调用。'});
      return;
    }
    if (!row) { setEntryChoice({kind:'project',service}); return; }
    if (!projectServiceEnabled(row,service)) {
      setEntryChoice({kind:'models',service,project:row,message:row.canManage ? '当前项目尚未开通此模型。' : '当前项目尚未开通此模型，请联系项目管理员授权。'}); return;
    }
    setEntryChoice(null);
    if (service.tasks?.length) projectExperience(row,service);
    else setMarketAction({kind:'call',service});
  };
  useEffect(() => {
    const syncDetail = () => {
      if (routingDirty.current && location.href !== routingLocation.current) {
        if (!window.confirm('放弃未保存的修改？')) {
          history.pushState(null,'',routingLocation.current);
          return;
        }
        routingDirty.current = false;
      }
      const detail = readModelDetail(location.search);
      setSelected(detail); setMarketAction(null);
      const query=new URLSearchParams(location.search);
      setEntryService(query.get('service') || '');
      setProjectScope(readProjectScope(query));
      setActivePage(frontPage(query));
    };
    window.addEventListener('popstate', syncDetail);
    return () => window.removeEventListener('popstate', syncDetail);
  }, []);
  useEffect(() => {
    if (activePage !== '模型详情' && readModelDetail(location.search)) history.replaceState(null, '', modelDetailLocation(location.href));
    if (activePage === '模型广场' && selectedCard.current) document.querySelector('[data-model-key="' + CSS.escape(selectedCard.current) + '"]')?.focus();
    if (activePage === '模型详情') { window.scrollTo(0, 0); document.querySelector('.market-detail-title h1')?.focus({ preventScroll: true }); }
  }, [activePage]);
  const selectDetailService = service => {
    setSelected({ modelKey: service.modelKey, id: service.id });
    history.replaceState(history.state, '', modelDetailLocation(location.href, service));
  };
  const openModelDetails = (_event, model) => {
    const target = market.cards.some(card => card.modelKey === model.modelKey) ? { modelKey: model.modelKey } :
      model.services.find(row => row.providerId === filters.provider) || model.services.find(row => row.callable) || model.services[0];
    selectedCard.current = model.modelKey;
    history.pushState({ marketFromList: true }, '', modelDetailLocation(location.href, target));
    setSelected({ modelKey: target.modelKey, id: target.id }); setActivePage('模型详情');
  };
  const returnToMarket = () => {
    if (history.state?.marketFromList) { history.back(); return; }
    openProjectPage(xaProjectMode ? project : undefined,'model-market',{},true);
  };
  const [compactFilters, setCompactFilters] = useState(() => window.matchMedia('(max-width: 900px)').matches);
  const [filtersExpanded, setFiltersExpanded] = useState(false);
  useEffect(() => {
    const media = window.matchMedia('(max-width: 900px)');
    const change = () => { setCompactFilters(media.matches); setFiltersExpanded(false); };
    media.addEventListener('change', change);
    return () => media.removeEventListener('change', change);
  }, []);
  const enterpriseSpace = Boolean(market.tenant && market.tenant.type!=='个人');
  const tenantShell = useRef(null);
  const getTenantPopupContainer = useCallback(() => tenantShell.current ?? document.body, []);
  const currentNav = tenantXa26 ? tenantXa26ActiveItem(activePage,personal,xaProjectMode) : consoleActiveItem(activePage,personal);
  const tenantNavigationDestination = item =>
    item === '项目管理' ? [tenantXa26 && projectTenant.canCreateProject ? 'projects' : 'my-projects',{}]
      : tenantXa26 && item === '模型体验' ? ['experience',{task:'text'}]
      : item === '使用设置' ? ['project-settings',{}] : frontDestination(item);
  const navigateTenant = item => {
    if (tenantXa26 && xaProjectMode && item === '首页' && project) return openProjectTab(project,'overview');
    const [page, params] = tenantNavigationDestination(item);
    if (tenantXa26) {
      if (!xaProjectMode && ['usage-statistics','call-logs'].includes(page)) return openProjectPage(undefined,page,{scope:'space'});
      if (!['home','projects','my-projects','organization-members'].includes(page)) {
        return openProjectPage(xaProjectMode || projectPages.has(page) ? project : undefined,page,params);
      }
    }
    openProjectPage(projectPages.has(page) ? project : undefined, page, params);
  };
  const changeCurrentProject = id => {
    const next=activeProjects.find(row=>row.id===id);
    if (!next) return;
    if (tenantXa26 && xaProjectMode && !projectPages.has(activeRoute)) {
      const params = new URLSearchParams(location.search);
      params.delete('project');
      params.delete('page');
      openProjectPage(next,activeRoute,Object.fromEntries(params));
    } else if (!personal && workspaceRoute) {
      const scope = projectList==='my-projects' && projectTenant.canCreateProject && !projectTenant.accountProjects.some(row=>row.id===id)
        ? 'projects' : projectList;
      openProjectTab(next,projectScope.view || (tenantXa26 ? 'general' : 'members'),scope);
    }
    else if (projectPages.has(activeRoute) && !spaceLogs) {
      openProjectPage(next,activeRoute,{...routeParams,...(projectScope.view ? {view:projectScope.view} : {}),
        ...(activeRoute==='smart-route' ? (projectScope.routing.type==='preset' ? {routeType:'preset'} :
          projectScope.routing.settings ? {routing:'settings',strategy:projectScope.routing.strategy} : {}) : {})});
    } else selectProject(next.id);
  };
  useEffect(() => {
    if (owner && enterpriseSpace && !projectTenant.canCreateProject && activeRoute==='projects') openProjectPage(undefined,'my-projects',{},true);
  }, [projectTenant.canCreateProject, enterpriseSpace, activeRoute, owner]);
  useEffect(() => {
    const sync = () => {
      if (location.hash.startsWith("#/admin") && !location.hash.startsWith("#/admin-2")) {
        location.hash = "/admin-2/dashboard";
        return;
      }
      setAdmin(modeFromHash());
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  const canLeavePlatformPage = () => (!routingDirty.current && !adminDraftDirty.current)
    || window.confirm(english ? 'Discard unsaved changes?' : '放弃未保存的修改？');
  const clearPlatformDrafts = () => {
    routingDirty.current = false;
    adminDraftDirty.current = false;
  };
  const confirmPlatformNavigation = (event) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (!canLeavePlatformPage()) {
      event.preventDefault();
    } else {
      clearPlatformDrafts();
    }
  };
  const signOutAdmin = async () => {
    if (!canLeavePlatformPage()) return;
    await market.logout();
    clearPlatformDrafts();
    openLogin(LOGIN_BASE);
  };
  const toggleFilter = (group, value) =>
    setFilters((current) => ({
      ...current,
      [group]: current[group] === value ? "" : value,
    }));
  const marketAuthors = new Map(), marketSeries = new Map();
  for (const model of models) {
    const item = model.classification;
    if (item?.authorId) marketAuthors.set(item.authorId, item.author);
    if (item?.seriesId && (!filters.author || item.authorId === filters.author)) {
      marketSeries.set(item.seriesId, filters.author ? item.series : `${item.series} · ${item.author}`);
    }
  }
  const meta = m => ({ task: m.type === 'visual' ? [m.outputModalities?.includes('图片') && '图像', m.outputModalities?.includes('视频') && '视频'].filter(Boolean)
    : ({ text: ['文本与代码'], multimodal: ['多模态', '文本与代码'], image: ['图像'], video: ['视频'], voice: ['音频'], audio: ['音频'], embedding: ['向量'], rerank: ['重排'] })[m.type] || [], input: m.input, output: m.outputModalities, author: m.classification?.authorId });
  const visible = useMemo(
    () =>
      models
        .filter((m) => {
          const data = meta(m);
          return (
            [m.name, ...m.services.map(service => service.callId)].some(value => String(value ?? '').toLowerCase().includes(query.trim().toLowerCase())) &&
            Object.entries(filters).every(
              ([group, value]) =>
                !value ||
                (group === "context"
                  ? m.contextTokens != null && m.contextTokens / 1024 <= Number(value)
                  : group === "series"
                  ? m.classification?.seriesId === value
                  : group === "provider"
                  ? m.providers.has(value)
                  : Array.isArray(data[group])
                    ? data[group].includes(value)
                    : data[group] === value),
            )
          );
        })
        .sort((a, b) =>
          sortMode === "recommended"
            ? (b.heat ?? 0) - (a.heat ?? 0)
            : sortMode === "updated"
            ? (b.updatedAt || b.releaseDate || b.date).localeCompare(a.updatedAt || a.releaseDate || a.date)
            : (b.releaseDate || b.date).localeCompare(a.releaseDate || a.date),
        ),
    [query, filters, sortMode, models],
  );
  const option = (group, value, label = value) => {
    const selected = filters[group] === value;
    return <SemiButton key={value} className="filter-option" size="small"
      type={selected ? 'primary' : 'tertiary'} theme={selected ? 'light' : 'borderless'}
      aria-pressed={selected} onClick={() => group === 'author'
        ? setFilters(current => ({ ...current, author: current.author === value ? '' : value, series: '' }))
        : toggleFilter(group, value)}>{label}</SemiButton>;
  };
  const resetFilters = () => { setFilters({}); setQuery(""); };
  const catalogueFilters = (<div className="catalogue-filters" id="catalogue-filters">
                <div className="filter-heading">
                  <h3>模型筛选</h3>
                  <SemiButton size="small" theme="borderless"
                    onClick={resetFilters}
                    disabled={!query.trim() && !Object.values(filters).some(Boolean)}
                  >
                    重置
                  </SemiButton>
                </div>
                <FilterSection title="任务分类" count={filters.task ? 1 : 0} icon={tenantXa26 && 'modelFunc.svg'}>
                  {[
                    "多模态",
                    "文本与代码",
                    "图像",
                    "视频",
                    "音频",
                    "音乐",
                    "向量",
                    "重排",
                    "3D",
                  ].map((x) => option("task", x))}
                </FilterSection>
                <FilterSection title="输入" count={filters.input ? 1 : 0} icon={tenantXa26 && 'modelInput.svg'}>
                  {["文本", "图像", "音频", "视频"].map((x) =>
                    option("input", x),
                  )}
                </FilterSection>
                <FilterSection title="输出" count={filters.output ? 1 : 0} icon={tenantXa26 && 'modelOutput.svg'}>
                  {["文本", "图像", "音频", "视频"].map((x) =>
                    option("output", x),
                  )}
                </FilterSection>
                <FilterSection title={`上下文上限：${filters.context || 1024}K`}>
                  <div className="range-values">
                    <span>4K</span>
                    <span>1M</span>
                  </div>
                  <Suspense fallback={null}>
                    <CatalogueSlider
                      className="filter-range"
                      min={4}
                      max={1024}
                      value={filters.context || 1024}
                      onChange={context => setFilters(current => ({...current, context}))}
                      aria-label="上下文长度上限"
                    />
                  </Suspense>
                </FilterSection>
                <FilterSection title="模型作者" count={filters.author ? 1 : 0}>
                  {[...marketAuthors].map(([id, name]) => option("author", id, name))}
                </FilterSection>
                {marketSeries.size > 0 && <FilterSection title="模型系列" count={filters.series ? 1 : 0} icon={tenantXa26 && 'modelSeries.svg'}>
                  {[...marketSeries].map(([id, name]) => option("series", id, name))}
                </FilterSection>}
                <FilterSection
                  title="推理服务商"
                  count={filters.provider ? 1 : 0}
                  icon={tenantXa26 && 'modelProvider.svg'}
                >
                  {[...marketProviders].map(([id, name]) => option("provider", id, name))}
                </FilterSection>
              </div>);
  const filterLabels = {task:'任务分类', input:'输入', output:'输出', context:'上下文上限', author:'模型作者', provider:'推理服务商', series:'模型系列'};
  const activeFilters = Object.entries(filters).filter(([, value]) => Boolean(value));
  const removeFilter = group => setFilters(current => { const next = {...current}; delete next[group]; return next; });
  const requestMarketOrder = service => projectTenant.canManage ? setMarketAction({kind:'order',service}) :
    setEntryChoice({kind:'blocked',message:'请联系企业管理员订购此模型服务。'});
  const marketSortOptions = tenantXa26 ? [{value:'updated',label:'最近更新'},{value:'latest',label:'最近发布'},{value:'recommended',label:'最受欢迎'}] :
    [{value:'latest',label:'最近发布'},{value:'recommended',label:'推荐'}];
  const catalogueToolbar = <section className="catalogue-tools" aria-label="模型查找">
    <div className="catalogue-toolbar">
      <SemiButton id="catalogue-filter-toggle" type="tertiary" icon={tenantXa26 ? <img src={A+'tenant-xa26/market/filter.png'} width="16" height="16" alt=""/> : <SlidersHorizontal size={16}/>}
        aria-expanded={filtersExpanded} aria-controls={!compactFilters || filtersExpanded ? 'catalogue-filters' : undefined}
        onClick={() => setFiltersExpanded(value => !value)}>
        {tenantXa26 ? filtersExpanded ? '收起筛选器' : '展开筛选器' : filtersExpanded ? '收起筛选' : '展开筛选'}{activeFilters.length > 0 && (tenantXa26 ? ` (${activeFilters.length})` : ' · ' + activeFilters.length)}
      </SemiButton>
      {compactFilters && <SideSheet visible={filtersExpanded} title="模型筛选" placement="left"
        width="min(320px, 90vw)" className="catalogue-filter-drawer" closeOnEsc
        onCancel={() => setFiltersExpanded(false)}
        afterVisibleChange={visible => { if (!visible) document.getElementById('catalogue-filter-toggle')?.focus(); }}>
        {catalogueFilters}
      </SideSheet>}
      <SemiInput className="catalogue-search" aria-label="搜索模型"
        prefix={tenantXa26 ? undefined : <Search size={16} aria-hidden="true"/>}
        suffix={tenantXa26 ? <button className="market-search-submit" type="button" aria-label="搜索" onClick={market.refresh}><Search size={16} aria-hidden="true"/></button> : undefined}
        onEnterPress={tenantXa26 ? market.refresh : undefined}
        value={query} placeholder={tenantXa26 ? '请输入模型展示名称' : '搜索模型名称或模型 ID'} onChange={setQuery} showClear />
      <span id="catalogue-sort-label" className="sr-only">模型排序</span>
      <SemiSelect aria-labelledby="catalogue-sort-label" value={sortMode} onChange={setSortMode}
        optionList={marketSortOptions} />
      {!tenantXa26 && <><span id="catalogue-scope-label" className="sr-only">模型目录范围</span>
      <SemiSelect aria-labelledby="catalogue-scope-label" value={catalogueScope} onChange={setCatalogueScope}
        optionList={[{value:'showcase',label:'精选模型'},{value:'all',label:'全部模型'}]} /></>}
      {(!market.loading || tenantXa26) && !market.error && <span className="catalogue-count" role="status">
        {!tenantXa26 && (query.trim() || activeFilters.length) ? '找到 ' : '模型 '}{visible.length} 个
      </span>}
      {tenantXa26 && <SemiButton className="tenant-xa26-market-refresh" type="tertiary" icon={<RefreshCw size={15}/>}
        disabled={market.loading} onClick={market.refresh}>刷新</SemiButton>}
    </div>
    {(query.trim() || activeFilters.length > 0) && <div className="catalogue-conditions" aria-label="已选条件">
      <span>已选条件</span>
      {query.trim() && <SemiButton size="small" type="tertiary" aria-label="移除搜索条件" icon={<X size={12}/>} iconPosition="right"
        onClick={() => setQuery('')}>搜索：{query.trim()}</SemiButton>}
      {activeFilters.map(([group,value]) => <SemiButton key={group} size="small" type="tertiary"
        aria-label={'移除' + (filterLabels[group] || group) + '条件'} icon={<X size={12}/>} iconPosition="right"
        onClick={() => removeFilter(group)}>{filterLabels[group] || group}：{group === 'provider' ? marketProviders.get(value) || '服务商已不可用' : value}{group === 'context' ? 'K' : ''}</SemiButton>)}
      <SemiButton theme="borderless" size="small" onClick={resetFilters}>清空</SemiButton>
    </div>}
  </section>;

  const marketTabs = <SemiTabs className="console-market-tabs" aria-label="模型广场"
    activeKey={activePage==='模型排行' ? 'model-ranking' : 'model-market'}
    tabList={[{itemKey:'model-market',tab:'模型列表'},{itemKey:'model-ranking',tab:'模型排行'}]}
    onChange={page=>openProjectPage(xaProjectMode ? project : undefined,page)} />;
  const xaRail = collapsed => !personal && <div className="tenant-xa26-rail-context" data-project-mode={xaProjectMode}>
    <div className="tenant-xa26-rail-control">
    {xaProjectMode && <SemiButton className="tenant-xa26-rail-back" theme="borderless" type="tertiary"
      aria-label="返回全局概览" title="返回全局概览" icon={<ChevronLeft size={16} aria-hidden="true"/>}
      onClick={()=>openProjectPage(undefined,'home')}/>}
    <SemiSelect size="small" className="tenant-xa26-project-picker" aria-label={xaProjectMode ? '当前项目' : '项目空间筛选'}
      multiple={!xaProjectMode} showClear={!xaProjectMode} maxTagCount={1}
      value={xaProjectMode ? selectedProject || undefined : xaProjectIds}
      placeholder={xaProjectMode ? '选择项目' : '全部项目空间'}
      disabled={!owner || !(xaProjectMode ? activeProjects : xaScopeProjects).length}
      onChange={xaProjectMode ? changeCurrentProject : changeXaProjectFilter}
      dropdownMatchSelectWidth={false} dropdownStyle={{minWidth:160}}
      prefix={collapsed || !xaProjectMode ? <Xa26NavigationIcon name="folder"/> : undefined}
      optionList={(xaProjectMode ? activeProjects : xaScopeProjects).map(row=>({value:row.id,label:row.name}))}/>
    </div>
  </div>;
  const experienceTabs = tenantXa26 && <SemiTabs className="tenant-xa26-experience-tabs" aria-label="模型体验类型"
    activeKey={routeParams.task} tabList={Object.entries(experiencePages).map(([itemKey,tab])=>({itemKey,tab}))}
    onChange={task=>openProjectPage(project,'experience',{task})}/>;
  const renderProjectWorkspace = (dialogProject, dialogTab) => <ProjectWorkspace
    key={owner+':'+projectList+(dialogProject ? ':'+dialogProject.id+':'+dialogTab : '')} tenant={projectTenant}
    xa26={tenantXa26} xa26Dialog={Boolean(dialogProject)} onBack={dialogProject ? ()=>setXaProjectDialog(null) : undefined}
    view={dialogProject ? 'detail' : !personal ? tenantXa26 && projectScope.view==='overview' ? 'overview' : 'detail'
      : activeRoute==='project-settings' ? 'settings' : 'overview'}
    initialTab={dialogProject ? dialogTab : projectScope.view || (activeRoute==='project-settings' ? 'settings' : 'overview')}
    listMode={dialogProject ? xaHomeProjectList : projectList}
    projectId={dialogProject?.id || (detailRoute ? projectScope.id || detailProject?.id : undefined)}
    currentProjectId={selectedProject} onSelect={selectProject}
    onAllocate={dialogProject?.canEdit ? () => setXaProjectDialog({owner,project:dialogProject,assign:true,fromDetail:true}) : undefined}
    initialAction={projectAction} onActionClose={()=>setProjectAction(null)}
    onOpen={enterProject} onList={dialogProject ? ()=>setXaProjectDialog(null) : ()=>openProjectPage(undefined,projectList)}
    onListModeChange={page=>openProjectPage(undefined,page)} onExperience={projectExperience}
    onNavigate={(row,page,params)=>page==='tab' ? openProjectTab(row,params.view,projectList)
      : page==='overview' ? openProjectTab(row,'overview',dialogProject ? xaHomeProjectList : projectList)
      : page==='keys' ? openProjectPage(row,'api-keys',params)
      : page==='market' ? openProjectPage(row,'model-market')
      : openProjectPage(row,page==='usage' ? 'usage-statistics' : 'call-logs',params)} />;
  const loginPage = auth.route === 'login' || auth.route === 'password';
  const platformName = english && admin === 'v2' ? PLATFORM_EN_NAME : PLATFORM_NAME;
  const configuredBrand = admin === 'v2' ? site.workbenchName : site.userConsoleName;
  const defaultBrand = admin === 'v2' ? DEFAULT_WORKBENCH_NAME : DEFAULT_USER_CONSOLE_NAME;
  const platformBrand = configuredBrand && configuredBrand !== defaultBrand ? configuredBrand : platformName;
  const defaultLogo = auth.route ? DEFAULT_SITE_LOGO : PLATFORM_LOGO;
  const platformLogo = site.logo && site.logo !== DEFAULT_SITE_LOGO ? site.logo : defaultLogo;
  const siteLogo = <img src={platformLogo} alt="" onError={event => restoreSiteImage(event, defaultLogo)}/>;
  const platformBrandContent = <>
    {admin === 'v2' ? <span className="xa24-brand-logo">{siteLogo}</span> : siteLogo}
    <span>{platformBrand}</span>
  </>;
  const platformTab = admin === 'v2' ? 'workbench' : ['model-market', 'model-detail', 'model-ranking'].includes(activeRoute) ? 'market' : 'console';
  const xaClass = tenantXa26 ? ' tenant-xa26' + (xaWelcome ? ' tenant-xa26-welcome' : '') : '';
  const adminBannerControls = admin === "v2" && <div className="admin-banner-controls" ref={setAdminBannerTarget}/>;
  const shell = (
    <AdminUIContext.Provider value={admin === "v2"}><div ref={tenantShell} className={`app-shell ${admin === "front" ? "tenant-semi" : "xa24-admin xa28-admin"} ${auth.route ? "auth-shell auth-enterprise-shell" : ""}${xaClass}`}>
      {loginPage ? <PortalLoginHeader><PrototypeUiSwitch/></PortalLoginHeader> : <header className={admin === "v2" ? "admin-banner xa24-topbar" : !auth.route ? "tenant-banner" : undefined}>
        {auth.route ? <div className="brand-mark">{siteLogo}<span>{site.userConsoleName || DEFAULT_USER_CONSOLE_NAME}</span></div>
          : <a className="brand-mark" href="/" onClick={confirmPlatformNavigation}>{platformBrandContent}</a>}
        {!auth.route && <nav className="moma-platform-nav" aria-label={english && admin === 'v2' ? 'Platform navigation' : '平台导航'}>
          {platformNavigation(appBase, platformTab, {
            english: english && admin === 'v2',
            canAccessWorkbench: Boolean(auth.adminAccount),
            workbenchRole: auth.adminAccount?.role,
          }).map(item => (
            <a key={item.id} href={item.href} aria-current={item.current ? 'page' : undefined}
              onClick={admin === 'v2' && item.id === 'workbench' ? undefined : confirmPlatformNavigation}>{item.label}</a>
          ))}
        </nav>}
        <div className="top-actions">
          <div className="banner-version-tools">
            <PrototypeUiSwitch english={admin === 'v2' && english}/>
            {admin === 'front' && <DevelopmentNotes/>}
          </div>
          {admin === 'front' && !waitingForSession && <AuthBanner auth={auth} market={market}
            demoHref={!auth.route && market.tenant ? '?' + new URLSearchParams({demo:'roles',role:demoRole,view:demoView}) : undefined}
            onSwitchSpace={()=>openProjectPage(undefined,'home',{},true)}/>}
          {adminBannerControls}
        </div>
      </header>}
      {admin === "front" && !auth.route && !waitingForSession && !xaWelcome && (
        <ConsoleNavigation personal={personal} internal={internal} canManage={projectTenant.canManage} canManageOrganization={Boolean(owner && projectTenant.canManageOrganization)} projectId={selectedProject}
          projects={activeProjects} enabled={Boolean(owner)} onProjectChange={changeCurrentProject}
          {...(tenantXa26 ? {
            xa26:true, heading:'租户控制台', showProjectPicker:false, leading:xaRail,
            groups:tenantXa26Navigation({personal,internal,canManage:projectTenant.canManage,
              canManageOrganization:Boolean(owner && projectTenant.canManageOrganization),projectMode:xaProjectMode})
              .map(group => ({ ...group, items: group.items.filter(item => profileAllowsTenantPage(appProfile, tenantNavigationDestination(item)[0])) }))
              .filter(group => group.items.length),
            labels:{'API 密钥':'API Key 管理', ...(xaProjectMode ? {} : {首页:'全局概览',项目管理:'项目空间'})},
          } : {})}
          active={currentNav} navigate={navigateTenant} icons={navIcons}/>
      )}
      {admin === 'front' && <TenantAnnouncementDialog
        accountId={!auth.route && market.tenant ? market.account?.id : undefined}
        getPopupContainer={getTenantPopupContainer}/>}
      <main key={auth.route ? "auth" : admin === "front" ? owner || "anonymous" : "admin"} className={admin !== "front" ? "admin-main" : "front-main"}>
        {admin === 'front' && !auth.route && !detailRoute && projectPages.has(activeRoute) && !spaceLogs && !xaSpaceUsage && project?.canManage &&
          <div className="project-page-notice"><ProjectBudgetNotice project={project} spend={projectTenant.projectBudgets?.[project.id]} /></div>}
        {admin === 'front' && entryChoice && <Modal visible title={entryChoice.kind==='project' ? '选择体验项目' : '模型体验'} footer={null}
          onCancel={()=>setEntryChoice(null)} className="project-modal">
          {entryChoice.message && <p role="status">{entryChoice.message}</p>}
          {entryChoice.kind==='project' && (activeProjects.length ? <div><span id="experience-project-label">体验项目</span><SemiSelect aria-labelledby="experience-project-label" placeholder="选择项目"
            optionList={activeProjects.map(row=>({value:row.id,label:row.name}))}
            onChange={id=>beginExperience(entryChoice.service,activeProjects.find(row=>row.id===id))}/></div> : <p>暂无可访问的项目，请联系企业管理员。</p>)}
          {entryChoice.kind==='models' && entryChoice.project.canManage && <SemiButton theme="solid"
            onClick={()=>{openProjectPage(entryChoice.project,'project-models');setEntryChoice(null);}}>配置模型权限</SemiButton>}
          {entryChoice.kind==='order' && <SemiButton theme="solid" onClick={()=>{setMarketAction({kind:'order',service:entryChoice.service});setEntryChoice(null);}}>订购模型</SemiButton>}
        </Modal>}
        <Suspense fallback={<p className="route-loading" role="status">正在加载页面…</p>}>
        {waitingForSession ? (
          <CustomerSessionGate auth={auth} market={market} />
        ) : auth.route ? (
          <AuthExperience key={auth.route} auth={auth} market={market} />
        ) : admin === "v2" && auth.checkingAdmin ? (
          <p className="route-loading" role="status">正在检查登录状态…</p>
        ) : admin === "v2" ? (
          <AdminConsoleV2 license={license} english={english} changeLanguage={changeLanguage} bannerTarget={adminBannerTarget}
            workbenchName={workbenchName} adminAccount={auth.adminAccount} draftDirty={adminDraftDirty}
            onSignOut={auth.adminAccount ? signOutAdmin : undefined} />
        ) : internal && ['model-order','billing'].includes(activeRoute) ? (
          <div className="project-panel project-experience-empty"><h2>企业内用</h2><p>模型使用权限由项目管理员分配。</p>
            <SemiButton theme="solid" onClick={()=>openProjectPage(undefined,'model-market')}>返回模型广场</SemiButton></div>
        ) : projectRequired ? (
          <div className="project-panel project-experience-empty"><h2>{activePage}</h2>
            <p role="status">{projectTenant.error || (!owner ? '正在加载项目…' : projectScope.id ? '当前项目不可用，请重新选择。' : '请先选择项目。')}</p>
            <SemiButton theme="solid" onClick={personal ? projectTenant.reload : () => openProjectPage()}>{personal ? '重新加载' : '前往项目'}</SemiButton>
          </div>
        ) : tenantXa26 && personal && activeRoute === 'home' ? (
          <p className="route-loading" role="status">{projectTenant.error || (owner && !project ? '当前个人空间的默认项目不可用。' : '正在加载默认项目…')}</p>
        ) : xaWelcome ? (
          <><TenantXa26Home tenant={projectTenant} internal={internal} projects={xaScopeProjects}
            projectIds={xaProjectIds} onProjectFilterChange={changeXaProjectFilter}
            onOrder={!internal && projectTenant.canManage ? row => window.open(appBase+'order/serviceOrder/?'+new URLSearchParams({project:row.id}),'_blank','noopener,noreferrer') : undefined}
            onOpenProject={row=>openProjectTab(row,'overview',xaHomeProjectList)}
            onProjectSettings={row=>setXaProjectDialog({owner,project:row})}
            onAssignProject={projectTenant.canCreateProject ? row=>setXaProjectDialog({owner,project:row,assign:true}) : undefined}
            onDeleteProject={row=>setXaProjectDialog({owner,project:row,delete:true})}
            onCreateProject={projectTenant.canCreateProject ? ()=>setXaProjectDialog({owner,create:true}) : undefined}
            onPage={(page,params={})=>openProjectPage(undefined,page === 'projects' && !projectTenant.canCreateProject ? 'my-projects' : page,
              ['call-logs','usage-statistics'].includes(page) ? {...params,scope:'space'} : params)}/>
            {xaDialog?.create && projectTenant.canCreateProject && <ProjectCreateDialog tenant={projectTenant}
              onClose={()=>setXaProjectDialog(null)} onCreated={row=>openProjectTab(row,'overview','projects')}/>}
            {xaDialog?.delete && projectTenant.canCreateProject &&
              <ProjectLifecycleDialog tenant={projectTenant} project={xaDialog.project} intent="delete"
                onClose={()=>setXaProjectDialog(null)} onDone={()=>setXaProjectDialog(null)} />}
            {xaDialog?.assign && xaDialog.project.canEdit && <ProjectAllocationDialog tenant={projectTenant} project={xaDialog.project}
              onClose={()=>setXaProjectDialog(xaDialog.fromDetail ? {owner,project:xaDialog.project} : null)} />}
            {xaDialog?.project && !xaDialog.delete && !xaDialog.assign && renderProjectWorkspace(xaDialog.project,'general')}
          </>
        ) : activePage === "首页" ? (
          <ConsoleHome tenant={projectTenant} personal={personal} internal={internal}
            models={marketModels(owner ? internal ? [
              ...projectTenant.services.filter(service => !service.independentService),
              ...marketServices.filter(service => service.independentService),
            ] : projectTenant.services : [],'all')}
            onOpenModel={model=>openModelDetails(null,model)}
            onPage={page=>openProjectPage(projectPages.has(page) ? project : undefined,page)} />
        ) : activePage === "空间总览" ? (
          <UsageStatistics key={owner+':space-overview'} overview
            onSpaceLogs={enterpriseSpace ? ()=>openProjectPage(undefined,'call-logs',{scope:'space'}) : undefined}/>
        ) : activeRoute === 'organization-members' ? (
          <div className="project-workspace">
            <FrontPageHeader title="组织及成员" description={market.tenant?.name}/>
            <OrganizationWorkspace key={owner} tenant={projectTenant} tab={new URLSearchParams(location.search).get('tab')}
              onTabChange={tab=>openProjectPage(undefined,'organization-members',{tab})}/>
          </div>
        ) : workspaceRoute ? (
          renderProjectWorkspace()
        ) : projectConfigPages.includes(activeRoute) ? (
          <div className="project-workspace">
            <FrontPageHeader title={activePage} description={project.name} />
            {project.canManage && activeRoute === 'project-models' ? <ProjectModels key={project.id} tenant={projectTenant} project={project}
              onExperience={service=>projectExperience(project,service)} />
              : project.canManage ? <ProjectSettings key={project.id+':'+activeRoute} tenant={projectTenant} project={project}
                mode={activeRoute==='project-logs' ? 'logs' : 'audit'} />
              : <p role="status">只有项目管理员可以查看此配置。</p>}
          </div>
        ) : activePage === "模型详情" ? (
          <>{market.loading || market.error ? <p className="content" role="status">{market.error || '正在加载模型广场…'}</p> : <MarketModelDetail
            usageRecords={owner ? projectTenant.requests : null} services={marketServices} cards={market.cards} selected={selected} onSelect={selectDetailService}
            onBack={returnToMarket} onExperience={beginExperience} onOpenKeys={owner ? ()=>navigateTenant('API 密钥') : undefined}
            onRefreshKeys={tenantXa26 ? projectTenant.reload : undefined}
            onOpenOrders={tenantXa26 && !internal && projectTenant.canManage ? ()=>openProjectPage(project,'model-order') : undefined}
            projectKeys={tenantXa26 && project ? projectTenant.keys.filter(row=>row.projectId===project.id &&
              (row.billingType || '按量付费')==='按量付费' && !row.subscriptionId)
              .sort((a,b)=>(b.createdAt || '').localeCompare(a.createdAt || '')).slice(0,3)
              .map(({id,name,description,createdAt,secretPreview})=>({id,name,description,createdAt,secretPreview})) : []}
            onOrder={requestMarketOrder}/>}
          {marketAction && <MarketAction key={marketAction.kind+marketAction.service.id} action={marketAction} market={market} project={project} close={()=>setMarketAction(null)}/>}</>
        ) : activePage === "智能路由" ? (
          <SmartRouting key={JSON.stringify([owner, selectedProject])}
            tenant={projectTenant} projectId={selectedProject}
            view={projectScope.routing} setDirty={setRoutingDirty}
            navigate={(params,replace) => openProjectPage(project,'smart-route',params,replace)}
            saveRoute={(input, revision) => projectTenant.command('routes', {...input,projectId:selectedProject}, revision)}
            apiUrl={location.origin + '/api/v1/chat/completions'}
            openOrders={() => openProjectPage(undefined,'billing')}
            openExperience={route => openProjectPage(project, 'experience', { task:'text',service:route.callId })}
            openKeys={id => openProjectPage(projectTenant.projects.find(row => row.id === id), 'api-keys')} />
        ) : activePage === "模型排行" ? (
          <>{!tenantXa26 && marketTabs}<ModelRanking xa26={tenantXa26} /></>
        ) : tenantXa26 && activePage === "Token 计算器" ? (
          <RoleDemoTools page="token-calculator"/>
        ) : activePage === "工具接入" ? (
          <Suspense fallback={<p role="status">正在加载工具接入指南…</p>}>
            <ToolConnection onKeys={()=>navigateTenant('API 密钥')} onModels={()=>openProjectPage(undefined,'model-market')} />
          </Suspense>
        ) : activePage === "文本生成" ? (
          textCompare ? (
            <>{experienceTabs}<ModelComparison key={owner+':'+selectedProject} owner={owner} project={project} internalProjectServices={internalProjectServices}
              initialModels={Array.isArray(textCompare) ? textCompare : undefined}
              onBack={() => setTextCompare(false)}
            /></>
          ) : (
            <TextExperience key={`${owner}:text:${selectedProject}:${entryService}`} owner={owner} initialServiceId={entryService} project={project}
              experienceTabs={experienceTabs}
              internalProjectServices={internalProjectServices}
              tenantRoutes={projectTenant.routes.filter(row=>row.projectId===selectedProject)}
              onReturnToRouting={() => openProjectPage(project, 'smart-route', entryService.startsWith('@preset/') ? {preset:entryService} :
                entryService === 'moma/auto' ? {} : {routing:'settings'})}
              imageUploadEnabled
              title="文本生成"
              onCompare={models => setTextCompare(models || true)}
            />
          )
        ) : activePage === "图片生成" || activePage === "视频生成" ? (
          <>{experienceTabs}<ModelExperience
            key={`${owner}:${activePage}:${selectedProject}:${entryService}`} owner={owner} initialServiceId={entryService} project={project}
            internalProjectServices={internalProjectServices}
            kind={activePage === "图片生成" ? "image" : "video"}
            groupLabel={activePage}
          /></>
        ) : activePage === "语音识别" ? (
          <>{experienceTabs}<ModelExperience
            key={`${owner}:voice:${selectedProject}:${entryService}`} owner={owner} initialServiceId={entryService} project={project}
            internalProjectServices={internalProjectServices}
            kind="voice"
            groupLabel="语音识别"
          /></>
        ) : activePage === "订购与账单" ? (
          <WorkspaceBilling key={owner} tenant={owner ? projectTenant : { ...projectTenant, identity: null }} orders={owner ? market.orders : []}
            onOrder={kind=>openProjectPage(undefined,'model-order',{ checkout:kind })}/>
        ) : activePage === "模型订购" ? (
          <ModelOrderList key={owner + ':' + (checkoutKind || '')} auth={auth} projectId={selectedProject}
            initialCheckout={Object.hasOwn(MODEL_ORDER_BILLING_TYPES, checkoutKind) ? MODEL_ORDER_BILLING_TYPES[checkoutKind] : undefined}/>
        ) : activePage === "账户管理" ? (
          <AuthExperience auth={{ ...auth, route:"account",close:()=>openProjectPage(undefined,'home') }} market={market} accountTitle="账户管理" />
        ) : activePage === "API 密钥" ? (
          <UnifiedApiKeys key={project?.id || "no-project"} project={project} internal={internal} onProjects={() => openProjectPage()}
            onExperience={tenantXa26 && project ? () => openProjectPage(project,'experience',{task:'text'}) : undefined}
            onModels={project?.canManage ? () => openProjectPage(project,'project-models') : undefined}
            onAudit={() => openProjectPage(project,'project-audit')} />
        ) : activePage === "调用观测" || activePage === "用量统计" ? (
          <UsageStatistics key={activeRoute+':'+owner+':'+(xaSpaceUsage ? xaProjectIds.join(',') : selectedProject)}
            observation={activePage==='调用观测'} projectScope={reportScope}/>
        ) : activePage === "调用日志" ? (
          <CallLogs key={owner+':'+(spaceLogs ? 'space:'+xaProjectIds.join(',') : reportScope.id+':'+reportScope.requestId)}
            projectId={spaceLogs ? '' : reportScope.id} requestId={spaceLogs ? '' : reportScope.requestId} space={spaceLogs}
            projectIds={tenantXa26 && spaceLogs ? xaProjectIds : undefined}
            openRetention={row=>openProjectPage(row,'project-logs')} />
        ) : (
          <><MarketCatalogue models={visible} featured={tenantXa26 ? models.filter(model=>!model.preview && model.services.length)
            .sort((a,b)=>(b.heat ?? 0)-(a.heat ?? 0)).slice(0,4) : []} modelTabs={marketTabs} toolbar={catalogueToolbar}
            filters={catalogueFilters} compactFilters={compactFilters} filterExpanded={filtersExpanded}
            loading={market.loading} error={market.error} filtered={Boolean(query.trim() || activeFilters.length)}
            onReset={resetFilters} onDetails={openModelDetails} onOrder={requestMarketOrder} onExperience={beginExperience}/>
          {marketAction && <MarketAction key={marketAction.kind+marketAction.service.id} action={marketAction} market={market} project={project} close={()=>setMarketAction(null)}/>}</>
        )}
        </Suspense>
      </main>


    </div></AdminUIContext.Provider>
  );
  return admin === "front" ? <ConfigProvider locale={zhCN} getPopupContainer={getTenantPopupContainer}>
    <TenantXa26Context.Provider value={tenantXa26}>{shell}</TenantXa26Context.Provider>
  </ConfigProvider> : <ChannelLanguageContext.Provider value={english}>{shell}</ChannelLanguageContext.Provider>;
}

function subscribeAgreementRoute(update) {
  addEventListener('hashchange', update);
  return () => removeEventListener('hashchange', update);
}

function activeAgreementRoute() {
  return PRIVATE_SITE ? agreementFromHash(location.hash) : null;
}

function OpenTenantConsole({ href }) {
  useEffect(() => { location.replace(href); }, [href]);
  return <p className="route-loading"><a href={href}>打开租户控制台</a></p>;
}

export function App() {
  const documentKey = useSyncExternalStore(subscribeAgreementRoute, activeAgreementRoute);
  if (!location.hash) {
    const params = new URLSearchParams(location.search);
    if (location.pathname === appBase && params.get('demo') === 'roles') {
      return <Suspense fallback={<p role="status">正在加载角色演示…</p>}><RoleDemo icons={navIcons} /></Suspense>;
    }
    const standaloneOrder = location.pathname === appBase + 'order/serviceOrder/';
    if (standaloneOrder) params.set('page', 'model-order');
    if (location.pathname === appBase || standaloneOrder) {
      const page = params.get('page') || 'home';
      const href = profileAllowsTenantPage(appProfile, page) ? tenantXa27Location(appBase, params) : tenantXa27Location(appBase, '');
      if (href) return <OpenTenantConsole href={href} />;
    }
  }
  return documentKey ? <Suspense fallback={null}><PublicAgreement documentKey={documentKey} /></Suspense> : <PrototypeApp />;
}
