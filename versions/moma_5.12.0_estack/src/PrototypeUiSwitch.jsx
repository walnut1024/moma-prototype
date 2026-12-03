import { useSyncExternalStore } from 'react';
import { editionSwitchLocation } from './login-navigation.mjs';
import { appBase, DEMO_BASE, PLANNING_BASE } from './prototype-ui.mjs';

const editions = [
  [PLANNING_BASE, '规划版', 'Planning'],
  [DEMO_BASE, '演示版', 'Demo'],
];

function subscribe(update) {
  window.addEventListener('hashchange', update);
  window.addEventListener('popstate', update);
  return () => {
    window.removeEventListener('hashchange', update);
    window.removeEventListener('popstate', update);
  };
}

export default function PrototypeUiSwitch({ english }) {
  const href = useSyncExternalStore(subscribe, () => editionSwitchLocation(window.location));
  return <nav className="prototype-ui-switch" aria-label={english ? 'Edition' : '版本切换'}>
    {editions.map(([base, label, translation]) => base === appBase
      ? <span key={base} aria-current="true">{english ? translation : label}</span>
      : <a key={base} href={href} onClick={event => { event.currentTarget.href = editionSwitchLocation(window.location); }}>
          {english ? translation : label}
        </a>)}
  </nav>;
}
