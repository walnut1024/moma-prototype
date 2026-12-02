import { useContext, useEffect, useRef, useState } from 'react';
import { Button, Tag } from '@douyinfe/semi-ui';
import { ArrowRight, ArrowUpRight, AudioLines, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, FileText, Flame, Image, Video } from 'lucide-react';
import { appBase } from './prototype-ui.mjs';
import { TenantXa26Context } from './tenant-xa26-context.mjs';
import './tenant-xa26-market.css';

const marketArt = appBase + 'assets/tenant-xa26/market/';
const featuredArt = ['featured-blue.png', 'featured-purple.png', 'featured-gold.png', 'featured-red.png'];
const featuredTypes = { text:'文本生成', multimodal:'多模态生成', image:'图片生成', video:'视频生成', voice:'语音识别' };
const modalityIcons = { 文本: FileText, 图像: Image, 图片: Image, 视频: Video, 音频: AudioLines };
const modalityArtwork = { 文本: 'modelText.svg', 图像: 'modelImage.svg', 图片: 'modelImage.svg', 视频: 'modelVideo.svg', 音频: 'modelAudio.svg' };

export function MarketModelIcon({ logo }) {
  const defaultLogo = marketArt + 'model-default.svg';
  return <img src={logo || defaultLogo} alt="" onError={event=>{
    if (event.currentTarget.src !== new URL(defaultLogo, location.origin).href) event.currentTarget.src = defaultLogo;
  }}/>;
}

export function MarketModalities({ input, output, illustrated }) {
  const render = (type, prefix) => {
    if (illustrated && modalityArtwork[type]) return <img key={prefix+type} src={marketArt+modalityArtwork[type]} alt=""/>;
    const Icon = modalityIcons[type] || FileText;
    return <Icon key={prefix+type} aria-hidden="true"/>;
  };
  if (!input.length && !output.length) return null;
  return <span className="model-card-modalities" role="img" aria-label={`输入 ${input.join('、') || '未填写'}，输出 ${output.join('、') || '未填写'}`}>
    {input.map(type=>render(type,'in-'))}
    {input.length > 0 && output.length > 0 && (illustrated ? <img src={marketArt+'modelArrow.svg'} alt=""/> : <ArrowRight aria-hidden="true"/>)}
    {output.map(type=>render(type,'out-'))}
  </span>;
}

