import { useContext, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ChevronDown, ChevronRight, ChevronUp, Copy, FileText, Info, RefreshCw, Store } from 'lucide-react';
import { Button, RadioGroup, Table, Tabs, Tag, Toast } from '@douyinfe/semi-ui';
import { maskApiKey } from './api-key-utils.mjs';
import { serviceGuideCode } from './admin-v2/service-guide.js';
import { customerPriceRows } from './service-directory.mjs';
import { marketCardFeatures } from './market-cards.mjs';
import { modelUsageSummary } from './model-usage.mjs';
import { MarketModalities, MarketModelIcon } from './MarketCatalogue.jsx';
import { TenantXa26Context } from './tenant-xa26-context.mjs';
import './market-model-detail.css';

function ModelUsage({ service, records }) {
  const summary = modelUsageSummary(records, service);
  const number = value => value == null ? '未采集' : value.toLocaleString('zh-CN', { maximumFractionDigits: 2 });
  return <section className="market-detail-section"><h2>使用统计与运行表现</h2>
      <p>当前空间 · 近 7 天 · 截至 {new Date(summary.end).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai', hour12: false })}（北京时间）</p>
      <dl className="market-detail-stats market-usage-stats">{[
        ['调用次数', number(summary.count)], ['成功次数', number(summary.success)], ['失败次数', number(summary.failed)],
        ['成功率', summary.successRate == null ? '未采集' : number(summary.successRate) + '%'],
        ['已计量 Token', number(summary.total)], ['P95 总耗时', summary.p95 == null ? '未采集' : number(summary.p95) + ' ms'],
        ['P95 首 Token 时延', summary.ttft == null ? '未采集' : number(summary.ttft) + ' ms'],
      ].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      {summary.pendingTokens > 0 && <p>{summary.pendingTokens} 次调用的 Token 计量未完整采集。</p>}
      <p>成功率按已判定成功或失败的请求计算；仅反映当前空间的调用记录。</p>
  </section>;
}

const guideLanguages = [['Python','Python'],['Java','Java'],['Go','Golang'],['cURL','Curl']];

function MarketApiGuide({ current, projectKeys, onOpenKeys, onOpenOrders, onRefreshKeys }) {
  const [language, setLanguage] = useState('Python');
  const [responseMode, setResponseMode] = useState('streaming');
  const request = current.guideRequest;
  const canStream = request?.path === '/chat/completions' && current.capabilities?.streaming === true && !request.codes?.[language];
  const code = request && serviceGuideCode(canStream ? { ...request, body:{...request.body, stream:responseMode === 'streaming'} } : request, language);
  const copyCode = async () => {
    try { await navigator.clipboard.writeText(code); Toast.success('已复制调用示例'); }
    catch { Toast.error('复制失败，请重试'); }
  };
  return <>
    <div className="market-api-notice" role="note"><Info aria-hidden="true"/>
      <ul>
        <li>API Key 说明：当前展示项目的按量付费 API Key。{onOpenOrders && <>Token Plan 用户可前往 <Button theme="borderless" size="small" onClick={onOpenOrders}>模型订购管理页</Button> 查看套餐。</>}</li>
        <li>API 接入地址说明：按实际服务接入地址设置示例中的 MOMA_BASE_URL。</li>
      </ul>
    </div>
    {onOpenKeys && <details className="market-api-step" open>
      <summary><span>1</span>获取 API Key<ChevronUp aria-hidden="true"/></summary>
      <div className="market-api-step-body">
        <p>API Key 是访问大模型服务的重要凭证。请妥善保管并定期更换，避免公开共享。</p>
        <Table className="market-api-key-table" size="small" pagination={false} rowKey="id" dataSource={projectKeys}
          empty="暂无 API Key"
          columns={[
            {title:'API Key 名称',dataIndex:'name',width:180},
            {title:'API Key',dataIndex:'secretPreview',width:200,render:value=>maskApiKey(value)},
            {title:'描述',dataIndex:'description',width:150,render:value=>value || '—'},
            {title:'创建时间',dataIndex:'createdAt',width:180,render:value=>value ? new Date(value).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false}) : '—'},
          ]}/>
        <div className="market-api-key-links">
          当前仅展示最新三条，更多可前往查看 <Button theme="borderless" type="primary" onClick={onOpenKeys}>全部 API Key</Button>
          {onRefreshKeys && <>，新增后请 <Button theme="borderless" type="primary" icon={<RefreshCw size={14}/>} iconPosition="right" onClick={onRefreshKeys}>刷新列表</Button></>}
        </div>
      </div>
    </details>}
    {code && <details className="market-api-step" open>
      <summary><span>{onOpenKeys ? '2' : '1'}</span>调用模型服务<ChevronUp aria-hidden="true"/></summary>
      <div className="market-api-step-body market-code-example">
        <div className="market-guide-toolbar"><Tabs aria-label="示例语言" activeKey={language} onChange={setLanguage}
          tabList={guideLanguages.map(([itemKey,tab])=>({itemKey,tab}))}/><Button type="tertiary" icon={<Copy size={14}/>} onClick={copyCode}>复制示例</Button></div>
        <pre className="market-guide-code">{code}</pre>
        {canStream && <RadioGroup type="button" aria-label="示例响应方式" value={responseMode} onChange={event=>setResponseMode(event.target.value)}
          options={[{value:'streaming',label:'Streaming'},{value:'once',label:'Non-Streaming'}]}/>}
      </div>
    </details>}
  </>;
}

