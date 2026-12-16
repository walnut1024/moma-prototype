import { displayLabel } from './display-label.mjs';
import TableFieldHelp from './components/TableFieldHelp';
import { callLogFieldHelp } from './components/call-log-field-help';
import {useTenantData} from './useTenantData';
import {tenantLogRecords} from './call-log-data.mjs';
import FrontPageHeader from "./components/FrontPageHeader";
import { FileText } from "lucide-react";
import { SemiDateRange as DateRange } from "./admin-v2/SemiAnalyticsFilters";
import { AdminSideSheet as SideSheet } from './admin-v2/AdminOverlay';
import { DEFAULT_PAGE_SIZE, FilterField, FilterPagination, FilterPresets, FilterReset } from "./components/FilterControls";
import { validAnalyticsRange } from "./admin-v2/analytics";
import { useContext, useState } from 'react';
import { Button, DatePicker, Input, Select, Table, Tabs, Tag } from '@douyinfe/semi-ui';
import { CalendarDays, Copy, Download, Eye, FileSearch, Maximize2, Minimize2, RefreshCw, RotateCcw, Search, WrapText } from 'lucide-react';
import SavedFilterViews from './components/SavedFilterViews';
import { defaultLogFilters, restoreLogFilters, logPeriod, filterLogRecords, logJSON, logStatuses, logsCSV, shanghaiDate } from './call-log-data.mjs';
import { maskApiKey } from './api-key-utils.mjs';
import { TenantXa26Context } from './tenant-xa26-context.mjs';
import { dateRange as inclusiveDateRange } from './usage-data.mjs';

function IconAction({ label, icon: Icon, ...props }) {
  return <Button theme="borderless" type="tertiary" size="small" icon={<Icon size={16} aria-hidden="true"/>}
    title={label} aria-label={label} {...props}/>;
}

