import '@douyinfe/semi-ui/react19-adapter';
import React, { lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.jsx";
import { PRIVATE_SITE, readPublicSiteSetting, SITE_BRAND_ENDPOINT } from "./site-config.mjs";
import { isPortalHomeEntry, PORTAL_HOME_ENDPOINT, portalHomeUrl } from "./portal-home.mjs";
import { isPortalTemplate, portalTemplateFromLocation } from "./portal-templates.mjs";
import { applyPublishedBrand, useSiteChrome, useSiteConfig } from './useSiteConfig';
import "./styles.css";

const CustomerPortal = lazy(() => import('./components/CustomerPortal.jsx'));

function PortalPage({ templateId, config }) {
  const brand = useSiteConfig();
  useSiteChrome(brand);
  return <Suspense fallback={<p role="status">正在打开门户…</p>}>
    <CustomerPortal templateId={templateId} config={config} siteLogo={brand.logo} siteTitle={brand.title} siteName={brand.userConsoleName} />
  </Suspense>;
}

async function start() {
  const entry = location.href;
  const home = PRIVATE_SITE && isPortalHomeEntry(location);
  const prefetched = window.momaPortalStartup;
  const [brand, portal] = await Promise.all([
    PRIVATE_SITE ? readPublicSiteSetting(SITE_BRAND_ENDPOINT) : null,
    home ? readPublicSiteSetting(PORTAL_HOME_ENDPOINT, prefetched?.entry === entry ? prefetched.response : undefined) : null,
  ]);
  if (brand) applyPublishedBrand(brand);
  const active = location.href === entry && isPortalTemplate(portal?.template);
  const address = portalHomeUrl(portal?.url, location.origin);
  if (!active && address && location.href === entry) {
    location.replace(address);
    return;
  }
  const templateId = active ? portal.template : PRIVATE_SITE ? portalTemplateFromLocation(location) : '';
  const view = templateId ? <PortalPage templateId={templateId} config={active ? portal.config : undefined} /> : <App />;
  createRoot(document.getElementById('root')).render(<React.StrictMode>{view}</React.StrictMode>);
}

start();