export default function MarketModelDetail({ services, cards, selected, onSelect, onBack, onExperience, onOrder, onOpenKeys, onOpenOrders, onRefreshKeys, usageRecords, projectKeys = [] }) {
  const xa26 = useContext(TenantXa26Context);
  const offers = services.filter(row => row.modelKey === selected?.modelKey);
  const current = selected?.id ? offers.find(row => row.id === selected.id) : offers[0];
  const card = cards.find(row => row.modelKey === selected?.modelKey && !row.preview);
  const display = card || current;
  const apiSection = useRef(null);
  if (!display || selected?.id && !current) return <div className="market-detail-page"><nav aria-label="模型详情面包屑"><Button icon={<ArrowLeft size={16}/>} onClick={onBack}>返回模型广场</Button></nav><section className="market-detail-unavailable"><h1>模型详情不可用</h1><p>请返回模型广场查看当前可见的模型。</p></section></div>;
  return <div className="market-detail-page">
    <nav className="market-detail-breadcrumb" aria-label="模型详情面包屑"><Button icon={<ArrowLeft size={16}/>} aria-label="返回模型广场" onClick={onBack}/><Button theme="borderless" onClick={onBack}>模型广场</Button><span>/</span><strong>{display.name}</strong></nav>
    <article className="market-detail-sheet">
      <section className="market-detail-hero">
        <div className="market-detail-title">{xa26 ? <MarketModelIcon logo={display.logo}/> : display.logo ? <img src={display.logo} alt="" onError={event => { event.currentTarget.hidden = true; }}/>
          : <FileText aria-hidden="true"/>}<h1 tabIndex={-1}>{display.name}</h1>
          {xa26 ? display.series && <span className="market-model-series" title={display.series}>{display.series}</span> : display.maker && <Tag>{display.maker}</Tag>}
          {xa26 && current?.callable && display.features?.online_experience !== false && <Button className="market-detail-experience" theme="solid" onClick={()=>onExperience(current)}>立即体验</Button>}</div>
        <p>{display.desc || '暂无模型介绍'}</p>
        {display.description_en && <details><summary>模型英文简介</summary><p lang="en">{display.description_en}</p></details>}
        <dl className="market-detail-stats"><div><dt>模态</dt><dd>{xa26 ? (display.input.length || display.outputModalities.length ? <MarketModalities input={display.input} output={display.outputModalities} illustrated/> : '未填写') : <>{display.input.join(' + ') || '未填写'}<ArrowRight/>{display.outputModalities.join(' + ') || '未填写'}</>}</dd></div>
          {(!xa26 || display.contextTokens != null) && <div><dt>{xa26 ? '上下文窗口' : '上下文长度'}</dt><dd>{display.context}</dd></div>}
          {(!xa26 || display.releaseDate) && <div><dt>{xa26 ? '上线发布日期' : '模型发布日期'}</dt><dd>{display.releaseDate || '未填写'}</dd></div>}</dl>
      </section>
      {current && !current.internal && <section className="market-detail-section market-detail-prices"><h2>{xa26 ? '服务商' : '模型服务报价'}</h2>
        <div className="market-provider-list">{offers.map(offer => {
          const prices = customerPriceRows(offer.salePrices), first = prices[0], active = offer.id === current.id;
          return <details key={offer.id} className="market-provider-offer">
            <summary><span className="market-provider-name" title={xa26 ? offer.callId : undefined}>{xa26 ? <MarketModelIcon/> : <Store/>}{xa26 ? offer.providerName || offer.provider || offer.callId : offer.callId}</span><span className="market-provider-meter">{first?.name || '售价待完善'}</span><span className="market-provider-price">{first ? `${first.currency === 'CNY' ? '¥' : first.currency} ${first.amount} / ${first.unit}` : '暂无已生效售价'}</span><span className="market-provider-status">{offer.ordered ? '已订购' : offer.canOrder ? '可订购' : '暂不可订购'}</span><span className="market-provider-price-count">共 {prices.length} 项报价</span><span className="market-provider-expand"><span className="when-closed">展开详情</span><span className="when-open">收起详情</span><ChevronRight className="when-closed"/><ChevronDown className="when-open"/></span></summary>
            <div className="market-provider-content"><h3>定价</h3><div className="market-provider-tariffs">{prices.map((price,index) => <div key={index}><span>{price.name}</span><strong>{price.currency === 'CNY' ? '¥' : price.currency} {price.amount}<small> / {price.unit}</small></strong></div>)}</div>
              <div className="market-provider-actions"><span>对外调用标识：<code>{offer.callId}</code></span>
                <Button type="tertiary" onClick={() => { onSelect(offer); apiSection.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}>
                  {active ? '查看调用入口' : '选择此服务'}
                </Button>
                {offer.ordered ? <Button theme="solid" aria-label={`在线调用 ${offer.callId}`} disabled={!offer.callable} onClick={() => onExperience(offer)}>在线调用</Button>
                  : <Button theme="solid" aria-label={`订购 ${offer.callId}`} disabled={!offer.canOrder} onClick={() => onOrder(offer)}>订购</Button>}
              </div></div>
          </details>;
        })}</div>
      </section>}
      {current && <section className="market-detail-section market-detail-api" ref={apiSection}><h2>{xa26 ? 'API 调用' : '在线调用'}</h2>
        {xa26 && <MarketApiGuide current={current} projectKeys={projectKeys} onOpenKeys={onOpenKeys} onOpenOrders={onOpenOrders} onRefreshKeys={onRefreshKeys}/>}
        {offers.length > 1 && <Tabs aria-label="模型服务" activeKey={current.id}
          tabList={offers.map(offer => ({itemKey:offer.id,tab:offer.callId}))}
          onChange={id => onSelect(offers.find(row => row.id === id))}/>}
        <div className="market-api-identity"><span>模型调用名：<code>{current.callId}</code></span>{(!xa26 || !current.callable) && display.features?.online_experience !== false && <Button theme="solid" onClick={() => onExperience(current)}>在线体验</Button>}</div>
      </section>}
      {current && usageRecords && <ModelUsage service={current} records={usageRecords}/>}
      <section className="market-detail-section market-detail-metadata"><h2>模型详情</h2>{display.detailDescription && <p>{display.detailDescription}</p>}<dl><div><dt>模型类型</dt><dd>{display.typeLabel}</dd></div><div><dt>支持任务</dt><dd>{display.businessTasks.join('、') || '未填写'}</dd></div>{display.tags?.length > 0 && <div><dt>模型标签</dt><dd>{display.tags.join('、')}</dd></div>}{Object.entries(marketCardFeatures).some(([key]) => display.features?.[key]) && <div><dt>功能</dt><dd>{Object.entries(marketCardFeatures).filter(([key]) => display.features?.[key]).map(([, label]) => label).join('、')}</dd></div>}{display.detailSections.flatMap(section => section.facts).map(fact => <div key={fact.label}><dt>{fact.label}</dt><dd>{fact.value}</dd></div>)}</dl>{/^https?:\/\//.test(display.documentation || '') && <a href={display.documentation} target="_blank" rel="noopener noreferrer">查看模型文档</a>}</section>
    </article>
  </div>;
}
