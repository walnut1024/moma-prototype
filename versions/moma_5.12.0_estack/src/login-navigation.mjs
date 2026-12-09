import { availableWorkspaces, canAccessPage, WORKSPACE_HOME } from './admin-v2/navigation.mjs';
import { appBase } from './prototype-ui.mjs';
import { canReadWorkbenchRequirements, isWorkbenchRequirementsPath } from './workbench-requirements.mjs';

export const LOGIN_BASE = appBase;

export function loginReturn(value) {
  if (isWorkbenchRequirementsPath(value)) return value;
  if (typeof value !== 'string' || !value.startsWith(LOGIN_BASE) || /[\\\r\n]/.test(value)) return '';
  const url = new URL(value, 'https://moma.invalid');
  if (url.origin !== 'https://moma.invalid' || url.hash.startsWith('#/auth/')) return '';
  const tenantConsole = url.pathname === LOGIN_BASE + 'tenant/' && (!url.hash || /^#\/(?:console|order)(?:[/?]|$)/.test(url.hash));
  if (!tenantConsole && ![LOGIN_BASE, LOGIN_BASE + 'order/serviceOrder/'].includes(url.pathname)) return '';
  return url.pathname + url.search + url.hash;
}

export function loginLocation(returnTo) {
  const target = loginReturn(returnTo);
  return LOGIN_BASE + '#/auth/login' + (target ? '?returnTo=' + encodeURIComponent(target) : '');
}

export function loginDestination(returnTo, account) {
  const target = loginReturn(returnTo);
  const hash = target && new URL(target, 'https://moma.invalid').hash;
  if (account) {
    const home = WORKSPACE_HOME[availableWorkspaces(account.role)[0]];
    if (!home) throw Error('当前账号没有可访问的后台工作区');
    if (isWorkbenchRequirementsPath(target) && canReadWorkbenchRequirements(account.role)) return target;
    const page = hash?.match(/^#\/admin-2\/([^/?]+)/)?.[1];
    const params = new URLSearchParams(hash?.split('?')[1] || '');
    return target && new URL(target, 'https://moma.invalid').pathname === LOGIN_BASE && page
      && canAccessPage(account.role, page, undefined, params)
      ? target : LOGIN_BASE + '#/admin-2/' + home;
  }
  return target && !isWorkbenchRequirementsPath(target) && !hash.startsWith('#/admin') ? target : LOGIN_BASE + '?page=home';
}

export function openLogin(returnTo = location.pathname + location.search + location.hash) {
  if (location.hash.startsWith('#/auth/login')) return;
  const target = loginLocation(returnTo);
  if (location.pathname === LOGIN_BASE) location.hash = target.slice(target.indexOf('#'));
  else location.assign(target);
}
