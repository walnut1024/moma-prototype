import { useEffect, useId, useRef, useState } from 'react';
import {
  ArrowRight, ChartNoAxesColumn, KeyRound, Layers3, Package, Plug, ReceiptText, Search, Sparkles,
} from 'lucide-react';
import { resolvePortalTemplate, portalTenantLinks } from '../portal-templates.mjs';
import { portalRegionIcons, resolvePortalRegions } from './customer-portal-sections.mjs';
import './CustomerPortal.css';
import './CustomerPortal.brands.css';
import './CustomerPortal.sections.css';
import './CustomerPortal.layouts.css';

const serviceIcons = {
  market: Layers3, experience: Sparkles, tools: Plug, keys: KeyRound,
  plans: Package, orders: ReceiptText, usage: ChartNoAxesColumn,
};

const catalogueGroups = {
  modelsCategory: ['market', 'experience'],
  accessCategory: ['keys', 'tools'],
  accountCategory: ['usage', 'orders', 'plans'],
};

const developerSteps = [
  { id: 'experience', title: '体验模型', description: '用已授权模型验证任务效果。' },
  { id: 'keys', title: '获取 API 密钥', description: '在获授权的项目中管理调用密钥。' },
  { id: 'tools', title: '查看接入指南', description: '按文档配置客户端并发起调用。' },
];

function PortalServices({ actions, href, layout, id, jumpTarget, content }) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  if (!actions.length) return null;
  const isCatalogue = layout === 'catalog';
  const groups = isCatalogue ? Object.entries(catalogueGroups).filter(([, services]) =>
    actions.some(action => services.includes(action.id))) : [];
  const activeCategory = groups.some(([key]) => key === category) ? category : '';
  const keyword = query.trim().toLowerCase();
  const results = isCatalogue ? actions.filter(action =>
    (!activeCategory || catalogueGroups[activeCategory].includes(action.id)) &&
    (!keyword || (action.label + ' ' + action.description).toLowerCase().includes(keyword))) : actions;
  return <section className="customer-portal-services" data-portal-region="services" id={id}
    tabIndex={jumpTarget ? -1 : undefined} aria-labelledby={id + '-title'}>
    <h2 className="customer-portal-services-title" id={id + '-title'}>{content.servicesTitle}</h2>
    {isCatalogue && <div className="customer-portal-catalogue-controls" role="search" aria-label="筛选门户服务">
      <label className="customer-portal-catalogue-search">
        <Search size={18} aria-hidden="true" />
        <input type="search" aria-label="搜索服务入口" placeholder={content.searchPlaceholder}
          value={query} onChange={event => setQuery(event.target.value)} />
      </label>
      <select aria-label="服务分类" value={activeCategory} onChange={event => setCategory(event.target.value)}>
        <option value="">全部服务</option>
        {groups.map(([key]) => <option key={key} value={key}>{content[key]}</option>)}
      </select>
    </div>}
    {results.length === 0 && <p className="customer-portal-empty" role="status">未找到匹配的服务。</p>}
    <ul className="customer-portal-service-list">
      {results.map(({ id, label, description }) => {
        const Icon = serviceIcons[id];
        return <li key={id} data-service={id}>
          <a className="customer-portal-service" href={href(id)}>
            <Icon size={20} strokeWidth={1.65} aria-hidden="true" />
            <span className="customer-portal-service-copy">
              <strong>{label}</strong>
              <span>{description}</span>
            </span>
            <ArrowRight className="customer-portal-service-arrow" size={16} aria-hidden="true" />
          </a>
        </li>;
      })}
    </ul>
  </section>;
}

function PortalQuickstart({ actions, href }) {
  const steps = developerSteps.filter(step => actions.some(action => action.id === step.id));
  if (!steps.length) return null;

  return <ol className="customer-portal-quickstart" aria-label="接入步骤">
    {steps.map(({ id, title, description }) => <li key={id}>
      <a href={href(id)}>{title}</a>
      <span>{description}</span>
    </li>)}
  </ol>;
}

function PortalTrial({ actions, href, image, tasks }) {
  const [selection, setSelection] = useState(0);
  const selectedIndex = tasks[selection] ? selection : 0;
  const task = tasks[selectedIndex];
  const experience = actions.find(action => action.id === 'experience');
  return <div className="customer-portal-trial" data-portal-region="trials">
    {image && <img className="customer-portal-trial-art" src={image} alt="" referrerPolicy="no-referrer" />}
    <div className="customer-portal-trial-body">
      <label>体验任务
        <select value={selectedIndex} onChange={event => setSelection(Number(event.target.value))}>
          {tasks.map(({ title }, index) => <option key={index} value={index}>{title || '未命名任务'}</option>)}
        </select>
      </label>
      <div className="customer-portal-trial-input">
        <strong>输入示例</strong>
        <p>{task.prompt}</p>
      </div>
      {experience && <a className="customer-portal-scenario-link" href={href(experience.id)}>进入模型体验</a>}
    </div>
  </div>;
}