function saveFile(content, name, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const anchor = document.createElement('a');
  anchor.href = url; anchor.download = name; anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const number = value => value == null ? '—' : value.toLocaleString('en-US');
const duration = value => value == null ? '—' : `${number(value)} ms`;
const onlineSource = source => source === '模型体验' ? '在线体验' : source;
const successful = status => status >= 200 && status < 300;
const measuredUsage = log => [
  ['总量',log.total,'Tokens'],['输入',log.input,'Tokens'],['输出',log.output,'Tokens'],
  ['图片（张）',log.images,''],['时长（秒）',log.seconds,''],['字符',log.characters,''],
].filter(([,value])=>value != null);

function Xa27LogDetailSection({ title, values }) {
  return <section className="xa27-log-detail-section"><h3>{title}</h3><dl>{values.map(([label,value])=>
    <div key={label}><dt>{label}</dt><dd>{value ?? '—'}</dd></div>)}</dl></section>;
}

function JSONCode({ text, wrap }) {
  return <pre className={`cl-json ${wrap ? 'cl-json-wrap' : ''}`} tabIndex={0} aria-label="原始日志 JSON"><code>{text.split('\n').map((line, index) => <span className="cl-code-line" key={index}><span className="cl-line-number" aria-hidden="true">{index + 1}</span><span>{line.split(/("(?:\\.|[^"\\])*"\s*:|"(?:\\.|[^"\\])*"|\b(?:true|false|null|\d+)\b)/g).map((token, i) => <span key={i} className={token.endsWith(':') ? 'cl-json-key' : token.startsWith('"') ? 'cl-json-string' : /^(true|false|null|\d+)$/.test(token) ? 'cl-json-value' : undefined}>{token}</span>)}</span></span>)}</code></pre>;
}

function LogDetail({ log, onClose, xa27 }) {
  const [expanded, setExpanded] = useState(false);
  const [tab, setTab] = useState('overview');
  const [wrap, setWrap] = useState(true);
  const [notice, setNotice] = useState('');
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); setNotice('已复制'); }
    catch { setNotice('复制失败，请选中文本后手动复制'); }
  }
  const [status, defaultError, suggestion] = logStatuses[log.status] || ['失败','','请联系管理员核对请求。'];
  const error = log.error || defaultError;
  const json = logJSON(log);
  return <SideSheet visible className={xa27 ? 'cl-drawer xa27-log-detail' : 'cl-drawer'} title={xa27?'详情':'请求详情'} placement="right"
    width={`min(${expanded ? 1040 : xa27 ? 820 : 740}px, 100vw)`} onCancel={onClose} maskClosable closeOnEsc
    maskStyle={xa27 ? {background:'rgba(31,31,33,.4)'} : undefined}>
    {!xa27 && <><div className="cl-drawer-head"><p>{log.billing} · {log.source}</p>
      <IconAction label={expanded ? '收起详情' : '展开详情'} icon={expanded ? Minimize2 : Maximize2} onClick={() => setExpanded(!expanded)} /></div>
    <div className="cl-request-id"><span>Request ID</span><code>{log.id}</code><IconAction label="复制 Request ID" icon={Copy} onClick={() => copy(log.id)} /></div></>}
    <Tabs className="cl-detail-tabs" activeKey={tab} onChange={value => { setTab(value); setNotice(''); }} keepDOM={false}
      tabBarExtraContent={tab === 'json' && <div className="cl-actions"><IconAction label="自动换行" icon={WrapText} aria-pressed={wrap} onClick={() => setWrap(!wrap)} /><IconAction label="复制 JSON" icon={Copy} onClick={() => copy(json)} /><IconAction label="下载 JSON" icon={Download} onClick={() => saveFile(json, `${log.id}.json`, 'application/json;charset=utf-8')} /></div>}>
      <Tabs.TabPane itemKey="overview" tab={xa27?'列表':'概览'} className="cl-detail-scroll">
        {xa27 ? <>
          <Xa27LogDetailSection title="基本信息" values={[[ '请求ID',<>{log.id}<IconAction label="复制 Request ID" icon={Copy} onClick={()=>copy(log.id)}/></>],['创建时间',log.time],['模型名称',log.modelName],['调用类型',onlineSource(log.source)],['API Key名称',log.keyName || '—']]}/>
          <Xa27LogDetailSection title="用量" values={measuredUsage(log).length
            ? measuredUsage(log).map(([label,value,unit])=>[label,`${number(value)}${unit ? ' '+unit : ''}`])
            : [['计量','—']]}/>
          <Xa27LogDetailSection title="性能" values={[[ '首包延迟',duration(log.first)],['总耗时',duration(log.duration)],['状态码',log.status]]}/>
          {error && <Xa27LogDetailSection title="请求失败" values={[[ '错误代码',error],['处理建议',suggestion]]}/>}
          <section className="xa27-log-detail-section"><h3>调用全文</h3>
            {log.requestBody || log.responseBody ? <dl>{[['请求内容',log.requestBody],['响应内容',log.responseBody]].map(([label,value])=>
              <div key={label}><dt>{label}</dt><dd>{value ?? '未采集'}</dd></div>)}</dl> : <p>暂无可查看的调用全文</p>}
          </section>
        </> : <>
        <section className={`cl-result ${log.status === 200 ? '' : 'cl-error'}`}><strong><span className="cl-dot" />{displayLabel(log.status, status)}</strong>{error && <><code>{error}</code><p>{suggestion}</p></>}</section>
        <section className="cl-detail-section"><h3>请求与归属</h3><dl>{[['请求开始时间', log.time], ['请求结束时间', log.finishedAt ?? '—'], ['模型 ID', log.model], ['请求来源', log.source], ['计费方式', log.billing], ['服务名称 / ID', [log.endpointName, log.endpointId].filter(Boolean).join(' / ') || '—'], ['套餐', log.resource || '—'], ['套餐 ID', log.resourceId ?? '—'], ['Key 名称/Key ID', log.keyName ? `${log.keyName}（${log.keyId}）` : '不适用'], ['API Key', maskApiKey(log.apiKey)], ['客户端 IP', log.clientIp ?? '—'], ['调用方式', log.stream ? '流式' : '非流式']].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></section>
        <section className="cl-detail-section"><h3>Token 用量</h3><dl className="cl-metrics">{[['输入 Tokens', log.input], ['输出 Tokens', log.output], ['缓存命中 Tokens', log.cache], ['总 Tokens', log.total], ['思考 Tokens', log.thinking]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{number(value)}</dd></div>)}</dl><p className="cl-muted">总 Tokens = 输入 + 输出；缓存命中已包含在输入中，不重复累加。{log.billing === 'Token Plan' && 'Token 用量不等同于套餐额度扣减。'}缺失字段显示 —。</p></section>
        <section className="cl-detail-section"><h3>时延与完成状态</h3><dl className="cl-metrics"><div><dt>首 Token 时延</dt><dd>{duration(log.first)}</dd></div><div><dt>总时延</dt><dd>{duration(log.duration)}</dd></div><div><dt>每 Token 输出时延</dt><dd>{duration(log.tpot)}</dd></div></dl><dl><div><dt>是否超时</dt><dd>{log.isTimeout == null ? '—' : log.isTimeout ? '是' : '否'}</dd></div><div><dt>是否取消</dt><dd>{log.isCanceled == null ? '—' : log.isCanceled ? '是' : '否'}</dd></div></dl></section>
        <details className="cl-more"><summary>接口与客户端</summary><dl><div><dt>接口路径</dt><dd>/v1/chat/completions</dd></div><div><dt>协议</dt><dd>{log.stream ? 'SSE' : 'HTTP'}</dd></div><div><dt>User-Agent</dt><dd>{log.userAgent ?? '—'}</dd></div></dl></details>
        <details className="cl-more"><summary>请求与响应内容</summary><dl><div><dt>请求内容</dt><dd>{log.requestBody ?? '未采集'}</dd></div><div><dt>响应内容</dt><dd>{log.responseBody ?? '未采集'}</dd></div></dl></details>
        </>}
      </Tabs.TabPane>
      <Tabs.TabPane itemKey="json" tab={xa27?'Json':'JSON'} className="cl-detail-scroll cl-json-panel"><JSONCode text={json} wrap={wrap} /></Tabs.TabPane>
    </Tabs>
    <div role="status" className="cl-feedback">{notice}</div>
  </SideSheet>;
}

