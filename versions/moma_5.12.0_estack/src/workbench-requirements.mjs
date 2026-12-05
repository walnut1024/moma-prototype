import { API_PREFIX } from '../api-path.js';

export const WORKBENCH_REQUIREMENTS_ROUTE = '/docs/workbench-requirements';
export const WORKBENCH_REQUIREMENTS_PATH = API_PREFIX + WORKBENCH_REQUIREMENTS_ROUTE;

export function canReadWorkbenchRequirements(role) {
  return role === '平台管理员' || role === '运营人员';
}
