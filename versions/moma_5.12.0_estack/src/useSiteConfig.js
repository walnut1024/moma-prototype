import { useEffect, useLayoutEffect, useSyncExternalStore } from 'react';
import { DEFAULT_SITE_LOGO, DEFAULT_SITE_TITLE, PRIVATE_SITE, readSiteConfig, SITE_CONFIG_KEY } from './site-config.mjs';

function subscribeToLegacyConfig(onChange) {
  if (!PRIVATE_SITE) return () => {};
  const storageChanged = event => {
    if (event.key === SITE_CONFIG_KEY || event.key === null) onChange();
  };
  window.addEventListener('storage', storageChanged);
  return () => window.removeEventListener('storage', storageChanged);
}

function snapshot() {
  if (!PRIVATE_SITE) return null;
  try { return localStorage.getItem(SITE_CONFIG_KEY); }
  catch { return null; }
}

export function useSiteConfigSnapshot() {
  return useSyncExternalStore(subscribeToLegacyConfig, snapshot);
}

const defaultConfig = readSiteConfig(null);
let publishedConfig = defaultConfig;
const listeners = new Set();

function subscribeToPublishedBrand(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function applyPublishedBrand(record) {
  publishedConfig = { ...defaultConfig, ...record?.brand };
  for (const listener of listeners) listener();
}

export function useSiteConfig() {
  return useSyncExternalStore(subscribeToPublishedBrand, () => publishedConfig);
}

export function restoreSiteImage(event, fallback) {
  const image = event.currentTarget;
  if (image.getAttribute('src') !== fallback) image.src = fallback;
}

export function useSiteChrome({ title, favicon }) {
  useLayoutEffect(() => {
    if (PRIVATE_SITE) document.title = title || DEFAULT_SITE_TITLE;
  }, [title]);
  useLayoutEffect(() => {
    const icon = document.querySelector('link[rel="icon"]');
    if (PRIVATE_SITE && icon) icon.href = favicon || DEFAULT_SITE_LOGO;
  }, [favicon]);
}

export function usePageTitle(title) {
  const { title: customTitle } = useSiteConfig();
  useEffect(() => {
    if (customTitle) return;
    const previous = document.title;
    document.title = title;
    return () => { if (document.title === title) document.title = previous; };
  }, [customTitle, title]);
}
