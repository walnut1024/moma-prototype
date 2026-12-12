import { ADMIN_DATA_KEY } from '../workspace-storage.mjs';
import { referenceWorkspace } from '../mock/reference-workspace.js';
import {commitAdminState,canMutate} from './state-transaction.js';
export {commitAdminState,canMutate} from './state-transaction.js';
import {initialApplicationData} from "../mock/application-data.js";
import {initialWorkspace,MODEL_DATA_COLLECTIONS,systemModelData,systemModelOrigin} from "../mock/model-data.js";

import { activeAdmin } from '../linked-accounts.mjs';
import { readLinkedState, notifyLinkedState } from "../service-access.mjs";
import { MODEL_OPERATIONS_EXAMPLE_ID } from './model-operations-examples.js';
import { usageDemoRequests } from './usage-demo.js';

import { prepareMockOnboardingSync, commitMockOnboardingSync } from './mock-onboarding-sync.js';
import { assertNewMockPublications } from './mock-publication-gate.js';

export const STORAGE_KEY = ADMIN_DATA_KEY;
const isDerivedUsageRequest = request => request.id?.startsWith('usage-demo-');

export function serializeAdminState(state) {
  // parseAdminState rebuilds these derived examples on every load.
  return JSON.stringify({ ...state, requests: state.requests.filter(request => !isDerivedUsageRequest(request)) });
}

export function createAdminSeed() {
  const builtin = systemModelData(), initial = initialApplicationData();
  const state = { ...initial, ...builtin, modelData: systemModelOrigin() };
  state.requests.push(...usageDemoRequests(state, Date.now()));
  return state;
}

export function parseAdminState(raw) {
  if (!raw) return initialWorkspace(createAdminSeed());
  const value = JSON.parse(raw);
  if (value?.version !== 1 || !Array.isArray(value.models) || !Array.isArray(value.apiKeys)) throw new Error("数据格式不兼容");
  const seed = value.modelData?.sourceScope === 'reference-only-v2' ? value : createAdminSeed();
  const restored = { ...seed, ...value, ...Object.fromEntries(["serviceRoutes", "modelOnboardings", "tariffDictionary", "modelTemplates", "modelSupplies", "modelSalePrices", "users", "organizations", "modelVersions", "validations", "clusters", "artifacts", "deployments", "supplyPrices", "memberships", "grants", "ledger", "routes", "limits", "fallbacks", "releases", "caches", "requests", "alerts", "incidents", "products", "prices", "orders", "bills", "settlements", "adjustments", "announcements", "admins", "approvals", "integrations"].map(key => [key, Array.isArray(value[key]) ? value[key] : seed[key]])) };
  // Stored business records are authoritative; never refill deleted models or channels.
  restored.modelData = value.modelData;
  restored.initialData = value.initialData;
  for (const key of Object.keys(seed.initialData?.builtinIds || {})) restored[key] = Array.isArray(value[key]) ? value[key] : [];
  for (const key of MODEL_DATA_COLLECTIONS) restored[key] = Array.isArray(value[key]) ? value[key] : [];
  restored.requests = [...restored.requests.filter(item => !isDerivedUsageRequest(item)), ...usageDemoRequests(restored,Date.now())];
  return restored;
}

export function persistAdminAction(state, action, storage) {
  if (state.storageError) throw new Error('本地数据尚未就绪，请先重新加载');
  const raw = storage.getItem(STORAGE_KEY);
  if (raw && JSON.parse(raw).revision !== state.revision) throw new Error('数据已变化，请载入新版本后重试');
  const account = action.type === 'enterAdmin' ? null : activeAdmin(state);
  const next = commitAdminState(state, action, account?.role);
  if (account && next.audits[0]) next.audits[0].actorId = account.id;
  assertNewMockPublications(state,next,action);
  storage.setItem(STORAGE_KEY, serializeAdminState(next));
  notifyLinkedState();
  return next;
}

export function persistModelAction(state, action, storage) {
  if (!['modelOperation', 'modelOperations'].includes(action.type)) throw new Error('此入口仅支持模型操作');
  if (state.storageError) throw new Error('本地数据尚未就绪，请先重新加载');
  const raw = storage.getItem(STORAGE_KEY);
  if (raw && JSON.parse(raw).revision !== state.revision) throw new Error('数据已变化，请载入新版本后重试；当前输入保留');
  const account = action.type === 'enterAdmin' ? null : activeAdmin(state);
  const next = commitAdminState(state, action, account?.role);
  if (account && next.audits[0]) next.audits[0].actorId = account.id;
  const prepared = prepareMockOnboardingSync(state, next, action), serialized = serializeAdminState(next);
  assertNewMockPublications(state,next,action,prepared?.after);
  storage.setItem(STORAGE_KEY, serialized);
  try { commitMockOnboardingSync(prepared, next); }
  catch (error) {
    if (storage.getItem(STORAGE_KEY) !== serialized) throw new Error('保存期间数据已变化，请重新载入核对，未覆盖其他修改');
    try { if (raw === null) storage.removeItem(STORAGE_KEY); else storage.setItem(STORAGE_KEY, raw); }
    catch { throw new Error('接入状态同步失败且本地恢复未完成，请重新载入核对'); }
    throw error;
  }
  notifyLinkedState();
  return next;
}

export function loadAdminState(storage) {
  const raw = storage.getItem(STORAGE_KEY);
  const state = raw ? parseAdminState(raw) : referenceWorkspace();
  let completed = state;
  if (!completed.adminSession?.accountId) {
    const account = completed.admins.find(row => row.role === '平台管理员' && row.status === '已启用');
    if (account) completed = { ...completed, adminSession: { accountId: account.id }, currentRole: account.role };
  }
  const storedRequests = raw ? JSON.parse(raw).requests : [];
  if (completed === state && raw && (!Array.isArray(storedRequests) || !storedRequests.some(isDerivedUsageRequest))) return state;
  const next = raw ? { ...completed, revision: state.revision + 1 } : completed;
  try {
    if (storage.getItem(STORAGE_KEY) !== raw) throw new Error('数据已变化，请载入最新数据后重试');
    storage.setItem(STORAGE_KEY, serializeAdminState(next));
    return next;
  } catch (error) {
    return { ...state, storageError: error.message };
  }
}

export function prepareModelOperationsExamples(storage = globalThis.localStorage) {
  const state = readLinkedState(storage), account = activeAdmin(state);
  const action = { type: 'modelOperations', operation: 'prepareModelOperationsExamples', data: { confirmed: true } };
  if (!canMutate(account.role, action)) throw new Error('当前后台账号无权准备模型运营样例数据');
  if (state.audits.some(row => row.objectId === MODEL_OPERATIONS_EXAMPLE_ID)) return false;
  persistModelAction(state, action, storage);
  return true;
}
