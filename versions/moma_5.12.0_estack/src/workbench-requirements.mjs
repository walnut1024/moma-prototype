import { API_PREFIX } from '../api-path.js';

export const WORKBENCH_REQUIREMENTS_ROUTE = '/docs/workbench-requirements';
export const WORKBENCH_REQUIREMENTS_PATH = API_PREFIX + WORKBENCH_REQUIREMENTS_ROUTE;
export const WORKBENCH_REQUIREMENTS_DOCUMENTS = [
  { label: 'V5.11.2', title: 'MoMA V5.11.2 版本需求文档', route: WORKBENCH_REQUIREMENTS_ROUTE + '/v5.11.2' },
  { label: 'V5.11.1', title: 'MoMA V5.11.1 版本需求文档', route: WORKBENCH_REQUIREMENTS_ROUTE + '/v5.11.1' },
  { label: '2026-12-06', title: 'MoMA 管理工作台需求文档（2026-12-06）', route: WORKBENCH_REQUIREMENTS_ROUTE + '/2026-12-06' },
  { label: '2026-12-04', title: 'MoMA 管理工作台需求文档（2026-12-04）', route: WORKBENCH_REQUIREMENTS_ROUTE },
].map(document => ({ ...document, path: API_PREFIX + document.route }));

export function isWorkbenchRequirementsPath(path) {
  return WORKBENCH_REQUIREMENTS_DOCUMENTS.some(document => document.path === path);
}

export function canReadWorkbenchRequirements(role) {
  return role === '平台管理员' || role === '运营人员';
}
