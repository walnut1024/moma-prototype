import { API_PREFIX } from '../../api-path.js';
import { domainModelWorkspace } from '../mock/model-fields.js';
import { openLogin } from '../login-navigation.mjs';

export const approvalSubmissionHandled = issue =>
  ['APPROVAL_SUBMITTED', 'APPROVAL_CANCELLED'].includes(issue?.code);

function approvalReason(details, signal) {
  return new Promise((resolve, reject) => {
    const cancelled = () => reject(Object.assign(new Error('已取消提交'), { code: 'APPROVAL_CANCELLED', status: 428 }));
    if (signal?.aborted) { cancelled(); return; }
    const event = new CustomEvent('moma:approval-required', {
      cancelable: true,
      detail: { ...details, resolve, reject: cancelled },
    });
    if (window.dispatchEvent(event)) cancelled();
  });
}

export async function cloudAdminRequest(path, { method = 'GET', body, operationId, signal } = {}) {
  const response = await fetch(API_PREFIX + path, { method, credentials: 'same-origin', signal,
    headers: { ...(method === 'GET' ? {} : { 'content-type': 'application/json', 'x-moma-request': '1' }),
      ...(operationId ? { 'Idempotency-Key': operationId } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  const data = await response.json();
  if (response.status === 428 && data.error?.code === 'APPROVAL_REQUIRED' &&
      method === 'POST' && body && body.approvalReason === undefined && typeof window !== 'undefined') {
    const reason = await approvalReason(data.error.details || data.details || {}, signal);
    return cloudAdminRequest(path, { method, body: { ...body, approvalReason: reason }, operationId: operationId || crypto.randomUUID(), signal });
  }
  if (response.status === 202 && data.approval && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('moma:approval-changed', { detail: { approval: data.approval } }));
    throw Object.assign(new Error('已提交审批 ' + data.approval.number), {
      status: 202, code: 'APPROVAL_SUBMITTED', approval: data.approval,
    });
  }
  if (!response.ok || data.error) {
    if (response.status === 401 && !path.startsWith('/auth/') && typeof location !== 'undefined' && location.hash.startsWith('#/admin')) openLogin();
    throw Object.assign(new Error(data.error?.message || '请求失败'), { code: data.error?.code, status: response.status });
  }
  return path === '/model-operations' ? domainModelWorkspace(data) : data;
}

export const loadPackageFactorHistory = (modelId, signal) =>
  cloudAdminRequest('/package-management/factor-history?' + new URLSearchParams({ model: modelId }), { signal });