export default function CallLogs({ billing = '全部', projectId, projectIds, requestId, space = false, openRetention }) {
  const xa26 = useContext(TenantXa26Context);
  const [today] = useState(shanghaiDate);
  const tenant=useTenantData();
  const project=tenant.projects.find(row=>row.id===projectId);
  const scopeDescription = project ? xa26 && billing === '全部' && tenant.canManage === false && project.canManage === false
    ? displayLabel(project.name, '仅我的记录') : '所属项目：' + project.name
    : !projectId ? '当前空间内你有权查看的调用记录'
    : tenant.error || (tenant.identity ? '当前空间无权访问此项目' : '正在加载项目…');
  const selectedProjects = new Set(projectIds);
  const requests = projectId ? tenant.requests.filter(row=>project && row.projectId===project.id)
    : selectedProjects.size ? tenant.requests.filter(row=>selectedProjects.has(row.projectId)) : tenant.requests;
  const records = tenantLogRecords({ ...tenant, requests });
  const defaults = { ...defaultLogFilters,
    ...(requestId ? { range:'custom', start:logPeriod('30',today).start, end:today }
      : xa26 && billing === '全部' ? {range:'custom',...inclusiveDateRange(7,new Date(`${today}T12:00:00+08:00`))}
      : {range:billing === '全部' ? '1' : '7'}),
    query:requestId || '',
  };
  const [draft, setDraft] = useState(defaults);
  const [filters, setFilters] = useState(defaults);
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(DEFAULT_PAGE_SIZE);
  const [selectedId, setSelected] = useState(requestId || null);
  const selected = records.find(row => row.id === selectedId);
  const [notice, setNotice] = useState('');
  const [dateError, setDateError] = useState('');
  const unified = billing === '全部';
  const xa27 = xa26 && unified;
  const scope = unified ? records : records.filter(log => log.billing === billing);
  const filtered = filterLogRecords(records, billing, filters, today);
  const current = Math.min(page, Math.max(1, Math.ceil(filtered.length / size)));
  const visible = filtered.slice((current - 1) * size, current * size);
  const update = (name, value) => setDraft(current => ({ ...current, [name]: value }));
  function query(event) {
    event.preventDefault();
    if (draft.range === 'custom' && !validAnalyticsRange(draft.start,draft.end,'day',Date.now(),31)) { setDateError('请选择有效的起止日期，开始日期不能晚于结束日期。'); return; }
    setDateError(''); setNotice(''); setFilters({ ...draft }); setPage(1);
    if (xa26) tenant.reload();
  }
  function reset() { setDraft(defaults); setFilters(defaults); setPage(1); setDateError(''); setNotice(''); }
  async function copyId(id) {
    try { await navigator.clipboard.writeText(id); setNotice('Request ID 已复制'); }
    catch { setNotice('复制失败，请在详情中选中 Request ID 后手动复制'); }
  }
  const appliedPeriod=filters.range === 'custom' ? filters : logPeriod(filters.range,today);
  const viewTime = `${{ '1':'今日',yesterday:'昨日','7':'近 7 天','30':'近 30 天' }[filters.range]||'自定义'}（${appliedPeriod.start} — ${appliedPeriod.end}）`;
  const viewConditions = [`时间：${viewTime}`, `计费方式：${filters.billing || '全部'}`, `模型：${filters.model || '全部模型'}`, `API Key：${scope.find(log => log.keyId === filters.key)?.keyName || filters.key || '全部 Key'}`, `请求来源：${filters.source || '全部'}`, `状态：${filters.status ? displayLabel(filters.status, logStatuses[filters.status]?.[0]) : '全部'}`, ...(filters.resource ? [`套餐：${filters.resource}`] : []), ...(filters.query ? [`Request ID：${filters.query}`] : [])];
  if (xa27) viewConditions.push(...[ ['服务商', filters.provider], ['模型类型', filters.modelType], ['请求状态', filters.result] ]
    .filter(([,value])=>value).map(([label,value])=>`${label}：${value}`));
  const viewPreview = [viewTime, filters.billing, filters.model ? `模型 ${filters.model}` : '全部模型', ...(filters.resource ? [filters.resource] : []), ...(filters.key ? [`Key ${scope.find(log => log.keyId === filters.key)?.keyName || filters.key}`] : []), filters.source, filters.status && `状态 ${filters.status}`, filters.query && `Request ID ${filters.query}`].filter(Boolean).join(' · ');
  const period = draft.range === 'custom' ? draft : logPeriod(draft.range,today);
  const choice = (key,label,items,placeholder,filter=false) => <>
    <span id={`call-log-filter-${key}`} className="sr-only">{label}</span>
    <Select aria-labelledby={`call-log-filter-${key}`} value={draft[key] || (placeholder ? undefined : '')}
      placeholder={placeholder} filter={filter} showClear={Boolean(placeholder)}
      onChange={value=>update(key,value)} optionList={items.map(([value,label])=>({value,label}))} />
  </>;
  const distinct = field => [...new Set(scope.map(log=>log[field]).filter(Boolean))].map(value=>[value,value]);
  const requestTime = { title:xa26?'创建时间':'请求时间',width:112,render:(_,log)=><time dateTime={log.time.replace(' ', 'T') + '+08:00'}>{xa26 ? log.time : <>{log.time.slice(0,10)}<small>{log.time.slice(11,19)}</small></>}</time> };
  const requestIdentity = { title:xa26?'请求 ID':'Request ID',width:166,render:(_,log)=><div className="cl-id">
    <Button theme="borderless" size="small" className="cl-request-link" title={log.id} aria-label={`查看请求 ${log.id}`}
      onClick={()=>setSelected(log.id)}><code>{xa26 && log.id.length <= 19 ? log.id : `${log.id.slice(0,8)}…${log.id.slice(-4)}`}</code></Button>
    <IconAction label={`复制 Request ID ${log.id}`} icon={Copy} onClick={()=>copyId(log.id)} />
  </div> };
  const columns=xa27 ? [
    {title:'请求ID',width:140,render:(_,log)=><Button theme="borderless" size="small" className="xa27-request-link"
      title={log.id} onClick={()=>setSelected(log.id)}>{log.id}</Button>},
    {...requestTime,width:160},
    {title:'服务商',width:120,render:(_,log)=>log.provider || '—'},
    {title:<TableFieldHelp name="模型名称" description={callLogFieldHelp.callId}/>,width:140,
      render:(_,log)=><span className="xa27-log-truncate" title={log.modelName}>{log.modelName}</span>},
    {title:'调用类型',width:100,render:(_,log)=>onlineSource(log.source)},
    {title:'API Key名称',width:140,render:(_,log)=>log.keyName || '—'},
    {title:'用量',width:200,render:(_,log)=>{
      const usages=measuredUsage(log);
      return usages.length ? <div className="xa27-log-usage">{usages.map(([caption,value,unit])=><span key={caption}>
        <Tag color={caption==='总量'||!unit?'blue':'grey'}>{caption}</Tag>{number(value)}{unit ? ' '+unit : ''}
      </span>)}</div> : '—';
    }},
    {title:'状态',width:130,render:(_,log)=><Tag color={successful(log.status)?'green':'red'} title={String(log.status ?? '未知状态')}>
      {log.status == null ? '—' : successful(log.status) ? '成功' : '失败'}</Tag>},
    {title:<TableFieldHelp name="首包延迟" description={callLogFieldHelp.ttft}/>,width:120,render:(_,log)=>duration(log.first)},
    {title:'操作',width:80,fixed:'right',render:(_,log)=><Button theme="borderless" size="small" aria-label={`查看请求详情 ${log.id}`} onClick={()=>setSelected(log.id)}>详情</Button>},
  ] : [
    ...(xa26 ? [requestIdentity,requestTime] : [requestTime,requestIdentity]),
    { title: <TableFieldHelp name="模型 ID" description={callLogFieldHelp.callId}/>, width:165,dataIndex:'model' },
    { title:'服务 / 套餐',width:170,render:(_,log)=><>{log.resource || log.endpointName || '—'}
      <small className="cl-cell-sub" title={displayLabel(log.billing, log.resourceId || log.endpointId)}>
        {displayLabel(log.billing, log.resourceId || log.endpointId)}</small></> },
    { title:'API Key',width:108,render:(_,log)=><code>{maskApiKey(log.apiKey)}</code> },
    { title:'状态码',width:80,render:(_,log)=><Tag color={log.status===200?'green':'red'} title={logStatuses[log.status]?.[0] || '未定义状态'}>{log.status ?? '—'}</Tag> },
    ...[['输入 Tokens','input'],['输出 Tokens','output'],['缓存命中 Tokens','cache']].map(([title,key])=>({
      title: key === 'cache' ? <TableFieldHelp name={title} description={callLogFieldHelp.cache}/> : title, width:112, align:'right',render:(_,log)=><span title={log[key]==null?'本次请求未返回此用量字段':undefined}>{number(log[key])}</span>,
    })),
    { title: <TableFieldHelp name="首 Token 时延" description={callLogFieldHelp.ttft}/>, width:105,align:'right',render:(_,log)=>number(log.first) },
    { title: <TableFieldHelp name="总时延" description={callLogFieldHelp.duration}/>, width:86,align:'right',render:(_,log)=>number(log.duration) },
    { title:'操作',width:64,fixed:'right',align:'center',render:(_,log)=>xa26
      ? <Button theme="borderless" size="small" aria-label={`查看请求详情 ${log.id}`} onClick={()=>setSelected(log.id)}>详情</Button>
      : <IconAction label={`查看请求详情 ${log.id}`} icon={Eye} onClick={()=>setSelected(log.id)} /> },
  ];
  const dayRange = <DateRange start={period.start} end={period.end} maxDays={31}
    trigger={xa26 ? <Button icon={<CalendarDays size={15} aria-hidden="true"/>} iconPosition="right" aria-label="时间范围">
      {period.start} 00:00:00 - {period.end} 23:59:59
    </Button> : undefined}
    onChange={value=>{
      const next={...value,range:'custom',startTime:undefined,endTime:undefined};
      setDraft(current=>({...current,...next}));
      setFilters(current=>({...current,...next}));setPage(1);setDateError('');
    }} />;
  const dateRange = xa27 ? <>
    <div className="xa27-range-wide"><DatePicker type="dateTimeRange" format="yyyy-MM-dd HH:mm:ss" timeZone="Asia/Shanghai"
    aria-label="时间范围" value={[draft.startTime || `${period.start} 00:00:00`, draft.endTime || `${period.end} 23:59:59`]}
    disabledDate={date=>shanghaiDate(date)>today} needConfirm inputReadOnly
    onConfirm={(_,value)=>{
      if (!Array.isArray(value) || value.length !== 2) return;
      const [startTime,endTime]=value;
      const start = startTime.slice(0,10), end = endTime.slice(0,10);
      if (!validAnalyticsRange(start,end,'day',Date.now(),31)) { setDateError('单次最多查询 31 天，请缩小时间范围。'); return; }
      const next={start,end,startTime,endTime,range:'custom'};
      setDraft(current=>({...current,...next}));setFilters(current=>({...current,...next}));
      setPage(1);setDateError('');
    }} /></div>
    <div className="xa27-range-narrow">{dayRange}</div>
  </> : dayRange;
  const datePresets = <FilterPresets value={draft.range} items={[["1","今日"],["yesterday","昨日"],["7","近 7 天"],["30","近 30 天"]]}
    onChange={range=>{update('range',range);setFilters(current=>({...current,range}));setPage(1);setDateError('');}} />;
  const savedFilters = <div className="cl-view-row"><SavedFilterViews scope={`${tenant.identity?.key || 'anonymous'}:tenant-call-logs:${projectId || 'space'}`}
    saveDescription={xa27 ? '保存当前已应用的日志筛选条件，可随时重新应用。' : '保存当前已应用的时间、计费方式、模型、套餐、API Key、请求来源、状态和 Request ID 条件；查询草稿不包含在视图中。保存后可快速应用已保存的筛选条件。'}
    value={filters} onApply={value => { if (!value || !['1','yesterday','7','30','custom'].includes(value.range) || value.range === 'custom' && !validAnalyticsRange(value.start,value.end,'day',Date.now(),31)) return;
      const next = restoreLogFilters(value, defaults, records); setFilters(next); setDraft(next); setPage(1); setDateError(''); }}
    summary={viewConditions.join(' · ')} preview={viewPreview} conditions={viewConditions}/></div>;
  return <div className="cl-page us-page">
    <FrontPageHeader title={space && !xa26 ? "空间调用日志" : unified ? "调用日志" : `${billing}调用日志`}
      description={xa26 ? '观测模型使用情况与性能指标，完整记录每次调用日志' : scopeDescription} icon={FileText}
      actions={(xa26 || project?.canManage && openRetention) && <>
        {xa26 && <span className="xa26-usage-project-label" role="status">{scopeDescription}</span>}
        {project?.canManage && openRetention && <Button theme="borderless" onClick={()=>openRetention(project)}>日志留存设置</Button>}
      </>} />
    <section className={xa27 ? 'cl-panel xa27-log-panel' : 'cl-panel'} aria-label={unified ? '全部调用记录' : `${billing}调用记录`}>
      <form className="cl-filters" onSubmit={query}>
        {xa27 ? <>
          <FilterField label="服务商">{choice('provider','服务商',distinct('provider'),'直接输入搜索或下拉选择',true)}</FilterField>
          <FilterField label="API Key名称">{choice('key','API Key名称',[...new Map(scope.filter(log=>log.keyId).map(log=>[log.keyId,log.keyName || log.keyId]))],'直接输入搜索或下拉选择',true)}</FilterField>
          <FilterField label="模型名称">{choice('model','模型名称',[...new Map(scope.map(log=>[log.model,log.modelName]))],'直接输入搜索或下拉选择',true)}</FilterField>
          <FilterField label="调用类型">{choice('source','调用类型',distinct('source').map(([value])=>[value,onlineSource(value)]),'请选择')}</FilterField>
          <FilterField label="模型类型">{choice('modelType','模型类型',distinct('modelType'),'请选择')}</FilterField>
          <FilterField label="请求状态">{choice('result','请求状态',[['成功','成功'],['失败','失败']],'请选择')}</FilterField>
          <FilterField label="时间范围" className="xa26-log-time">{dateRange}</FilterField>
          <div className="xa26-log-actions"><Button type="tertiary" theme="borderless" icon={<RefreshCw size={16}/>} htmlType="submit">刷新</Button>
            <FilterReset label="重置" onClick={reset}/></div>
          <details className="xa27-log-extra"><summary>更多筛选</summary>
            <div>
              <FilterField label="计费方式">{choice('billing','筛选计费方式',[['','全部计费方式'],['按量付费','按量付费'],['Token Plan','Token Plan']])}</FilterField>
              <FilterField label="套餐">{choice('resource','筛选套餐',[['','全部套餐'],...distinct('resource')])}</FilterField>
              <FilterField label="Request ID"><Input aria-label="搜索 Request ID" placeholder="搜索 Request ID" value={draft.query} onChange={value=>update('query',value)} /></FilterField>
            </div>
            {savedFilters}
          </details>
        </> : <>
        {unified ? !xa26 && <>{datePresets}{dateRange}</> : choice('range','时间范围',[['7','最近 7 天'],['1','今天'],['30','最近 30 天'],['custom','自定义时间']])}
        {unified && <FilterField label="计费方式">{choice('billing','筛选计费方式',[['','全部计费方式'],['按量付费','按量付费'],['Token Plan','Token Plan']])}</FilterField>}
        <FilterField label={xa26?'模型名称':'模型'}>{choice('model','筛选模型',[['','全部模型'],...distinct('model')])}</FilterField>
        {(unified || billing!=='按量付费') && <FilterField label="套餐">{choice('resource','筛选套餐',[['','全部套餐'],...distinct('resource')])}</FilterField>}
        <FilterField label={xa26?'API 密钥':'API Key'}>{choice('key','筛选 API Key',[['','全部 API Key'],
          ...new Map(scope.filter(log=>log.keyId).map(log=>[log.keyId,log.keyName]))])}</FilterField>
        <FilterField label={xa26?'调用类型':'请求来源'}>{choice('source','请求来源',[['','全部来源'],['API 调用','API 调用'],['模型体验','模型体验']])}</FilterField>
        <FilterField label={xa26?'请求状态':'状态'}>{choice('status','调用状态',[['','全部状态'],
          ...Object.entries(logStatuses).map(([code,[label]])=>[code,displayLabel(code, label)])])}</FilterField>
        {xa26 && unified && <FilterField label="时间范围" className="xa26-log-time">{dateRange}</FilterField>}
        <div className="cl-search-group">
          <Input aria-label="搜索 Request ID" placeholder="搜索 Request ID" value={draft.query} onChange={value=>update('query',value)} />
          {!xa26 && <div className="cl-actions"><IconAction label="查询" icon={Search} theme="solid" type="primary" htmlType="submit"/>
            {unified ? <FilterReset onClick={reset}/> : <IconAction label="重置筛选" icon={RotateCcw} onClick={reset}/>}
          </div>}
        </div>
        {xa26 && <div className="xa26-log-actions"><Button type="tertiary" theme="borderless" icon={<RefreshCw size={16}/>} htmlType="submit">刷新</Button>
          <FilterReset label="重置" onClick={reset}/></div>}
        {!unified && draft.range==='custom' && <div className="cl-date-range">
          {[[ 'start','开始日期'],['end','结束日期']].map(([key,label])=><label key={key}>{label}
            <DatePicker type="date" format="yyyy-MM-dd" onChangeWithDateFirst={false} value={draft[key] || ''}
              aria-label={label} disabledDate={date=>shanghaiDate(date)>today} onChange={value=>update(key,value || '')} />
          </label>)}<small>北京时间 UTC+8</small>
        </div>}
        </>}
        {dateError && <p role="alert" className="cl-date-error">{dateError}</p>}
      </form>
      {unified && !xa27 && savedFilters}
      <div className="cl-table-tools"><span>{xa26 ? '日志列表' : <>请求记录 <b>{filtered.length}</b></>}</span><span className="cl-feedback" role="status">{notice}</span>
        <Button theme={xa26 ? 'solid' : 'borderless'} type={xa26 ? 'primary' : 'tertiary'} size={xa26 ? 'default' : 'small'}
          icon={xa26 ? undefined : <Download size={16} aria-hidden="true"/>} aria-label="导出筛选结果" disabled={!filtered.length}
          onClick={() => { saveFile(logsCSV(filtered), `${unified ? '' : `${billing}-`}调用日志.csv`, 'text/csv;charset=utf-8'); setNotice(`已导出 ${filtered.length} 条记录`); }}>{xa26 && '导出筛选项'}</Button></div>
      {!xa27 && <div className="cl-table-note">单位：Tokens / ms；缓存命中包含在输入中，缺失字段显示 —。</div>}
      <Table className="cl-table" aria-label="调用日志" rowKey="id" columns={columns} dataSource={visible}
        size="small" pagination={false} scroll={{x:xa27 ? 1290 : 1392,y:'max(280px, calc(100dvh - 440px))'}}
        empty={<div className="cl-empty"><FileSearch aria-hidden="true" /><strong>暂无符合条件的调用日志</strong>
          <p>试试调整时间范围或清除筛选条件。</p><Button type="tertiary" onClick={reset}>重置筛选</Button></div>} />
      <FilterPagination total={filtered.length} page={current} size={size} onPageChange={setPage}
        onSizeChange={value=>{setSize(value);setPage(1);}} />
    </section>
    {selected && <LogDetail log={selected} xa27={xa27} onClose={() => setSelected(null)} />}
  </div>;
}
