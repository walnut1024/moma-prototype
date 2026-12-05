import { workspaceStoragePrefix } from './workspace-storage.mjs';
import { appBase } from './prototype-ui.mjs';
import { API_PREFIX } from '../api-path.js';
export const PRIVATE_SITE = import.meta.env?.VITE_MOMA_PRIVATE_SITE === '1';
export const SITE_CONFIG_KEY = workspaceStoragePrefix + 'site-config';
export const SITE_BRAND_ENDPOINT = '/site-brand';
export const DEFAULT_SITE_TITLE = '模型市场';
export const DEFAULT_USER_CONSOLE_NAME = '模型服务平台 MoMA 政企版';
export const DEFAULT_WORKBENCH_NAME = 'Token 管理工作台';
export const DEFAULT_SITE_LOGO = appBase + 'assets/jiangSuZhengWu.png';
export const DEFAULT_LOGIN_IMAGE = appBase + 'assets/auth/ai-scenarios-light.webp';
export const MAX_IMAGE_BYTES = 512 * 1024;
export const MAX_SITE_TEXT = 64;
export const MAX_AGREEMENT_TEXT = 20000;
export const MAX_SITE_URL = 2048;

export const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/x-icon', 'image/vnd.microsoft.icon', 'image/svg+xml'];
export const SITE_IMAGES = [
  ['logo', '平台 Logo', DEFAULT_SITE_LOGO],
  ['favicon', 'Favicon', DEFAULT_SITE_LOGO],
  ['loginImage', '登录页插图', DEFAULT_LOGIN_IMAGE],
];
export const AGREEMENTS = [['terms', '用户协议'], ['privacy', '隐私政策']];
const EMPTY_AGREEMENT = { text: '', url: '' };
const BRAND_TEXT_FIELDS = ['userConsoleName', 'workbenchName', 'title'];
const BRAND_IMAGE_FIELDS = SITE_IMAGES.map(([key]) => key);
export const EMPTY_SITE_BRAND = Object.freeze(Object.fromEntries([...BRAND_TEXT_FIELDS, ...BRAND_IMAGE_FIELDS].map(key => [key, ''])));
const DEFAULT_SITE = { ...EMPTY_SITE_BRAND, terms: EMPTY_AGREEMENT, privacy: EMPTY_AGREEMENT };

export function siteUrl(value) {
  const input = typeof value === 'string' ? value.trim() : '';
  if (input.length > MAX_SITE_URL || !/^https?:\/\//i.test(input)) return '';
  try {
    const url = new URL(input);
    return !url.username && !url.password && url.href.length <= MAX_SITE_URL ? url.href : '';
  } catch {
    return '';
  }
}

export function siteImage(value) {
  if (typeof value !== 'string') return '';
  if (!value.startsWith('data:')) return siteUrl(value);
  const [, mime, bytes] = /^data:([^;,]+);base64,([a-z0-9+/]+={0,2})$/i.exec(value) || [];
  if (!IMAGE_TYPES.includes(mime) || bytes.length % 4 !== 0) return '';
  const size = bytes.length / 4 * 3 - (bytes.endsWith('==') ? 2 : Number(bytes.endsWith('=')));
  return size <= MAX_IMAGE_BYTES ? value : '';
}

export function normalizeSiteBrand(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const brand = { ...EMPTY_SITE_BRAND };
  for (const [key, value] of Object.entries(input)) {
    if (!Object.hasOwn(brand, key) || typeof value !== 'string') return null;
    const clean = value.trim();
    brand[key] = BRAND_IMAGE_FIELDS.includes(key) ? siteImage(clean) : clean.slice(0, MAX_SITE_TEXT);
    if (clean && !brand[key] || BRAND_TEXT_FIELDS.includes(key) && clean.length > MAX_SITE_TEXT) return null;
  }
  return brand;
}

export async function readPublicSiteSetting(endpoint, prefetched) {
  try {
    const response = await (prefetched ?? fetch(API_PREFIX + endpoint, {
      credentials: 'omit', signal: AbortSignal.timeout(2500),
    }));
    return response?.ok ? await response.json() : null;
  } catch {
    return null;
  }
}

export function readSiteConfig(raw) {
  if (!raw) return DEFAULT_SITE;
  try {
    const parsed = JSON.parse(raw);
    const text = (value, limit) => typeof value === 'string' ? value.trim().slice(0, limit) : '';
    const config = {
      userConsoleName: text(parsed?.userConsoleName ?? parsed?.name, MAX_SITE_TEXT),
      workbenchName: text(parsed?.workbenchName, MAX_SITE_TEXT),
      title: text(parsed?.title, MAX_SITE_TEXT),
    };
    for (const [key] of SITE_IMAGES) config[key] = siteImage(parsed?.[key]);
    for (const [key] of AGREEMENTS) {
      const url = siteUrl(parsed?.[key]?.url);
      config[key] = { url, text: url ? '' : text(parsed?.[key]?.text, MAX_AGREEMENT_TEXT) };
    }
    return config;
  } catch {
    return DEFAULT_SITE;
  }
}
