import { API_PREFIX } from '../api-path.js';

export const WORKBENCH_REQUIREMENTS_ROUTE = '/docs/workbench-requirements';
export const WORKBENCH_REQUIREMENTS_PATH = API_PREFIX + WORKBENCH_REQUIREMENTS_ROUTE;
export const WORKBENCH_REQUIREMENTS_2026_12_06 = {
  date: '2026-12-06',
  title: 'MoMA 管理工作台需求文档（2026-12-06）',
  route: WORKBENCH_REQUIREMENTS_ROUTE + '/2026-12-06',
};
export const WORKBENCH_REQUIREMENTS_DOCUMENTS = [
  WORKBENCH_REQUIREMENTS_2026_12_06,
  { date: '2026-12-04', title: 'MoMA 管理工作台需求文档（2026-12-04）', route: WORKBENCH_REQUIREMENTS_ROUTE },
].map(document => ({ ...document, path: API_PREFIX + document.route }));

export function isWorkbenchRequirementsPath(path) {
  return WORKBENCH_REQUIREMENTS_DOCUMENTS.some(document => document.path === path);
}

export function canReadWorkbenchRequirements(role) {
  return role === '平台管理员' || role === '运营人员';
}
