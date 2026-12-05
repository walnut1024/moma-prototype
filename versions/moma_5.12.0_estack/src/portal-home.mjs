import { LOGIN_BASE } from './login-navigation.mjs';
import { portalTemplateHref } from './portal-templates.mjs';
import { DEMO_BASE, PLANNING_BASE } from './prototype-ui.mjs';
import { siteUrl } from './site-config.mjs';

export const PORTAL_HOME_ENDPOINT = '/site-portal';

export function isPortalHomeEntry({ pathname, search, hash }) {
  return !search && !hash && [LOGIN_BASE, LOGIN_BASE.slice(0, -1), LOGIN_BASE + 'index.html'].includes(pathname);
}

export function portalHomeUrl(value, origin) {
  const address = siteUrl(value);
  if (!address) return '';
  const target = new URL(address);
  if (target.origin !== origin || target.search || target.hash) return address;
  // These entry aliases redirect back to the same home through the Pages rules.
  const path = target.pathname.replace(/\/index(?:\.html|\/)?$/, '/').replace(/\/$/, '');
  const retired = /^\/moma_5\.(?:10\.2|11\.0|13\.0)_estack(?:\/|$)/.test(path);
  return retired || ['', DEMO_BASE.slice(0, -1), PLANNING_BASE.slice(0, -1), '/moma_5.12.0_estack'].includes(path) ? '' : address;
}

export function portalHomeTarget(settings, origin) {
  const template = portalTemplateHref(settings?.template);
  return template ? new URL(template, origin).href : portalHomeUrl(settings?.url, origin);
}
