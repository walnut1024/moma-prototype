export const DEMO_BASE = '/ui-modified/';
export const PLANNING_BASE = '/planning/';

const demoAdminPages = new Set([
  'dashboard', 'usage-analysis', 'customer-analysis', 'customer-analysis-detail', 'user-analysis', 'customer-usage-detail',
  'providers-reference', 'providers-health', 'listing-new', 'model-market', 'model-templates', 'provider-materials', 'tariff-dictionary',
  'model-prices', 'package-data', 'traffic-limits', 'tenants', 'organization-members', 'enterprise-model-prices',
  'site-configuration',
  'orders', 'bills', 'metering', 'goods', 'ledger', 'settlement', 'adjustments', 'business-analysis',
  'model-performance', 'logs', 'clusters', 'ops-nodes', 'ops-gpus', 'deployments', 'ops-benchmarks',
  'ops-inference-backends', 'ops-cache-acceleration', 'ops-model-files', 'routes', 'global-routing', 'model-operations-guide',
]);

const demoTenantPages = new Set([
  'home', 'model-ranking', 'tool-connection', 'token-calculator', 'model-market', 'model-detail', 'model-order',
  'api-keys', 'projects', 'my-projects', 'smart-route', 'organization-members', 'account-certification',
  'call-logs', 'usage-statistics', 'call-observation', 'project-models', 'project-logs', 'project-audit',
  'space-overview', 'billing', 'project-overview', 'project-settings', 'experience',
]);

const profiles = {
  [DEMO_BASE]: {
    base: DEMO_BASE,
    storagePrefix: 'moma-5120-workspace-v2:ui-modified:',
    infrastructurePrefix: 'moma-ui-modified:',
    languageKey: 'moma-ui-modified-admin-guide-language',
    features: { graySales: false, enterpriseProjects: false, personalTenantCreation: false, inferenceConnectionSample: false },
    adminPages: demoAdminPages,
    tenantPages: demoTenantPages,
  },
  [PLANNING_BASE]: {
    base: PLANNING_BASE,
    storagePrefix: 'moma-5120-workspace-v2:',
    infrastructurePrefix: 'moma-5.12.0-estack:',
    languageKey: 'moma-5120-admin-guide-language',
    features: { graySales: true, enterpriseProjects: true, personalTenantCreation: true, inferenceConnectionSample: true },
    adminPages: null,
    tenantPages: null,
  },
};

export function prototypeProfile(base) {
  return base === PLANNING_BASE ? profiles[PLANNING_BASE] : profiles[DEMO_BASE];
}

export function profileAllowsAdminPage(profile, id, params) {
  if (profile?.base === PLANNING_BASE && id === 'site-configuration') return false;
  return !profile?.adminPages || profile.adminPages.has(id) || (id === 'projects' && Boolean(params?.get('tenant')));
}

export function profileAllowsTenantPage(profile, id) {
  return !profile?.tenantPages || profile.tenantPages.has(id);
}

export const appProfile = prototypeProfile(import.meta.env?.BASE_URL);
export const appBase = appProfile.base;
export const appVersionId = appBase.slice(1, -1);
