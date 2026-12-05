import { appBase } from './prototype-ui.mjs';
import { MAX_PORTAL_DESCRIPTION, normalizePortalRegions } from './portal-regions.mjs';
import { MAX_SITE_TEXT, siteImage } from './site-config.mjs';
import { tenantXa27Location } from './tenant-xa27-navigation.mjs';

export { MAX_PORTAL_DESCRIPTION } from './portal-regions.mjs';

const tenant = (page, query = '') => tenantXa27Location(appBase, '?page=' + page + query);

export const portalTenantLinks = {
  market: tenant('model-market'),
  experience: tenant('experience'),
  console: tenant('home'),
  tools: tenant('tool-connection'),
  keys: tenant('api-keys'),
  plans: tenant('billing', '&outerTab=modelSubscribe'),
  orders: tenant('billing'),
  usage: tenant('usage-statistics'),
  terms: appBase + '#/agreements/terms',
  privacy: appBase + '#/agreements/privacy',
};

const modelDirectory = { id: 'market', label: '模型目录', description: '查看当前空间提供的模型及使用权限' };
const modelExperience = { id: 'experience', label: '模型体验', description: '在线试用已获授权的模型' };
const projectKeys = { id: 'keys', label: 'API 密钥', description: '在已授权的项目中查看和管理密钥' };
const usage = { id: 'usage', label: '用量统计', description: '查询当前空间的模型调用用量' };
const tools = { id: 'tools', label: '工具接入', description: '查看常用客户端的接入步骤' };
const modelMarket = { id: 'market', label: '模型广场', description: '查看模型服务及当前账号可订购的模型' };
const plans = { id: 'plans', label: 'Token Plan', description: '查看可订购套餐及已购套餐' };
const orders = { id: 'orders', label: '订购与账单', description: '查询订购记录及账单' };
const portalAssets = appBase + 'assets/customer-portals/';

export const portalLayouts = {
  panorama: '品牌服务首页',
  catalog: '模型目录门户',
  playground: '开发接入门户',
};

const retiredPortalLayouts = {
  split: 'panorama',
  worklist: 'playground',
  banner: 'panorama',
  scenarios: 'panorama',
  plans: 'catalog',
};

const defaultExamples = { panorama: 'workspace', catalog: 'directory', playground: 'lab' };

export const portalServiceCatalogue = Object.fromEntries(
  [modelMarket, modelExperience, projectKeys, tools, usage, plans, orders].map(service => [service.id, service]),
);

export const portalTemplates = {
  developer: {
    name: '开发者门户',
    layout: 'playground',
    heading: '开始使用模型',
    description: '体验已授权模型，用项目 API 密钥接入应用。',
    lead: 'experience',
    actions: [modelExperience, projectKeys, tools, modelDirectory, usage],
  },
  workspace: {
    name: portalLayouts.panorama,
    layout: 'panorama',
    heading: '企业模型工作台',
    description: '查看所在空间的模型授权，管理项目密钥和调用用量。',
    lead: 'console',
    actions: [modelDirectory, projectKeys, usage, modelExperience, tools],
  },
  market: {
    name: 'Token 服务门户',
    layout: 'catalog',
    heading: '模型与 Token 服务',
    description: '浏览可订购模型和 Token Plan，在控制台管理订单与账单。',
    lead: 'market',
    actions: [
      modelMarket,
      plans,
      orders,
      { id: 'experience', label: '模型体验', description: '在线试用已订购或已获授权的模型' },
      { id: 'keys', label: 'API 密钥', description: '在用户控制台管理调用密钥' },
    ],
  },
  southern: {
    name: '南航集团门户',
    theme: 'portal-southern',
    layout: 'panorama',
    heroMode: 'overlay',
    heading: '南航模型服务平台',
    description: '面向南航业务与技术团队，体验已授权模型并接入应用。',
    logo: portalAssets + 'southern-wordmark.png',
    logoAlt: '中国南方航空',
    image: portalAssets + 'southern-runway.webp',
    lead: 'experience',
    actions: [{ ...modelExperience, description: '试用已授权模型' }, modelDirectory, projectKeys, tools, usage],
  },
  citicgroup: {
    name: '中信集团门户',
    theme: 'portal-citic',
    layout: 'panorama',
    heading: '中信集团模型服务平台',
    description: '查看各项目获授权的模型，管理 API 密钥和调用用量。',
    logo: portalAssets + 'citic-wordmark.png',
    logoAlt: '中信集团',
    image: portalAssets + 'citic-skyline.webp',
    layoutImages: { panorama: portalAssets + 'citic-panorama.webp' },
    lead: 'market',
    actions: [modelDirectory, projectKeys, usage, modelExperience, tools],
  },
  directory: {
    name: portalLayouts.catalog,
    layout: 'catalog',
    heading: '找到适合业务的模型',
    description: '按任务了解模型能力，在目录中查看当前空间可用的模型。',
    lead: 'market',
    actions: [modelDirectory, modelExperience, projectKeys, tools, usage],
  },
  lab: {
    name: portalLayouts.playground,
    layout: 'playground',
    heading: '从一次模型体验开始',
    description: '先用已授权模型验证任务效果，再将模型接入应用。',
    lead: 'experience',
    actions: [modelExperience, projectKeys, tools, modelDirectory, usage],
  },
  applications: {
    name: '应用场景门户',
    layout: 'panorama',
    heading: '从业务场景开始使用模型',
    description: '从知识问答、文档整理和应用开发中找到合适的使用入口。',
    lead: 'experience',
    actions: [modelExperience, modelDirectory, tools, projectKeys],
  },
  subscription: {
    name: 'Token 套餐门户',
    layout: 'catalog',
    heading: '查看可订购的 Token 套餐',
    description: '按使用需求查看套餐和适用模型，在控制台查询订单与账单。',
    lead: 'plans',
    actions: [plans, modelMarket, orders, usage, projectKeys],
  },
};

