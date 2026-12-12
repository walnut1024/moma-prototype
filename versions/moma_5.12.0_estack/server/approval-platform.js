import { EMPTY_SITE_BRAND, normalizeSiteBrand, SITE_IMAGES } from '../src/site-config.mjs';
import { normalizePortalConfig, portalLayouts, portalServiceCatalogue, portalTemplates } from '../src/portal-templates.mjs';
import { ADMIN_ROLE_LABELS } from '../src/admin-v2/admin-accounts.js';

const find = (rows, id) => rows?.find(row => row.id === id);
const changed = (a, b) => JSON.stringify(a) !== JSON.stringify(b);
const pair = (before, after) => ({ before, after });
const brandFields = {
  userConsoleName: '用户控制台展示名称', workbenchName: '管理工作台展示名称', title: '浏览器标题',
  ...Object.fromEntries(SITE_IMAGES.map(([key, label]) => [key, label])),
};
const portalFields = {
  mode: '门户首页', url: '门户首页地址', template: '内容样例', layout: '门户布局',
  heroMode: '主图排版', title: '门户标题', description: '引导语', services: '服务入口',
  logo: '门户 Logo', image: '门户图片', regions: '区域配置',
};
const spacePolicyFields = { personalEnabled: '个人空间', operatingMode: '运营模式', internalTenantId: '本企业空间' };
const settingValues = {
  template: value => portalTemplates[value]?.name || value,
  layout: value => portalLayouts[value] || value,
  heroMode: value => ({ separate:'标题在图上方', overlay:'标题叠在图上' })[value],
  services: value => value?.map(id => portalServiceCatalogue[id]?.label || id),
  operatingMode: value => ({ internal:'企业标准模式', factory:'商业运营模式' })[value],
};
const announcementStatuses = { draft:'草稿', scheduled:'待生效', active:'生效中', inactive:'已停发', expired:'已到期', withdrawn:'已撤回' };
const announcementScopes = { all:'全部用户', selected:'历史定向' };
const announcementTime = new Intl.DateTimeFormat('sv-SE', { dateStyle:'short', timeStyle:'short', timeZone:'Asia/Shanghai' });
const formatAnnouncementTime = value => Number.isFinite(Date.parse(value)) ? announcementTime.format(new Date(value)) : '—';
const storagePaths = new Set(['/site-portal', '/site-brand', '/project-space-policy']);

async function displaySetting(value) {
  if (Array.isArray(value)) return Promise.all(value.map(displaySetting));
  if (value && typeof value === 'object') {
    return Object.fromEntries(await Promise.all(Object.entries(value).map(async ([key, item]) => [key, await displaySetting(item)])));
  }
  if (typeof value !== 'string' || !value.startsWith('data:image/')) return value;
  const bytes = new TextEncoder().encode(value);
  const fingerprint = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))]
    .slice(0, 6).map(byte => byte.toString(16).padStart(2, '0')).join('');
  return '内嵌图片 · ' + Math.ceil(bytes.length / 1024) + ' KB · ' + fingerprint;
}

async function settingDiff(a, b, labels) {
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])]
    .filter(key => key !== 'revision' && changed(a[key], b[key]));
  const describe = async value => Object.fromEntries(await Promise.all(keys.map(async key => {
    const content = value[key];
    const display = Object.hasOwn(settingValues, key) ? settingValues[key](content) : await displaySetting(content);
    return [labels[key] || key, display ?? '—'];
  })));
  return keys.length ? pair(await describe(a), await describe(b)) : null;
}

async function siteSetting(path, validation) {
  const { before, next, label } = validation;
  if (path === '/site-brand') {
    const a = normalizeSiteBrand(before?.brand) || EMPTY_SITE_BRAND;
    const b = next.brand;
    return { target: '基础配置', body: { expectedRevision: next.revision - 1, brand: b }, diff: await settingDiff(a, b, brandFields) };
  }
  if (path === '/site-portal') {
    const snapshot = ({ url = '', template = '', config } = {}) => ({
      mode: url ? '外链门户' : template ? '模板门户' : '默认首页',
      url, template, ...normalizePortalConfig(config),
    });
    return { target: '门户配置', body: { expectedRevision: next.revision - 1, url: next.url, template: next.template, config: next.config },
      diff: await settingDiff(snapshot(before ?? undefined), snapshot(next), portalFields) };
  }
  return { target: label, diff: await settingDiff(before, next, spacePolicyFields) };
}

