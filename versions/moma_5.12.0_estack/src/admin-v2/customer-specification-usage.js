import { dayOf, filterAnalytics } from './analytics.js';
import { usageMeter, usageValue } from './usage-analysis.js';

const day = 86400000;
const billingTypes = { plan:'plan', coding:'plan', payg:'metered', package:'pack' };
const active = ['已开通', '生效中'];
const time = new Intl.DateTimeFormat('zh-CN', {
  timeZone:'Asia/Shanghai', dateStyle:'short', timeStyle:'short',
});
const valueOrNull = value => Number.isFinite(value) && value >= 0 ? value : null;
const formatTime = value => Number.isFinite(Date.parse(value)) ? time.format(Date.parse(value)) : '—';

export function customerSpecificationUsage(workspace, customerId, end, now = Date.now()) {
  if (!workspace?.tenants.some(tenant => tenant.id === customerId)) return { rows:[], labels:[] };

  const endDay = Date.parse(end);
  const dates = Array.from({ length:30 }, (_, index) => new Date(endDay - (29 - index) * day).toISOString().slice(0, 10));
  const orders = workspace.orders.filter(order => order.tenantId === customerId
    && (!Number.isFinite(Date.parse(order.createdAt)) || dayOf(order.createdAt) <= end));
  const orderIds = new Set(orders.map(order => order.id));
  const models = new Map(workspace.models.map(model => [model.id, model]));
  const byOrder = new Map();
  for (const request of filterAnalytics(workspace, { tenant:[customerId], start:dates[0], end })) {
    if (!orderIds.has(request.subscriptionId)) continue;
    const meter = usageMeter(models.get(request.modelId), request);
    if (meter.unit !== 'Token') continue;
    const value = usageValue(request, meter.fields);
    if (!value.complete) continue;
    const date = dayOf(request.createdAt);
    const daily = byOrder.get(request.subscriptionId) || new Map();
    daily.set(date, (daily.get(date) ?? 0) + value.total);
    byOrder.set(request.subscriptionId, daily);
  }
  const products = new Map(workspace.products.map(product => [product.id, product]));
  const current = end === dayOf(now);
  const asOf = Math.min(now, Date.parse(end + 'T23:59:59+08:00'));
  const rows = orders.flatMap(order => {
    const product = order.product || products.get(order.productId);
    const billing = billingTypes[order.billingType || product?.billingType] || (product?.billingMode === '按量付费' ? 'metered' : null);
    if (!billing) return [];

    const unit = order.quotaUnit || product?.quotaUnit;
    const quota = billing === 'metered' ? null : valueOrNull(order.entitlement);
    const used = current ? valueOrNull(order.used) : null;
    const usage = byOrder.get(order.id);
    const available = active.includes(order.status);
    const expired = Date.parse(order.expiresAt) <= asOf;
    const exhausted = quota > 0 && used !== null && used >= quota;
    const status = available ? (expired ? '已失效' : exhausted ? '已用完' : '使用中')
      : order.status === '已过期' ? '已失效' : order.status;
    const validFrom = formatTime(order.activatedAt || order.effectiveAt);
    const validUntil = formatTime(order.expiresAt);
    return [{
      id:order.id, billing, status:status || '—', order:order.orderNo || '—',
      resource:order.resourceId || '—', specification:order.product?.name || order.serviceName || product?.name || '—',
      modelNames:(order.modelIds ?? []).flatMap(id => [id, models.get(id)?.name].filter(Boolean)),
      validity:validFrom === '—' && validUntil === '—' ? '—' : validFrom + ' ~ ' + validUntil,
      monthly:usage?.size ? [...usage.values()].reduce((sum, value) => sum + value, 0) : null,
      quota, used, unit, utilization:used !== null && quota > 0 ? used / quota : null,
      daily:dates.map(date => usage?.get(date) ?? null),
    }];
  });
  return { rows, labels:dates.map(date => date.slice(5)) };
}
