import { displayLabel } from './display-label.mjs';
import { marketRequest } from './CloudMarket';
import { useServiceDirectory, useExperienceSettings, beginExperience, finishExperience } from './useServiceDirectory';
import { readExperienceDraft, saveExperienceDraft } from './experience-drafts.mjs';
import FrontPageHeader from "./components/FrontPageHeader";
import { CircleHelp, Languages } from "lucide-react";
import { displayBusinessCopy } from './display-copy.mjs';
import { useEffect, useRef, useState } from "react";
import {
  ArrowDownRight,
  ArrowLeft,
  ArrowUp,
  BrainCircuit,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Plus,
  ImagePlus,
  Image as ImageIcon,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Square,
  ThumbsDown,
  ThumbsUp,
  Volume2,
  X,
} from "lucide-react";
import ModelSelectDialog from "./ModelSelectDialog";
import { MarketModelIcon } from './MarketCatalogue.jsx';
import { appBase } from './prototype-ui.mjs';
import { IMAGE_ACCEPT, supportsImageInput, imageInputError } from "./text-image-input.mjs";
import { Button, Input, InputNumber, Modal, Select, Slider, Tag, TextArea, Toast, Tooltip } from '@douyinfe/semi-ui';
import { AdminSideSheet as SideSheet } from './admin-v2/AdminOverlay.jsx';
import { serviceGuideCode } from './admin-v2/service-guide.js';
import { activeTenantVersion, autoStrategies, isTenantRouteCall, routeTargets, tenantRouteLabel } from './tenant-routing.mjs';
import "./experience.css";
import "./experience-refinements.css";
import './tenant-xa26-experience.css';

const experienceArt = appBase+'assets/tenant-xa26/experience/';
export const xa26Prompts = [
  ['写一封催进度也不伤和气的邮件', '写一封请同事反馈初稿的邮件，交付可直接复制的邮件：主题行、第一段说明事项现在走到哪一步、第二段给出希望对方回复的具体时间点、第三段说明怎么做能让对方省事（比如只回哪几项）。礼貌但明确，同事姓名和日期留空。'],
  ['帮我写一份有重点、不流水账的周报', '帮我写一份项目工作周报，以某AI平台产品迭代为背景，包含本周关键成果、项目进展、风险与待协调事项、下周工作计划。突出工作价值和实际成果，避免简单罗列事项。语言专业精练，不编造具体数据，未知信息用待补充标注。'],
  ['把一个初步想法整理成完整方案', '我计划在公司内部推广AI智能体，希望通过智能问答、知识检索、文档生成等能力提升员工日常办公效率。请帮我撰写一份简洁、可落地的推广方案，包含建设背景、核心目标、典型应用场景、实施步骤、推广策略、效果评估指标及潜在风险，要求结构完整、逻辑清晰、措施具体。'],
  ['把生硬的工作通知改得自然得体', '请帮我优化下面这段工作通知：“大家注意，下周要交材料，没交的赶紧交，不然影响整体进度。”在保持原意的基础上，分别输出正式通知版、友好提醒版和简洁群消息版。要求表达清晰、语气得体，既能明确传达要求，又不会让接收者感到生硬，不擅自增加截止日期。'],
];

const parameterFields = [
  ['temperature', 'temperature', 2, '取值越高，生成结果越多样。'],
  ['topP', 'top_p', 1, '控制生成时参与采样的候选词范围。'],
];

