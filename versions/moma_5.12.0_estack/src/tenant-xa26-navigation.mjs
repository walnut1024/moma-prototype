import { consoleActiveItem } from './console-navigation.mjs';

export function tenantXa26Navigation({ personal, internal, canManage, canManageOrganization, approvalSettings, projectMode }) {
  const canOrder = !internal && canManage;
  const extra = [
    ...(canOrder ? ['订购与账单'] : []),
    ...(personal ? ['使用设置'] : []),
    ...(!personal && canManageOrganization ? ['组织及成员'] : []),
  ];
  return [
    { id: 'public', label: '', items: projectMode ? ['首页', '模型广场'] : ['首页', '项目管理', '模型广场'] },
    ...(projectMode ? [{ id: 'experience', label: '模型体验', items: canOrder ? ['模型体验'] : ['模型体验', 'API 密钥'] }] : []),
    ...(!projectMode || canOrder ? [{ id: 'management', label: projectMode ? '订购服务' : '系统管理',
      items: [...(canOrder ? ['模型订购'] : []), 'API 密钥', ...(!projectMode && approvalSettings ? ['审批设置'] : [])] }] : []),
    { id: 'observation', label: '用量计费', items: ['用量统计', '调用日志'] },
    { id: 'tools', label: '辅助工具', items: ['智能路由', '模型排行', ...(projectMode ? ['Token 计算器', '工具接入'] : [])] },
    ...(extra.length ? [{ id: 'workspace', label: '空间管理', items: extra }] : []),
  ];
}

export function tenantXa26ActiveItem(page, personal, projectMode) {
  if (['文本生成', '图片生成', '视频生成', '语音识别'].includes(page)) return '模型体验';
  if (page === '模型排行' || page === '订购与账单') return page;
  if (projectMode && page === '项目概览') return '首页';
  return consoleActiveItem(page, personal);
}

export function tenantXa26ProjectFilter(values, projects) {
  const allowed = new Set(projects.map(project => project.id));
  const selected = Array.isArray(values) ? [...new Set(values.filter(id => allowed.has(id)))] : [];
  return selected.length === allowed.size ? [] : selected;
}