export const portalExamples = Object.fromEntries([...Object.values(defaultExamples), 'southern', 'citicgroup'].map(id => {
  const example = portalTemplates[id];
  return [id, {
    label: example.name,
    template: id,
    config: {
      title: example.heading,
      description: example.description,
      services: example.actions.map(({ id }) => id),
      ...(example.heroMode && { heroMode: example.heroMode }),
    },
  }];
}));

export function portalExampleId(templateId) {
  if (!isPortalTemplate(templateId)) return '';
  return Object.hasOwn(portalExamples, templateId) ? templateId : defaultExamples[portalTemplates[templateId].layout];
}

function portalText(value, limit) {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  return text.length <= limit ? text : null;
}

function portalImage(value) {
  if (typeof value !== 'string') return null;
  const source = value.trim();
  return source ? siteImage(source) || null : '';
}

function normalizePortalLayout(value) {
  if (typeof value !== 'string') return null;
  if (Object.hasOwn(portalLayouts, value)) return value;
  return Object.hasOwn(retiredPortalLayouts, value) ? retiredPortalLayouts[value] : null;
}

function retiredHeroMode(layout) {
  if (layout === 'banner') return 'overlay';
  if (layout === 'split' || layout === 'scenarios') return 'separate';
  return undefined;
}

const portalConfigFields = {
  layout: normalizePortalLayout,
  heroMode: value => value === 'separate' || value === 'overlay' ? value : null,
  title: value => portalText(value, MAX_SITE_TEXT),
  description: value => portalText(value, MAX_PORTAL_DESCRIPTION),
  logo: portalImage,
  image: portalImage,
  services: value => Array.isArray(value) && value.length <= Object.keys(portalServiceCatalogue).length &&
    value.every(id => typeof id === 'string' && Object.hasOwn(portalServiceCatalogue, id)) &&
    new Set(value).size === value.length ? [...value] : null,
  regions: (value, savedLayout) => normalizePortalRegions(value, normalizePortalLayout, portalServiceCatalogue, savedLayout),
};

export function normalizePortalConfig(config) {
  if (config === undefined) return {};
  if (!config || typeof config !== 'object' || Array.isArray(config)) return null;
  const normalized = {};
  for (const [key, value] of Object.entries(config)) {
    if (!Object.hasOwn(portalConfigFields, key)) return null;
    const result = portalConfigFields[key](value, config.layout);
    if (result === null) return null;
    normalized[key] = result;
  }
  const inheritedHeroMode = retiredHeroMode(config.layout);
  if (inheritedHeroMode && !normalized.heroMode) normalized.heroMode = inheritedHeroMode;
  return normalized;
}

export function resolvePortalTemplate(templateId, config, siteLogo) {
  if (!isPortalTemplate(templateId)) return null;
  const example = portalTemplates[templateId];
  const fields = Object.fromEntries(Object.entries(portalConfigFields).map(([key, validate]) => [
    key, validate(config?.[key], config?.layout),
  ]));
  const services = fields.services ?? example.actions.map(({ id }) => id);
  const layout = fields.layout || example.layout;
  const heroMode = fields.heroMode || retiredHeroMode(config?.layout) ||
    (config?.layout === 'panorama' ? 'separate' : example.heroMode) || 'separate';
  const preferredImage = layout === 'panorama' && heroMode === 'overlay'
    ? example.image
    : example.layoutImages?.[layout] || example.image;
  const defaultImage = layout === 'panorama'
    ? portalAssets + (heroMode === 'overlay' ? 'ribbon-server-hall.webp' : 'cobalt-assembly.webp')
    : '';
  const configuredLogo = fields.logo || siteImage(siteLogo);
  return {
    id: templateId,
    name: example.name,
    layout,
    heroMode,
    theme: example.theme || 'portal-' + layout,
    title: fields.title || example.heading,
    description: fields.description || example.description,
    logo: configuredLogo || example.logo || '',
    logoAlt: configuredLogo ? '' : example.logoAlt || '',
    image: fields.image || preferredImage || defaultImage,
    lead: services.includes(example.lead) ? example.lead : 'console',
    services,
    actions: services.map(id => example.actions.find(action => action.id === id) || portalServiceCatalogue[id]),
    regions: fields.regions?.[layout] ?? {},
  };
}

export function isPortalTemplate(id) {
  return typeof id === 'string' && Object.hasOwn(portalTemplates, id);
}

export function portalTemplateHref(id) {
  return isPortalTemplate(id) ? appBase + '?portal=' + id : '';
}

export function portalTemplateFromLocation({ search, hash }) {
  const id = /^\?portal=([a-z]+)$/.exec(search)?.[1];
  return !hash && isPortalTemplate(id) ? id : '';
}