export function ExperienceParameters({ model, values, onCancel, onApply, previewOnly = false }) {
  const [next, setNext] = useState(values);
  const change = (field, value) => setNext(current => ({ ...current, [field]: value }));
  const code = model?.guideRequest && serviceGuideCode({ ...model.guideRequest, codes:undefined, body:{...model.guideRequest.body,
    messages:[...(next.systemPrompt.trim() ? [{role:'system',content:next.systemPrompt}] : []), {role:'user',content:'你好，请介绍一下你自己'}],
    temperature:Number(next.temperature), top_p:Number(next.topP), stream:true,
  } }, 'Python');
  const help = label => <Tooltip content={label}><Button type="tertiary" theme="borderless" size="small"
    aria-label={label} icon={<CircleHelp size={13} aria-hidden="true"/>}/></Tooltip>;
  return <SideSheet visible title="参数配置" width="min(620px, 100vw)" className="xa27-text-parameters"
    maskStyle={{backgroundColor:'rgb(31 31 33 / 40%)'}} maskClosable={false} closeOnEsc onCancel={onCancel} footer={<><Button type="tertiary" onClick={onCancel}>取消</Button>
      <Button theme="solid" disabled={next.temperature === '' || next.topP === ''} onClick={()=>onApply(next)}>确定</Button></>}>
    <section className="xa27-text-parameter-fields" aria-label="模型参数">
      <div className="xa27-parameter-heading"><h3>参数配置</h3><Button type="tertiary" icon={<RefreshCw size={14}/>}
        onClick={()=>setNext({systemPrompt:'',temperature:'0.7',topP:'0.8'})}>重置</Button></div>
      {previewOnly && <p role="note">参数修改会更新调用示例。此处返回示例回复。</p>}
      <div className="xa27-system-prompt">
        <div>System Prompt {help('为模型提供角色、约束或输出格式。')}</div>
        <TextArea aria-label="System Prompt" rows={4} maxLength={8000} value={next.systemPrompt}
          placeholder="请输入 System 描述文案" onChange={value=>change('systemPrompt',value)}/>
        <div><Button type="tertiary" size="small" onClick={()=>change('systemPrompt','你是一个大模型领域的专家。')}>你是一个大模型领域的专家。</Button>
          <span>{next.systemPrompt.length}/8000</span></div>
      </div>
      {parameterFields.map(([field,label,max,description])=><div className="xa27-parameter" key={field}>
        <div>{label} {help(description)}</div>
        <div><Slider aria-label={label} min={0} max={max} step={0.001} value={Number(next[field])}
          onChange={value=>change(field,String(value))}/>
          <InputNumber aria-label={`${label} 数值`} min={0} max={max} step={0.001} precision={3} hideButtons
            value={next[field]} onChange={value=>change(field,String(value ?? ''))}/></div>
      </div>)}
      {model?.output > 0 && <div className="xa27-parameter"><div>max_tokens {help('模型支持的最大输出 Token 数。')}</div>
        <output>{model.output}</output></div>}
      {code && <section className="xa27-parameter-code" aria-label="示例代码">
        <h3>示例代码</h3><div><span>Python</span><Button type="tertiary" theme="borderless" icon={<Copy size={16}/>}
          aria-label="复制示例代码" onClick={async()=>{
            try { await navigator.clipboard.writeText(code); Toast.success('已复制示例代码'); }
            catch { Toast.error('复制失败，请重试'); }
          }}/></div><pre>{code}</pre>
      </section>}
    </section>
  </SideSheet>;
}

function ExperienceHistory({ conversations, currentId, onCancel, onSelect }) {
  const [query,setQuery] = useState('');
  const match = query.trim().toLowerCase();
  const rows = conversations.filter(row=>[row.title,row.modelName].some(label=>label?.toLowerCase().includes(match)));
  return <SideSheet visible title="历史对话" width="min(600px, 100vw)" className="xa27-experience-history"
    maskStyle={{backgroundColor:'rgb(31 31 33 / 30%)',backdropFilter:'blur(4px)'}} maskClosable closeOnEsc onCancel={onCancel}>
    <Input aria-label="搜索历史对话" placeholder="搜索历史对话" prefix={<Search size={15} aria-hidden="true"/>}
      value={query} maxLength={50} onChange={setQuery} showClear/>
    <div className="xa26-experience-history">
      {rows.length ? rows.map(row=><button type="button" key={row.id} aria-current={row.id===currentId ? 'true' : undefined}
        onClick={()=>onSelect(row)}><strong>{row.title}</strong>{row.modelName && <Tag>{row.modelName}</Tag>}</button>)
        : <p role="status">{match ? '没有匹配的历史对话' : '暂无历史对话'}</p>}
    </div>
  </SideSheet>;
}

function ModelPicker({ value, onChange, models, disabled, experienceTabs }) {
  const [open, setOpen] = useState(false);
  const selected = models.find(item => item.id === value);
  return (
    <div className="pg-model-picker">
      <Button
        className="pg-model"
        type="tertiary"
        icon={<ChevronDown size={15}/>}
        iconPosition="right"
        disabled={disabled}
        aria-label="选择模型"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        {experienceTabs && selected && <MarketModelIcon logo={selected.logo}/>}
        <span>{selected ? experienceTabs ? selected.name : displayLabel(selected.name, selected.provider) : experienceTabs ? '选择模型' : '请选择模型'}</span>
      </Button>
      <ModelSelectDialog
        open={open}
        models={models}
        value={value}
        modeTabs={experienceTabs}
        onApply={(next) => {
          if (onChange(next) === false) return false;
          setOpen(false);
        }}
        onClose={() => setOpen(false)}
      />
    </div>
  );
}

