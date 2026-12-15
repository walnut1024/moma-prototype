import { allowsSpace, internalSpace } from '../operating-space.mjs';
import { activeCustomer } from '../service-access.mjs';
import { customerProject } from '../personal-project.mjs';
import { projectAccessError, projectBudgetUsage, projectSpend } from '../project-call.mjs';
import { activeProjectSpendBudget } from '../project-token-budget.mjs';
import { tenantQuotaError, tenantModelAllowed } from '../tenant-service-policy.mjs';
import { customerKeys } from './customer-projects.mjs';

export function trialProjects(state) {
  if (!state) return [];
  const tenants = new Map(state.tenants.filter(tenant => allowsSpace(state.spacePolicy, tenant)).map(row => [row.id, row]));
  return state.projects.filter(project => tenants.has(project.tenantId)).map(project => ({
    value: project.id, label: tenants.get(project.tenantId).name + ' / ' + project.name,
  }));
}

export function trialKeys(state, projectId) {
  const project = state?.projects.find(item => item.id === projectId);
  return project ? customerKeys(state, project.tenantId).filter(key => key.projectId === projectId) : [];
}

// This snapshot can rule out an exhausted quota, but cannot reserve or price a future response.
function exhausted(state, project, key, internal, grant, now) {
  const budget = project.tokenBudget;
  if (budget?.limit && projectBudgetUsage(state.requests, project, now).tokens >= budget.limit) return true;
  if (tenantQuotaError(grant, 1, now, internal)) return true;
  const spending = activeProjectSpendBudget(project);
  if (spending?.stop && spending.amountMicros && projectSpend(state, project, null, now, internal).spent >= spending.amountMicros) return true;
  return key?.budgetMicros && projectSpend(state, project, key.id, now, internal).spent >= key.budgetMicros;
}

export function projectTrialAccess(state, projectId, keyId, now = Date.now()) {
  if (!projectId && !keyId) return undefined;
  const deny = () => 'denied';
  const project = state?.projects.find(item => item.id === projectId);
  const tenant = project && state.tenants.find(item => item.id === project.tenantId);
  if (!tenant || !allowsSpace(state.spacePolicy, tenant) || !activeCustomer(tenant) || project.status !== '正常') return deny;
  const key = keyId && trialKeys(state, projectId).find(item => item.id === keyId);
  if (keyId && (!key || key.status !== '有效' || (key.expiresAt && !(Date.parse(key.expiresAt) > now)))) return deny;
  if (key?.billingType === 'Token Plan') return deny;
  let current;
  try { current = customerProject(state, project); } catch { return deny; }
  if (!current) return deny;
  const internal = internalSpace(state.spacePolicy, tenant);
  const grant = state.grants.find(row => row.subjectType === 'tenant' && row.subjectId === tenant.id);
  if (exhausted(state, project, key, internal, grant, now)) return () => 'budget';
  const services = new Map(state.marketModelServices?.map(row => [row.id, row]));
  const ordered = new Set(state.orders.filter(order => order.marketOrder && order.tenantId === tenant.id &&
    order.status === '生效中' && order.modelIds?.includes(order.serviceId)).map(order => order.serviceId));
  return ({ id }) => {
    const entry = services.get(id);
    if (!entry?.independentService || !tenantModelAllowed(tenant, grant, id) ||
        projectAccessError(current, id, key, now) || (key && !key.modelIds?.includes(id))) return 'denied';
    if (internal) {
      if (!(Array.isArray(tenant.modelRules) || Array.isArray(grant?.modelIds)) ||
          !current.modelPermissions?.some(row => row.modelId === id)) return 'denied';
    } else if (!ordered.has(id) || !['formal', 'gray', 'paused'].includes(entry.saleStage)) return 'denied';
    return entry.listed ? '' : 'offline';
  };
}