function PortalScenarios({ content, id, actions, href, preview, icons }) {
  const [selection, setSelection] = useState(0);
  const selectedIndex = content.scenarios[selection] ? selection : 0;
  const scenario = content.scenarios[selectedIndex];
  const entry = actions.find(action => action.id === scenario.service);
  const Illustration = serviceIcons[icons[selectedIndex]] || serviceIcons[scenario.service] || Sparkles;
  return <section className="customer-portal-scenarios" data-portal-region="scenarios" id={id} tabIndex={preview ? undefined : -1}
    aria-labelledby={id + '-title'}>
    <div className="customer-portal-frame">
      <div className="customer-portal-section-head">
        <h2 id={id + '-title'}>{content.scenariosTitle}</h2>
        {content.scenariosIntro && <p>{content.scenariosIntro}</p>}
      </div>
      <fieldset className="customer-portal-scenario-tabs" aria-label="切换应用场景">
        {content.scenarios.map(({ title }, index) => <label key={index}>
          <input type="radio" name={id + '-choice'} checked={selectedIndex === index}
            onChange={() => setSelection(index)} />
          <span>{title || '未命名场景'}</span>
        </label>)}
      </fieldset>
      <div className="customer-portal-scenario-panel">
        <div className="customer-portal-scenario-visual">
          <div className="customer-portal-scenario-example">
            <Illustration size={26} strokeWidth={1.55} aria-hidden="true" />
            <ScenarioExamples examples={scenario.examples} />
          </div>
        </div>
        <div className="customer-portal-scenario-detail" aria-live="polite">
          <h3>{scenario.title || '未命名场景'}</h3>
          {scenario.description && <p>{scenario.description}</p>}
          {entry && <a className="customer-portal-scenario-link" href={href(entry.id)}>{entry.label}</a>}
        </div>
      </div>
    </div>
  </section>;
}

function ScenarioExamples({ examples = [] }) {
  if (!examples.length) return null;
  return <ul>{examples.map((example, index) => <li key={index}>{example}</li>)}</ul>;
}

function PortalPlanGuide({ title, items, id, href }) {
  return <section className="customer-portal-plan-guide customer-portal-frame" data-portal-region="plans" aria-labelledby={id + '-title'}>
    <h2 id={id + '-title'}>{title}</h2>
    <dl>
      {items.map(({ title: itemTitle, description }, index) =>
        <div key={index}><dt>{itemTitle}</dt><dd>{description}</dd></div>)}
    </dl>
    <a className="customer-portal-scenario-link" href={href('plans')}>查看可订购套餐</a>
  </section>;
}

function PortalStory({ content, capabilitiesId, scenariosId, scenarios, href, preview, icons }) {
  return <>
    {content.capabilities.length > 0 && <section className="customer-portal-capabilities" data-portal-region="capabilities"
      id={capabilitiesId} tabIndex={preview ? undefined : -1}
      aria-labelledby={capabilitiesId + '-title'}>
      <div className="customer-portal-frame">
        <div className="customer-portal-section-head">
          <h2 id={capabilitiesId + '-title'}>{content.capabilitiesTitle}</h2>
          {content.capabilitiesIntro && <p>{content.capabilitiesIntro}</p>}
        </div>
        <ul className="customer-portal-capability-list">
          {content.capabilities.map(({ title, description }, index) => {
            const Icon = serviceIcons[icons[index]] || Sparkles;
            return <li key={index}>
              <Icon size={25} strokeWidth={1.55} aria-hidden="true" />
              <div><h3>{title}</h3><p>{description}</p></div>
            </li>;
          })}
        </ul>
      </div>
    </section>}
    {content.advantages.length > 0 && <section className="customer-portal-advantages" data-portal-region="advantages"
      aria-labelledby={capabilitiesId + '-advantages'}>
      <div className="customer-portal-frame">
        <h2 id={capabilitiesId + '-advantages'}>{content.advantagesTitle}</h2>
        <ul>{content.advantages.map(({ title, description }, index) => <li key={index}><h3>{title}</h3><p>{description}</p></li>)}</ul>
      </div>
    </section>}
    {scenarios}
    {content.finalTitle.trim() && <section className="customer-portal-next" data-portal-region="final" aria-labelledby={scenariosId + '-next'}>
      <div className="customer-portal-frame">
        <div><h2 id={scenariosId + '-next'}>{content.finalTitle}</h2><p>{content.finalDescription}</p></div>
        <a className="customer-portal-primary" href={href('console')}>进入用户控制台</a>
      </div>
    </section>}
  </>;
}