export default function TextExperience({ onCompare, title = "文本生成", imageUploadEnabled = false, initialServiceId = "", owner = "", project, experienceTabs,
  tenantRoutes = [], internalProjectServices, onReturnToRouting }) {
  const directory = useServiceDirectory('text',project,internalProjectServices);
  const routeCandidates = directory.internal ? directory.models.filter(model => !model.independentService) : directory.models;
  const routeModels = tenantRoutes.filter(route => isTenantRouteCall(route.callId)).map(route => {
    const config = activeTenantVersion(route)?.config;
    const callable = Boolean(route.enabled && config && routeTargets(config,routeCandidates,route.callId).length);
    return { id:route.callId,callId:route.callId,name:tenantRouteLabel(route),provider:'智能路由',type:'text',billing:directory.internal ? '内部使用' : '按量计费',
      inputModalities:['text'],tasks:['text'],callable,reason:!route.enabled ? '当前路由未生效' : '当前项目暂无可调用的路由候选模型' };
  });
  const models = [...routeModels,...directory.models];
  const available = {...directory,models};
  const routeEntry = isTenantRouteCall(initialServiceId);
  const draftKind = routeEntry ? `text-route:${project?.id || ''}:${initialServiceId}` : 'text';
  const {settings,error:settingsError}=useExperienceSettings('text');
  const recommendations=experienceTabs ? xa26Prompts : settings?.recommendations || [];
  const [draft] = useState(() => { try { return readExperienceDraft(owner, draftKind); } catch { return { storageError: '草稿读取失败，请核对本地存储' }; } });
  const ticket = useRef(null);
  const [model, setModel] = useState(initialServiceId || draft.model || models.find(item => item.callable)?.id || '');
  const [images, setImages] = useState(draft.images || []);
  const [readingImages, setReadingImages] = useState(false);
  const imageInput = useRef();
  const imageUrls = useRef(new Set());
  const imageReadVersion = useRef(0);
  const currentModel = useRef(model);
  const [text, setText] = useState(draft.text || "");
  const [messages, setMessages] = useState([]);
  const [conversations, setConversations] = useState([]);
  const historyRequest=useRef(0),resumeId=useRef(draft.conversationId);
  const [conversationId, setConversationId] = useState(draft.conversationId || "");
  const [home, setHome] = useState(true);
  const [busy, setBusy] = useState(false);
  const [deepThinking, setDeepThinking] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [temperature, setTemperature] = useState(draft.temperature || "0.7");
  const [topP, setTopP] = useState(draft.topP || "0.8");
  const [systemPrompt, setSystemPrompt] = useState(draft.systemPrompt || "");
  const [requestTier,setRequestTier] = useState('');
  const [ratings, setRatings] = useState({});
  const [expanded, setExpanded] = useState({});
  const [notice, setNotice] = useState("");
  const timer = useRef();
  const end = useRef();
  const [newDialog, setNewDialog] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [compareOpen,setCompareOpen] = useState(false);

  currentModel.current = model;
  const selectedModel = models.find(item => item.id === model);
  const selectedRoute = tenantRoutes.find(route => route.callId === model);
  const autoConfig = model === 'moma/auto' ? activeTenantVersion(selectedRoute)?.config : null;
  const defaultModel = directory.models.find(item => item.callable)?.id;
  useEffect(() => { if (!model && defaultModel) setModel(defaultModel); }, [model,defaultModel]);
  const canUploadImages = imageUploadEnabled && supportsImageInput(selectedModel);
  useEffect(() => () => {
    imageReadVersion.current++;

  }, []);
  const removeImage = (image) => {
    URL.revokeObjectURL(image.url);
    imageUrls.current.delete(image.url);
    setImages(current => current.filter(item => item.url !== image.url));
  };
  const changeModel = (next) => {
    if ((images.length || readingImages) && !supportsImageInput(models.find(item => item.id === next))) {
      setNotice("请先移除已添加的图片，再切换到不支持图片输入的模型。");
      return false;
    }
    setModel(next);
    setNotice("");
  };
  const attachImages = async (files) => {
    const selected = Array.from(files);
    if (!selected.length || readingImages || busy) return;
    const error = imageInputError(selectedModel, selected, images.length);
    if (error) { setNotice(error); return; }
    setReadingImages(true);
    const readVersion = imageReadVersion.current;
    const next = [];
    try {
      for (const file of selected) {
        const url = URL.createObjectURL(file);
        next.push({ name: file.name, url });
        const preview = new window.Image();
        preview.src = url;
        await preview.decode();
      }
      if (currentModel.current !== model || imageReadVersion.current !== readVersion) throw new Error("draft changed");
      next.forEach(image => imageUrls.current.add(image.url));
      setImages(current => [...current, ...next]);
      setNotice("");
    } catch {
      next.forEach(image => URL.revokeObjectURL(image.url));
      if (imageReadVersion.current === readVersion) setNotice("图片无法读取，请重新选择图片。");
    } finally { if (imageReadVersion.current === readVersion) setReadingImages(false); }
  };

  const activeConversation = conversations.find(
    (item) => item.id === conversationId,
  );
  const conversationActive = !home && Boolean(conversationId);

  useEffect(() => () => {clearTimeout(timer.current);ticket.current=null;}, []);
  function restoreConversation(row){
    setRequestTier('');
    setConversationId(row.id);setMessages(row.messages);setModel(row.serviceId);
    setDeepThinking(row.deepThinking);setTemperature(String(row.temperature));setTopP(String(row.topP));
    setHome(false);setNotice('');
  }
  async function refreshHistory(signal){
    const requestId=++historyRequest.current;
    try{
      const {conversations}=await marketRequest('conversations',null,signal);
      if(requestId!==historyRequest.current)return;
      setConversations(conversations);
      if(resumeId.current){
        const row=conversations.find(item=>item.id===resumeId.current);
        resumeId.current=null;
        if(row)restoreConversation(row);
        else setConversationId('');
      }
    }catch(error){
      if(requestId===historyRequest.current && !signal?.aborted)setNotice(error.message);
    }
  }
  useEffect(()=>{
    if(!owner)return;
    const controller=new AbortController();
    void refreshHistory(controller.signal);
    return ()=>{historyRequest.current++;controller.abort();};
  },[owner]);
  useEffect(() => {
    if (draft.storageError) { setNotice(draft.storageError); return; }
    try { saveExperienceDraft(owner, draftKind, { model, text, images, conversationId, temperature, topP, systemPrompt }); }
    catch { setNotice('草稿无法保存，请检查浏览器存储。'); }
  }, [owner, draftKind, model, text, images, conversationId, temperature, topP, systemPrompt]);
  useEffect(() => {
    if (conversationActive) end.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, conversationActive]);

  const finish = async (id, pendingId, question, shouldFail, pendingMessages) => {
    const current=ticket.current;
    let response;
    try {
      const pending=pendingMessages.find(item=>item.id===pendingId);
      response=await finishExperience(current,{prompt:question,simulateDenied:shouldFail,
        ...(autoConfig && !autoConfig.preventOverrides && requestTier && {routing:{cost_tier:requestTier}}),
        textTurn:{conversationId:id,messageId:pendingId,question,
        images:(pending.images || []).map(image=>image.name),deepThinking,temperature:Number(temperature),topP:Number(topP)}});
    } catch (error) {
      if(ticket.current!==current)return;
      const stopped = pendingMessages.map(item => item.id === pendingId ? { ...item, status: 'stopped', answer: error.message } : item);
      setMessages(stopped); setNotice(error.message); setBusy(false); return;
    }
    if(ticket.current!==current)return;
    const denied=response.invocationError;
    const routeResult = response.routing;
    const result = denied
      ? {
          id: pendingId,
          question,
          status: "error",
          code: response.httpStatus,
          requestId: ticket.current.requestId,
          error: denied.code,
          message: denied.message,
          raw: JSON.stringify(denied),
        }
      : {
          id: pendingId,
          question,
          status: "success",
          answer: response.experience?.answer || response.choices?.[0]?.message?.content,
          points: response.experience?.points,
          ...(routeResult && {routing:routeResult,modelName:routeResult.modelName,provider:routeResult.provider,callId:response.model}),
        };
    const next = pendingMessages.map((item) =>
      item.id === pendingId ? { ...item, ...result } : item,
    );
    setMessages(next);
    void refreshHistory();
    if (!denied) { setText(""); setImages([]); }
    setBusy(false);
  };

  const send = (prompt = text) => {
    const question = prompt.trim();
    if ((!question && !images.length) || busy || readingImages) return;
    if (images.length && !canUploadImages) { setNotice("当前模型不支持图片输入。"); return; }
    try { ticket.current = beginExperience(available, model, 'text', { images: images.length > 0 }); } catch (error) { setNotice(error.message); return; }
    const id = conversationId || crypto.randomUUID();
    const pendingId = crypto.randomUUID();
    const pending = { id: pendingId, question, images, modelName: ticket.current.modelName, provider: selectedModel.provider, callId: selectedModel.callId, status: "loading" };
    const next = [...(conversationId ? messages : []), pending];
    setConversationId(id);
    setHome(false);
    setMessages(next);
    setNotice("");
    setBusy(true);
    resumeId.current=null;
    timer.current = setTimeout(
      () =>
        finish(
          id,
          pendingId,
          question.replace("模拟调用失败：", ""),
          question.includes("模拟调用失败"),
          next,
        ),
      700,
    );
  };

  const stopGeneration = () => {
    ticket.current=null;
    clearTimeout(timer.current);
    const next = messages.map((item) =>
      item.status === "loading"
        ? { ...item, status: "stopped", answer: "已停止生成。" }
        : item,
    );
    setMessages(next);
    setBusy(false);
  };

  const regenerate = (index) => {
    if (busy) return;
    const original = messages[index];
    try { ticket.current = beginExperience(available, model, 'text', { images: Boolean(original.images?.length) }); } catch (error) { setNotice(error.message); return; }
    const next = messages.map((item, i) =>
      i === index ? { ...item, modelName: ticket.current.modelName, provider: selectedModel.provider, callId: selectedModel.callId, status: "loading" } : item,
    );
    setMessages(next);
    setBusy(true);
    timer.current = setTimeout(
      () =>
        finish(
          conversationId,
          original.id,
          original.question,
          original.status === "error",
          next,
        ),
      700,
    );
  };

  const blank = () => {
    resumeId.current=null;
    ticket.current=null;
    imageReadVersion.current++;
    setReadingImages(false);
    images.forEach(image => URL.revokeObjectURL(image.url));
    images.forEach(image => imageUrls.current.delete(image.url));
    setImages([]);
    clearTimeout(timer.current);
    setBusy(false);
    setConversationId("");
    setMessages([]);
    setText("");
    setDeepThinking(false);
    setHome(true);
  };
  const requestBlank = () => {
    if (text.trim() || images.length || readingImages || busy || messages.length) setNewDialog(true);
    else blank();
  };
  const choosePrompt = (prompt) => setText(prompt);
  const copy = (value) =>
    navigator.clipboard?.writeText(value).then(() => {
      setNotice("已复制");
      setTimeout(() => setNotice(""), 1200);
    });
  const read = (value) => {
    speechSynthesis.cancel();
    speechSynthesis.speak(new SpeechSynthesisUtterance(value));
  };
  const answerText = (item) => [displayBusinessCopy(item.answer), ...(item.points || []).map(displayBusinessCopy)].join("\n");
  const modelPicker = <ModelPicker disabled={busy} models={models} value={model} onChange={changeModel} experienceTabs={experienceTabs}/>;
  const historyPicker = <Select aria-label="恢复历史对话" placeholder="历史对话" value="" disabled={busy}
    optionList={conversations.map(row => ({value:row.id,label:row.title}))}
    onChange={id => { const row = conversations.find(item => item.id === id); if (row && !busy) restoreConversation(row); }} />;
  const suggestedPrompts = <div className="tx-suggestions">
    {recommendations.map(([label, prompt]) => (
      <Button theme="borderless" type="tertiary" key={label} onClick={() => choosePrompt(prompt)}>
        <span>{label}</span>{experienceTabs ? <img src={experienceArt+'prompt-arrow.svg'} alt=""/> : <ArrowDownRight size={14} aria-hidden="true"/>}
      </Button>
    ))}
  </div>;
  const conversationControls = experienceTabs && <div className="tenant-xa26-conversation-actions">
    <Button theme="borderless" type="tertiary" aria-label="新建对话" title="新建对话" icon={<img src={experienceArt+'clear-context.svg'} alt=""/>} onClick={requestBlank}/>
    <Button theme="borderless" type="tertiary" aria-label="历史对话" title="历史对话" icon={<img src={experienceArt+'history.svg'} alt=""/>} disabled={busy} onClick={()=>setHistoryOpen(true)}/>
  </div>;
  return (
    <section
      className={`playground tx-page ${conversationActive ? "has-messages tx-conversation" : ""}`}
    >
      {experienceTabs && <div className="tenant-xa26-experience-bar">
        {modelPicker}
        {!selectedRoute && <Button className="xa26-experience-params" type="tertiary" icon={<img src={experienceArt+'parameters.svg'} alt=""/>}
          onClick={()=>setSettingsOpen(true)}>参数配置</Button>}
        <span>{displayLabel(project?.name || '当前项目', '仅我的记录')}</span>
      </div>}
      {routeEntry && onReturnToRouting && <div className="tx-route-back"><Button theme="borderless" type="tertiary" onClick={onReturnToRouting}>返回智能路由</Button></div>}
      {(directory.error || settingsError || directory.identityError || (experienceTabs ? selectedModel?.reason : !selectedModel?.callable)) &&
        <p className={experienceTabs ? 'xa26-experience-status' : undefined} role="status">{directory.error || settingsError || directory.identityError || selectedModel?.reason || '请选择可体验的模型'}</p>}
      {conversationActive && !experienceTabs ? (
        <div className="tx-topbar">
          <Button theme="borderless" type="tertiary" onClick={blank}>
            <ArrowLeft size={17} />
            返回
          </Button>
          <strong>{activeConversation?.title || messages[0]?.question.slice(0,22) || "新对话"}</strong>
          <Button theme="borderless" type="tertiary" onClick={requestBlank}>新建对话</Button>
        </div>
      ) : experienceTabs ? null : (
        <FrontPageHeader className="pg-heading" title={title} icon={Languages} description={imageUploadEnabled ? "文本生成用于问答、创作和翻译；支持图片输入的模型还可进行图文理解。" : "文本生成模型用于理解和生成文字；多模态理解模型还可以分析图片、视频等内容。"}
          actions={<div className="pg-heading-actions">
            {historyPicker}
            {onCompare && <Button className="pg-compare-entry" type="tertiary" onClick={onCompare}>模型对比</Button>}
            <Button theme="solid" onClick={requestBlank}>新建对话</Button>
          </div>} />
      )}
      <div className="pg-workspace">
        {conversationActive ? (
          <div className="pg-history tx-message-list">
            {messages.map((item, index) => (
              <article key={item.id}>
                <div className="pg-question">{item.images?.length > 0 && <div className="tx-image-list">{item.images.map((image, i) => <span key={i}>{image.url ? <img src={image.url} alt={image.name} /> : <><ImageIcon size={18} /><small>{image.name}</small></>}</span>)}</div>}{item.question}</div>
                <div className="pg-answer">
                  <div className="pg-answer-meta">
                    <strong>{displayLabel(item.modelName || activeConversation?.modelName || selectedModel?.name || "模型不可用", item.provider)}</strong>
                    {item.status !== "loading" && (
                      <small>
                        {item.status === "error" ? "调用失败" : "刚刚"}
                      </small>
                    )}
                  </div>
                  {item.routing && item.status === 'success' && <p className="tx-route-trace"><code>{item.routing.id}</code>（v{item.routing.version}）
                    {item.routing.fallback && ` · ${item.routing.fallback === 'model' ? '备用模型' : '备用供应商'}`}
                    {item.routing.reason && <> · <code>{item.routing.reason}</code></>}</p>}
                  {item.status === "loading" ? (
                    <div className="tx-loading">
                      <i />
                      <span>正在生成回答…</span>
                    </div>
                  ) : item.status === "error" ? (
                    <div className="tx-error">
                      <h3>模型调用出错</h3>
                      <p>{item.message}</p>
                      <dl>
                        <div>
                          <dt>错误码</dt>
                          <dd>{item.code}</dd>
                        </div>
                        <div>
                          <dt>RequestId</dt>
                          <dd>{item.requestId}</dd>
                        </div>
                      </dl>
                      <Button theme="borderless" type="tertiary"
                        onClick={() =>
                          setExpanded((value) => ({
                            ...value,
                            [item.id]: !value[item.id],
                          }))
                        }
                      >
                        {expanded[item.id] ? "收起错误详情" : "展开错误详情"}{" "}
                        {expanded[item.id] ? (
                          <ChevronUp size={14} />
                        ) : (
                          <ChevronDown size={14} />
                        )}
                      </Button>
                      {expanded[item.id] && <pre>{item.raw}</pre>}
                    </div>
                  ) : (
                    <div className="pg-answer-body">
                      <p>{displayBusinessCopy(item.answer)}</p>
                      {item.points && (
                        <ol>
                          {item.points.map((point) => (
                            <li key={point}>{displayBusinessCopy(point)}</li>
                          ))}
                        </ol>
                      )}
                    </div>
                  )}
                  {item.status !== "loading" && (
                    <div className="pg-answer-actions">
                      <Button theme="borderless" type="tertiary"
                        aria-label="复制"
                        onClick={() => copy(answerText(item))}
                      >
                        <Copy size={15} />
                      </Button>
                      <Button theme="borderless" type="tertiary"
                        aria-label="重新生成"
                        onClick={() => regenerate(index)}
                      >
                        <RefreshCw size={15} />
                      </Button>
                      <Button theme="borderless" type="tertiary"
                        aria-label="有帮助"
                        aria-pressed={ratings[item.id] === "up"}
                        onClick={() =>
                          setRatings((value) => ({ ...value, [item.id]: "up" }))
                        }
                      >
                        <ThumbsUp size={15} />
                      </Button>
                      <Button theme="borderless" type="tertiary"
                        aria-label="没帮助"
                        aria-pressed={ratings[item.id] === "down"}
                        onClick={() =>
                          setRatings((value) => ({
                            ...value,
                            [item.id]: "down",
                          }))
                        }
                      >
                        <ThumbsDown size={15} />
                      </Button>
                      <Button theme="borderless" type="tertiary"
                        aria-label="朗读"
                        onClick={() => read(answerText(item))}
                      >
                        <Volume2 size={15} />
                      </Button>
                    </div>
                  )}
                </div>
              </article>
            ))}
            <div ref={end} />
          </div>
        ) : (
          <>
            <div className="pg-welcome">
              {experienceTabs ? <h2>欢迎体验 <em>文本生成</em>，今天你有什么新想法？</h2> : <><h2>有什么可以帮你？</h2>
                <p>{imageUploadEnabled ? (canUploadImages ? "输入文字，或上传图片进行问答、创作和翻译。" : "输入文字完成问答、创作和翻译。") : "输入文字完成问答、创作和翻译，也可添加图片或视频进行理解。"}</p></>}
            </div>
            {!experienceTabs && suggestedPrompts}
          </>
        )}

        {conversationControls}
        <form
          className="pg-composer tx-composer"
          onSubmit={(event) => {
            event.preventDefault();
            send();
          }}
        >
          {images.length > 0 && <div className="tx-image-list" aria-label="已添加的图片">{images.map(image => <span key={image.url}><img src={image.url} alt={image.name} /><Button theme="borderless" type="tertiary" aria-label={`移除图片 ${image.name}`} onClick={() => removeImage(image)} disabled={readingImages}><X size={14} /></Button></span>)}</div>}
          <TextArea
            borderless
            autosize={{minRows:3,maxRows:9}}
            aria-label="输入消息"
            disabled={busy}
            value={text}
            onChange={setText}
            placeholder={experienceTabs ? "输入问题，我可以完成问题解答、文案生成等多种任务，Shift + Enter 换行。"
              : imageUploadEnabled ? (canUploadImages ? "输入问题，或上传图片进行分析" : "输入问题") : "输入问题，或添加图片、视频进行分析"}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                send();
              }
            }}
          />
          {imageUploadEnabled && <input ref={imageInput} type="file" hidden multiple accept={IMAGE_ACCEPT} onChange={event => { attachImages(event.target.files); event.target.value = ""; }} />}
          <div className="pg-toolbar">
            {(!imageUploadEnabled || canUploadImages) && <Button theme="borderless" type="tertiary"
              className="pg-add pg-add-icon"
              aria-label={imageUploadEnabled ? "上传图片" : "添加附件"}
              title={imageUploadEnabled ? "上传图片（JPG、PNG、WebP、GIF；最多 4 张，每张 5 MB）" : "添加附件"}
              disabled={readingImages || busy}
              onClick={imageUploadEnabled ? () => imageInput.current?.click() : undefined}
            >
              {imageUploadEnabled ? <ImagePlus size={21} /> : <Plus size={21} />}
            </Button>}
            <div className="pg-text-tools">
              {!selectedRoute && <><Button theme="borderless" type="tertiary"
                aria-label="深度思考"
                title="深度思考"
                aria-pressed={deepThinking}
                onClick={() => setDeepThinking(!deepThinking)}
              >
                <BrainCircuit size={18} />
              </Button>
              {!experienceTabs && <Button theme="borderless" type="tertiary"
                aria-label="参数设置"
                title="参数设置"
                onClick={() => setSettingsOpen(true)}
              >
                <SlidersHorizontal size={18} />
              </Button>}</>}
            </div>
            {experienceTabs && onCompare && <Button className="xa26-add-compare" theme="borderless" type="tertiary" icon={<Plus size={14}/>}
              aria-haspopup="dialog" aria-expanded={compareOpen} onClick={()=>setCompareOpen(true)}>添加模型对比</Button>}
            <div className="pg-primary-actions">
              {autoConfig && <Select aria-label="本次成本偏好" size="small" disabled={busy || autoConfig.preventOverrides}
                value={autoConfig.preventOverrides ? '' : requestTier} onChange={setRequestTier}
                optionList={[{value:'',label:autoConfig.preventOverrides ? '工作区已锁定' : '工作区默认'},
                  ...autoStrategies.map(row=>({value:row.costTier,label:row.name}))]} />}
              <span className="pg-count">{text.length}/6000</span>
              {!experienceTabs && modelPicker}
              {busy ? (
                <Button theme="solid"
                  className="pg-send"
                  aria-label="停止生成"
                  onClick={stopGeneration}
                >
                  <Square size={15} />
                </Button>
              ) : (
                <Button theme="solid"
                  className="pg-send"
                  htmlType="submit"
                  aria-label="发送"
                  disabled={!selectedModel?.callable || (!text.trim() && !images.length) || readingImages}
                >
                  {experienceTabs ? <img className="xa26-send-icon" src={experienceArt+(selectedModel?.callable && (text.trim() || images.length) && !readingImages ? 'send.svg' : 'send-disabled.svg')} alt=""/> : <ArrowUp size={18} />}
                </Button>
              )}
            </div>
          </div>
        </form>
        {experienceTabs && !conversationActive && suggestedPrompts}
        {!experienceTabs && <p className="pg-quota-note">
          AI
          回复可能存在偏差，使用前请自行核实。{directory.internal ? '用量与成本计入当前项目。' : '用量与费用以当前项目的调用记录为准。'}
        </p>}
      </div>
      {experienceTabs && <p className="pg-quota-note xa26-experience-note">
        {directory.internal ? '用量与成本计入当前项目。' : '模型调用体验会消耗 Token，并可能产生费用，实际费用按模型计费规则计算。'}<br/>
        回复由人工智能模型生成，使用前请自行核实内容的准确性。
      </p>}

      {experienceTabs && onCompare && <ModelSelectDialog open={compareOpen} models={directory.models.filter(item=>item.id !== model)}
        onApply={next=>onCompare([...new Set([selectedModel?.callable && model,next].filter(Boolean))])} onClose={()=>setCompareOpen(false)}/>}

      {experienceTabs && historyOpen && <ExperienceHistory conversations={conversations} currentId={conversationId}
        onCancel={()=>setHistoryOpen(false)} onSelect={row=>{restoreConversation(row);setHistoryOpen(false);}}/>}
      <Modal visible={newDialog} title="新建对话？" okText="确认新建" cancelText="取消"
        maskClosable={false} onCancel={() => setNewDialog(false)} onOk={() => { setNewDialog(false); blank(); }}>
        <p>{images.length ? "确认后将移除未发送的图片；已发送的对话仍可从历史记录恢复。" : "当前草稿、生成状态或对话内容不会删除，仍可从历史记录恢复。"}</p>
      </Modal>
      {experienceTabs && settingsOpen && <ExperienceParameters model={selectedModel} values={{systemPrompt,temperature,topP}}
        onCancel={()=>setSettingsOpen(false)} onApply={values=>{
          setSystemPrompt(values.systemPrompt); setTemperature(values.temperature); setTopP(values.topP); setSettingsOpen(false);
        }}/>}
      {!experienceTabs && <Modal visible={settingsOpen} title="参数设置" width="min(480px, calc(100vw - 24px))"
        onCancel={() => setSettingsOpen(false)} footer={<>
          <Button type="tertiary" onClick={() => { setSystemPrompt(""); setTemperature("0.7"); setTopP("0.8"); }}>恢复推荐值</Button>
          <Button theme="solid" onClick={() => setSettingsOpen(false)}>完成</Button>
        </>}>
        <div className="tx-parameter-fields">
          <label>系统提示词
            <TextArea value={systemPrompt} onChange={setSystemPrompt} placeholder="设定模型角色、回答范围或输出格式" />
          </label>
          <div>Temperature <output>{temperature}</output>
            <Slider aria-label="Temperature" min={0} max={2} step={0.1} value={Number(temperature)} onChange={value => setTemperature(String(value))} />
            <small>创意写作可适当提高；事实问答建议保持较低。</small>
          </div>
          <div>Top P <output>{topP}</output>
            <Slider aria-label="Top P" min={0} max={1} step={0.1} value={Number(topP)} onChange={value => setTopP(String(value))} />
            <small>通常只调整 Temperature 或 Top P 其中一个。</small>
          </div>
        </div>
      </Modal>}
      {notice && (
        <div className="copy-toast" role="status">
          {notice === "已复制" && <Check size={15} />}
          {notice}
        </div>
      )}
    </section>
  );
}
