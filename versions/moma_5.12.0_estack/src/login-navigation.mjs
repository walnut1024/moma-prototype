import { availableWorkspaces, canAccessPage, WORKSPACE_HOME } from './admin-v2/navigation.mjs';
import { appBase, appProfile, DEMO_BASE, PLANNING_BASE, profileAllowsAdminPage, profileAllowsTenantPage, prototypeProfile } from './prototype-ui.mjs';
import { WORKBENCH_REQUIREMENTS_PATH, canReadWorkbenchRequirements } from './workbench-requirements.mjs';

export const LOGIN_BASE = appBase;

export function loginReturn(value, base = LOGIN_BASE) {
  if (value === WORKBENCH_REQUIREMENTS_PATH) return value;
  if (typeof value !== 'string' || !value.startsWith(base) || /[\\\r\n]/.test(value)) return '';
  const url = new URL(value, 'https://moma.invalid');
  if (url.origin !== 'https://moma.invalid' || url.hash.startsWith('#/auth/')) return '';
  const tenantConsole = url.pathname === base + 'tenant/' && (!url.hash || /^#\/(?:console|order)(?:[/?]|$)/.test(url.hash));
  if (!tenantConsole && ![base, base + 'order/serviceOrder/'].includes(url.pathname)) return '';
  return url.pathname + url.search + url.hash;
}

export function editionSwitchLocation({ search, hash }, sourceBase = LOGIN_BASE) {
  const base = sourceBase === PLANNING_BASE ? DEMO_BASE : PLANNING_BASE;
  const inEdition = ({ pathname, search, hash }) => {
    const page = new URLSearchParams(search).get('page');
    if (!hash && page && pathname === sourceBase && !profileAllowsTenantPage(prototypeProfile(base), page)) {
      return base + '?page=home';
    }
    return base + pathname.slice(sourceBase.length) + search + hash;
  };
  const [route, query] = hash.split('?');
  if (route !== '#/auth/login') return inEdition({ pathname: sourceBase, search, hash });

  const login = base + '#/auth/login';
  const returnTo = loginReturn(new URLSearchParams(query).get('returnTo'), sourceBase);
  if (!returnTo) return login;
  const destination = returnTo === WORKBENCH_REQUIREMENTS_PATH ? returnTo : inEdition(new URL(returnTo, 'https://moma.invalid'));
  return login + '?returnTo=' + encodeURIComponent(destination);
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
    if (target === WORKBENCH_REQUIREMENTS_PATH && canReadWorkbenchRequirements(account.role)) return target;
    const page = hash?.match(/^#\/admin-2\/([^/?]+)/)?.[1];
    const params = new URLSearchParams(hash?.split('?')[1] || '');
    return target && new URL(target, 'https://moma.invalid').pathname === LOGIN_BASE && page
      && profileAllowsAdminPage(appProfile, page, params) && canAccessPage(account.role, page, undefined, params)
      ? target : LOGIN_BASE + '#/admin-2/' + home;
  }
  return target && target !== WORKBENCH_REQUIREMENTS_PATH && !hash.startsWith('#/admin') ? target : LOGIN_BASE + '?page=home';
}

export function openLogin(returnTo = location.pathname + location.search + location.hash) {
  if (location.hash.startsWith('#/auth/login')) return;
  const target = loginLocation(returnTo);
  if (location.pathname === LOGIN_BASE) location.hash = target.slice(target.indexOf('#'));
  else location.assign(target);
}