function announcementValues(record, status, publishImmediately = false) {
  if (!record) return null;
  return {
    公告标题: record.title, 公告正文: record.body, 发布范围: announcementScopes[record.scope] ?? '—',
    状态: announcementStatuses[status] ?? '—',
    生效时间: publishImmediately ? '立即生效' : formatAnnouncementTime(record.startsAt),
    到期时间: formatAnnouncementTime(record.endsAt),
  };
}

export async function describePlatformApproval({ path, body, validation }) {
  const { before, next, label } = validation;
  const common = { title: label, payload: body };
  if (storagePaths.has(path)) {
    const { target, diff, body: normalized } = await siteSetting(path, validation);
    return diff && { ...common, ruleId: 'site-settings', target, ...diff, payload: normalized || body };
  }
  if (path === '/announcements' && body.action !== 'draft') {
    return { ...common, ruleId: 'announcements', target: next.title,
      ...pair(announcementValues(before, validation.beforeStatus),
        announcementValues(next, validation.afterStatus, body.action === 'publish' && !body.startsAt)) };
  }
  if (path !== '/application/commands') return null;
  const { action } = body;
  if (action.type === 'adminAccount' && ['edit', 'toggle'].includes(action.operation)) {
    const a = find(before.admins, action.id), b = find(next.admins, action.id);
    if (!a || !b || (a.role === b.role && a.status === b.status)) return null;
    const snapshot = account => ({ 姓名: account.name, 角色: ADMIN_ROLE_LABELS[account.role] ?? '未配置角色',
      账号状态: account.status === '已启用' ? '已启用' : '已停用' });
    return { ...common, ruleId: 'admin-accounts', target: a.name, ...pair(snapshot(a), snapshot(b)) };
  }
  if (action.type === 'adjustment' && action.approved === true) {
    const a = find(before.adjustments, action.id), b = find(next.adjustments, action.id);
    if (!a || !b || a.status === b.status) return null;
    const bill = find(before.bills, a.billId);
    const snapshot = row => ({ 账单: bill?.billNo, 调账金额: row.amount, 状态: row.status, 原因: row.reason, 审批意见: row.approvalReason });
    return { ...common, title: '执行账单调账', ruleId: 'finance-adjustment', target: a.adjustmentNo, ...pair(snapshot(a), snapshot(b)) };
  }
  const effects = action.type === 'batch' ? action.changes : [action];
  const financeCollections = {
    bills: ['账单', 'billNo', ({ amount, status, period }) => ({ 应收金额:amount, 状态:status, 账期:period })],
    settlements: ['结算单', 'settlementNo', ({ period, platformAmount, providerAmount, difference, status }) => ({
      账期:period, 平台金额:platformAmount, 服务商金额:providerAmount, 差异:difference, 状态:status,
    })],
    adjustments: ['调账单', 'adjustmentNo', ({ amount, reason, status }) => ({ 调账金额:amount, 原因:reason, 状态:status })],
  };
  const finance = effects?.filter(effect => Object.hasOwn(financeCollections, effect.collection));
  if (!finance?.length) return null;
  const snapshot = state => Object.fromEntries(Object.entries(financeCollections).flatMap(([collection, [title, idKey, values]]) => {
    const matches = finance.filter(effect => effect.collection === collection);
    if (!matches.length) return [];
    return [[title, matches.map(effect => {
      const row = find(state[collection], effect.id || effect.record?.id);
      return row && { 编号:row[idKey], ...values(row) };
    })]];
  }));
  const a = snapshot(before), b = snapshot(next);
  if (!changed(a, b)) return null;
  const [group, beforeRows] = Object.entries(a)[0];
  const actionTitles = new Map([['已出账','确认出账'], ['已确认','确认结算'], ['差异已处理','处理结算差异']]);
  const title = (finance.length === 1 && actionTitles.get(finance[0].changes?.status)) || '更新' + group;
  return { ...common, ruleId:'finance-adjustment', title, target:b[group][0]?.编号 || beforeRows[0]?.编号 || label,
    ...pair(a, b), unsafe:finance.length !== effects.length };
}
