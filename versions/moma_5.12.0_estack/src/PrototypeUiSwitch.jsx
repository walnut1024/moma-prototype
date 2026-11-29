import { lazy, Suspense } from 'react';
import { PLANNING_BASE, UI_MODIFIED_BASE } from './prototype-ui.mjs';
import './prototype-ui-switch.css';

const AdminVersionSelect = lazy(() => import('./admin-v2/xa24/HaloComponents.jsx').then(module => ({ default: module.XaSelect })));
const demoLabel = '20261204 演示准备版';
const versions = [
  { value: PLANNING_BASE, label: '产品规划' },
  { value: UI_MODIFIED_BASE, label: demoLabel },
];

export default function PrototypeUiSwitch({ admin }) {
  if (admin) return <Suspense fallback={null}>
    <AdminVersionSelect className="prototype-ui-select" size="small" aria-label="原型版本"
      data-moma-ui-variant="ui-modified" value={UI_MODIFIED_BASE} optionList={versions}
      onChange={version => {
        if (version === PLANNING_BASE) window.location.assign(PLANNING_BASE + '#/admin-2/dashboard');
      }}/>
  </Suspense>;

  return <nav className="prototype-ui-switch" aria-label="原型版本" data-moma-ui-variant="ui-modified">
    <a href={PLANNING_BASE}>产品规划</a>
    <span aria-current="page">{demoLabel}</span>
  </nav>;
}
