import { platformNavigation } from '../versions/moma_5.12.0_estack/src/platform-navigation.mjs';
import { API_PREFIX } from '../versions/moma_5.12.0_estack/api-path.js';

const nav = document.querySelector('.moma-header-nav');
const login = document.querySelector('.portal-actions .moma-login');

function addLink(item) {
  const link = document.createElement('a');
  link.href = item.href;
  link.textContent = item.label;
  link.dataset.entry = item.id;
  nav.append(link);
}

for (const item of platformNavigation('home')) {
  if (!item.current) addLink(item);
}

let request;
async function refreshNavigation() {
  request?.abort();
  nav.querySelector('[data-entry="workbench"]')?.remove();
  const controller = new AbortController();
  request = controller;
  try {
    const response = await fetch(API_PREFIX + '/auth/me', { cache: 'no-store', signal: controller.signal });
    const session = response.ok ? await response.json() : null;
    if (controller.signal.aborted) return;
    const workbench = platformNavigation('home', {
      canAccessWorkbench: Boolean(session?.account?.id),
      workbenchRole: session?.account?.role,
    }).find(item => item.id === 'workbench');
    if (workbench) {
      addLink(workbench);
      login.hidden = true;
      return;
    }
    const catalogue = await fetch(API_PREFIX + '/market/catalogue', { cache: 'no-store', signal: controller.signal });
    const tenant = catalogue.ok ? await catalogue.json() : null;
    if (!controller.signal.aborted) login.hidden = Boolean(tenant?.account);

  } catch {
    if (!controller.signal.aborted) login.hidden = false;
  }
}

window.addEventListener('pageshow', refreshNavigation);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    request?.abort();
    nav.querySelector('[data-entry="workbench"]')?.remove();
  } else refreshNavigation();
});
