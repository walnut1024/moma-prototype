import { tenantXa27Location } from './tenant-xa27-navigation.mjs';
import { appBase } from './prototype-ui.mjs';
import { availableWorkspaces, WORKSPACE_HOME } from './admin-v2/navigation.mjs';

export const PLATFORM_NAME = '雄安国际 Token 服务平台';
export const PLATFORM_EN_NAME = 'XA International TOKEN Hub';
export const PLATFORM_LOGO = new URL('./assets/xiongan-logo.png', import.meta.url).href;

export function platformNavigation(active, { english = false, canAccessWorkbench = false, workbenchRole } = {}) {
  const items = [
    { id: 'home', href: '/', label: english ? 'Home' : '首页' },
    { id: 'market', href: tenantXa27Location('page=model-market'), label: english ? 'Model Marketplace' : '模型广场' },
    { id: 'ranking', href: tenantXa27Location('page=model-ranking'), label: english ? 'Rankings' : '排行榜' },
    { id: 'console', href: tenantXa27Location(''), label: english ? 'Console' : '控制台' },
  ];
  const home = workbenchRole ? WORKSPACE_HOME[availableWorkspaces(workbenchRole)[0]] : WORKSPACE_HOME.operations;
  if (canAccessWorkbench && home) {
    items.push({ id: 'workbench', href: appBase + '#/admin-2/' + home, label: english ? 'Admin Workbench' : '管理工作台' });
  }
  return items.map(item => ({ ...item, current: item.id === active }));
}
