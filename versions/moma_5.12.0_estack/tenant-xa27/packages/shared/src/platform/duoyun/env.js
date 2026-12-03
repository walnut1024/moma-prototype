/**
 * 【底座环境地址·duoyun(ECSC) 实现】3 个地址原语（origin / 页面基底 / 接口基底）。
 * 消费方：platform/duoyun/url.js 的 originUrl/pageUrl/apiUrl。
 * API_BASE 与应用 axios 的 VITE_APP_BASE_URL 同前缀（/ecsc/api/ecsc/moma），保持单一前缀事实源。
 */
export default function getPublicConfigs() {
	const origin = window.location.origin;
	if (import.meta.env.VITE_MOMA_XA27) {
		return { ORIGIN: origin, PAGE_BASE: origin + import.meta.env.BASE_URL, API_BASE: origin + '/api/v1/' };
	}
	if (import.meta.env.VITE_MOMA_XA27) {
		return {
			ORIGIN: origin,
			PAGE_BASE: origin + import.meta.env.BASE_URL + '#',
			API_BASE: origin + '/api/v1'
		};
	}
	return {
		ORIGIN: origin,
		PAGE_BASE: `${origin}/ecsc/web/moma/`,
		API_BASE: `${origin}/ecsc/api/ecsc/moma/`
	};
}
