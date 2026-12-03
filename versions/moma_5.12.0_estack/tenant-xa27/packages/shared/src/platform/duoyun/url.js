/**
 * 【底座跳转链接·duoyun(ECSC) 实现】3 个纯拼接函数，调用方按目标类型显式选择：
 * - originUrl(path)  底座源拼接（ORIGIN + path）——跨产品页面/站点绝对路径、接口直链、外链兜底
 * - pageUrl(path)    本产品页面拼接（PAGE_BASE + path）——moma 自身路由（/order /console /login 等）
 * - apiUrl(path)     接口拼接（API_BASE + path）
 * 三者共同约定：http(s) 完整地址与空值原样返回（不拼接）契约与 estack 实现一致。
 */
import getPublicConfigs from './env.js';

const joinUrl = (base, path) => {
	const trimmedBase = String(base).replace(/\/+$/, '');
	return `${trimmedBase}${path.startsWith('/') ? path : '/' + path}`;
};

const resolve = (base, link) => {
	const value = String(link ?? '');
	if (!value) return link;
	if (/^https?:\/\//i.test(value)) return link;
	return joinUrl(base, value);
};

export function originUrl(link) {
	return resolve(getPublicConfigs().ORIGIN, link);
}

export function pageUrl(link) {
  if (import.meta.env.VITE_MOMA_XA27 && /^\/(?:console|order|landing|login)(?:\/|[?#]|$)/.test(link || '')) {
    return getPublicConfigs().PAGE_BASE + '#' + link;
  }
	return resolve(getPublicConfigs().PAGE_BASE, link);
}

export function apiUrl(link) {
	return resolve(getPublicConfigs().API_BASE, link);
}