function FeaturedModels({ models, onDetails }) {
  const [expanded, setExpanded] = useState(false);
  const [scrollState, setScrollState] = useState({ prev:false, next:false });
  const track = useRef(null);
  const update = () => {
    const rail = track.current;
    if (!rail) return;
    setScrollState({ prev:rail.scrollLeft > 1, next:rail.scrollWidth - rail.clientWidth - rail.scrollLeft > 1 });
  };
  useEffect(() => {
    if (!expanded || !track.current) return;
    const observer = new ResizeObserver(update);
    observer.observe(track.current);
    update();
    return () => observer.disconnect();
  }, [expanded, models.length]);
  const move = direction => {
    const rail = track.current;
    if (rail?.firstElementChild) rail.scrollBy({left:direction * (rail.firstElementChild.offsetWidth + 20), behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
  };
  return <>
    <div className="catalogue-heading">
      <h1 id="model-catalogue-title">模型广场</h1>
      <div className="market-featured-controls">
        <Button className="tenant-xa26-market-featured" type="tertiary" icon={expanded ? <ChevronUp size={15}/> : <ChevronDown size={15}/>}
          aria-expanded={expanded} aria-controls="market-featured-models" onClick={()=>setExpanded(value=>!value)}>
          {expanded ? '隐藏精选模型' : '显示精选模型'}</Button>
        {expanded && <>
          <Button className="market-featured-arrow" type="tertiary" icon={<ChevronLeft size={16}/>} aria-label="上一个精选模型" disabled={!scrollState.prev} onClick={()=>move(-1)}/>
          <Button className="market-featured-arrow" type="tertiary" icon={<ChevronRight size={16}/>} aria-label="下一个精选模型" disabled={!scrollState.next} onClick={()=>move(1)}/>
        </>}
      </div>
    </div>
    <div id="market-featured-models" className="market-featured" hidden={!expanded}>
      {expanded && <div className="market-featured-track" ref={track} onScroll={update}>
        {models.map((model,index)=><button type="button" key={model.modelKey} className="market-featured-card" onClick={event=>onDetails(event,model)}>
          <img src={marketArt+featuredArt[index % featuredArt.length]} alt=""/>
          <span className="market-featured-copy">
            <strong>{model.name}</strong>
            {(featuredTypes[model.tasks[0]] || model.typeLabel) && <span className="market-featured-type">{featuredTypes[model.tasks[0]] || model.typeLabel}</span>}
            <span className="market-featured-link">查看详情 <ArrowUpRight size={14} aria-hidden="true"/></span>
          </span>
        </button>)}
      </div>}
      {!models.length && <p className="catalogue-state">暂无精选模型</p>}
    </div>
  </>;
}

function MarketCard({ model, xa26, onDetails, onOrder, onExperience }) {
  const experience = model.services.find(row=>row.callable && row.features?.online_experience !== false);
  const available = model.services.find(row=>row.canOrder && !row.ordered);
  const availability = model.callable ? model.features?.online_experience !== false && '可体验' : model.reason;
  return <article className="model-card">
    <div className="model-card-labels">
      {!xa26 && model.typeLabel && <Tag size="small" color="blue">{model.typeLabel}</Tag>}
      {xa26 ? (model.preview ? <img src={marketArt+'coming.svg'} alt="敬请期待"/> : model.hot ? <img src={marketArt+'hot.svg'} alt="热推"/> :
        model.score != null && <span className="model-card-score" role="img" aria-label={`热度 ${model.score}`}><img src={marketArt+'popularity.svg'} alt=""/>{model.score}</span>) :
        model.preview ? <Tag className="model-card-indicator" size="small">敬请期待</Tag> :
          model.hot && <span className="model-card-indicator model-card-score" role="img" aria-label={`热度 ${model.score}`}><Flame size={14} aria-hidden="true"/>{model.score}</span>}
    </div>
    <h2 className="model-card-title">
      {xa26 ? <MarketModelIcon logo={model.logo}/> : model.logo ? <img src={model.logo} alt="" onError={event=>{event.currentTarget.hidden=true;}}/> : <FileText aria-hidden="true"/>}
      {model.preview ? <span>{model.name}</span> : <button className="model-card-link" type="button" data-model-key={model.modelKey}
        onClick={event=>onDetails(event,model)}>{model.name}</button>}
    </h2>
    {model.desc && <p className="model-card-description">{model.desc}</p>}
    {(xa26 || model.provider) && <small className="model-card-provider" title={model.provider || undefined}>服务商：{model.provider}</small>}
    <footer className="model-card-footer">
      <div className="model-card-facts">
        <MarketModalities input={model.input} output={model.outputModalities} illustrated={xa26}/>
        {model.contextTokens != null && <span className="model-card-context">{xa26 ? '上下文窗口：' + new Intl.NumberFormat('zh-CN',{maximumFractionDigits:2}).format(model.contextTokens/1024) + 'K' : '上下文长度：'+model.context}</span>}
      </div>
      {!xa26 && !model.preview && (availability || model.date) && <small className="model-card-availability">{[availability,model.date && `发布于 ${model.date}`].filter(Boolean).join(' · ')}</small>}
    </footer>
    {xa26 && !model.preview && (experience || available) && <div className="market-card-actions">
      {available && !experience && <Button type="tertiary" onClick={()=>onOrder(available)}>前往订购</Button>}
      {experience && <Button theme="solid" onClick={()=>onExperience(experience)}>立即体验</Button>}
      {experience && <Button type="tertiary" onClick={event=>onDetails(event,model)}>API调用</Button>}
    </div>}
  </article>;
}

export default function MarketCatalogue({ models, featured, modelTabs, toolbar, filters, compactFilters, filterExpanded, loading, error, filtered, onReset, onDetails, onOrder, onExperience }) {
  const xa26 = useContext(TenantXa26Context);
  return <section className="model-catalogue" aria-labelledby="model-catalogue-title">
    {xa26 ? <FeaturedModels models={featured} onDetails={onDetails}/> : <div className="catalogue-heading"><h1 id="model-catalogue-title">模型广场</h1>{modelTabs}</div>}
    {toolbar}
    <div className={`catalogue-layout ${!compactFilters && filterExpanded ? 'catalogue-expanded' : ''}`}>
      {!compactFilters && <div hidden={!filterExpanded}>{filters}</div>}
      <div className="catalogue-results" aria-busy={loading}>
        {(error || loading && (!xa26 || models.length > 0)) && <p className="catalogue-state" role="status">{error || '正在加载模型广场…'}</p>}
        {xa26 && loading && !models.length && !error && <div className="catalogue-cards market-skeletons" role="status" aria-label="正在加载模型广场">
          {Array.from({length:6},(_,index)=><div className="market-skeleton model-card" key={index} aria-hidden="true"><span/><span/><span/><span/></div>)}
        </div>}
        {!models.length && !loading && !error && <div className={`catalogue-state${xa26 ? ' market-empty' : ''}`}>
          {xa26 && <img src={marketArt+'empty.png'} alt=""/>}
          {filtered ? <span>未找到符合条件的模型<Button theme="borderless" onClick={onReset}>清空条件</Button></span> : '暂无可展示的模型'}
        </div>}
        {models.length > 0 && <div className="catalogue-cards">
          {models.map(model=><MarketCard key={model.modelKey} model={model} xa26={xa26} onDetails={onDetails} onOrder={onOrder} onExperience={onExperience}/>)}
        </div>}
      </div>
    </div>
  </section>;
}