export default function CustomerPortal({ templateId, config, siteLogo, siteTitle, siteName, preview = false }) {
  const portal = resolvePortalTemplate(templateId, config, siteLogo);
  const elementId = useId();
  const mainRef = useRef(null);
  const titleId = elementId + '-title';
  const contentId = elementId + '-content';
  const servicesId = elementId + '-services';
  const capabilitiesId = elementId + '-capabilities';
  const scenariosId = elementId + '-scenarios';
  const brand = siteName || portal?.name;
  const documentTitle = siteTitle || brand;

  useEffect(() => {
    if (preview || !documentTitle) return;
    const previousTitle = document.title;
    document.title = documentTitle;
    return () => {
      if (document.title === documentTitle) document.title = previousTitle;
    };
  }, [documentTitle, preview]);

  if (!portal) return null;
  const { title, description, logo, logoAlt, image, layout, heroMode, theme, lead, actions, regions } = portal;
  const overrides = preview ? config?.regions?.[layout] ?? regions : regions;
  const content = resolvePortalRegions(templateId, layout, overrides, portal);
  const icons = portalRegionIcons(templateId, layout);
  const href = id => preview ? undefined : portalTenantLinks[id];
  const Content = preview ? 'div' : 'main';
  const hasLongSections = content.capabilities.length > 0 || content.scenarios.length > 0;
  const sectionLinks = hasLongSections && !preview ? [
    ...(actions.length ? [[servicesId, content.servicesTitle]] : []),
    ...(content.capabilities.length ? [[capabilitiesId, content.capabilitiesTitle]] : []),
    ...(content.scenarios.length ? [[scenariosId, content.scenariosTitle]] : []),
  ] : [];
  const scenarios = content.scenarios.length > 0 && <PortalScenarios content={content} id={scenariosId} actions={actions}
    href={href} preview={preview} icons={icons.scenarios} />;
  const developer = layout === 'playground';
  const hasTrials = developer && content.trials.length > 0;
  const hasPlanGuide = layout === 'catalog' && content.planItems.length > 0 && portal.services.includes('plans');

  return <div className="customer-portal" data-template={templateId} data-layout={layout}
    data-hero-mode={layout === 'panorama' ? heroMode : undefined} data-theme={theme} data-preview={preview || undefined}>
    {!preview && <a className="customer-portal-skip" href={`#${contentId}`} onClick={event => {
      event.preventDefault();
      mainRef.current?.focus();
    }}>跳到主要内容</a>}

    <header className="customer-portal-header" data-section-nav={sectionLinks.length > 0 || undefined}>
      <div className="customer-portal-frame customer-portal-header-row">
        <div className="customer-portal-brand">
          {logo
            ? <img className="customer-portal-logo" data-wordmark={Boolean(logoAlt) || undefined}
              src={logo} alt={logoAlt} referrerPolicy="no-referrer" />
            : <Layers3 className="customer-portal-mark" size={25} strokeWidth={1.75} aria-hidden="true" />}
          {(!logoAlt || siteName) && <span>{brand}</span>}
        </div>
        {sectionLinks.length > 0 && <nav className="customer-portal-section-nav" aria-label="门户分区">
          {sectionLinks.map(([id, label]) => <button type="button" key={id} onClick={() => {
            const target = document.getElementById(id);
            target?.focus({ preventScroll: true });
            target?.scrollIntoView();
          }}>{label}</button>)}
        </nav>}
        <a className="customer-portal-console" href={href('console')}>用户控制台</a>
      </div>
    </header>

    <Content className="customer-portal-main" id={contentId} ref={mainRef} tabIndex={preview ? undefined : -1}>
      <div className="customer-portal-intro" data-has-services={Boolean(actions.length)}>
        <section className="customer-portal-hero" data-portal-region="hero" aria-labelledby={titleId}>
          <div className="customer-portal-hero-content">
            <h1 id={titleId}>{title}</h1>
            <p>{description}</p>
            <div className="customer-portal-hero-actions">
              <a className="customer-portal-primary" href={href(lead)}>{content.primaryLabel}</a>
            </div>
            {developer && <PortalQuickstart actions={actions} href={href} />}
          </div>
          {hasTrials && <PortalTrial actions={actions} href={href} image={image} tasks={content.trials} />}
          {image && !hasTrials && <figure className="customer-portal-photo" data-slot="portal-cover">
            <img className="customer-portal-art" src={image} alt="" fetchPriority={preview ? undefined : 'high'} referrerPolicy="no-referrer" />
          </figure>}
        </section>
        <PortalServices key={layout} actions={actions} href={href} layout={layout} id={servicesId}
          jumpTarget={sectionLinks.length > 0} content={content} />
      </div>
      {hasPlanGuide && <PortalPlanGuide title={content.plansTitle} items={content.planItems} id={elementId + '-plans'} href={href} />}
      <PortalStory content={content} capabilitiesId={capabilitiesId} scenariosId={scenariosId}
        href={href} scenarios={scenarios} preview={preview} icons={icons.capabilities} />
    </Content>

    <footer className="customer-portal-footer">
      <div className="customer-portal-frame customer-portal-footer-row">
        <span>{brand}</span>
        <nav aria-label="站点协议">
          <a href={href('terms')}>用户协议</a>
          <a href={href('privacy')}>隐私政策</a>
        </nav>
      </div>
    </footer>
  </div>;
}
