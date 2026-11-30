import { Select } from '@douyinfe/semi-ui';
import './prototype-ui-switch.css';

const uiVariant = import.meta.env.VITE_MOMA_UI_VARIANT;
const versions = [
  { id: 'planning', label: '产品规划', path: '/moma_5.12.0_estack/' },
  { id: 'ui-modified', label: 'ui-modified', path: '/ui-modified/' },
];
const adminOptions = versions.map(({ id, label }) => ({
  value: id,
  label: id === 'ui-modified' ? '20261204 演示准备版' : label,
}));

export default function PrototypeUiSwitch({ admin }) {
  if (!versions.some(version => version.id === uiVariant)) return null;
  if (admin) return <>
    <span className="sr-only" id="prototype-ui-select-label">原型版本</span>
    <Select className="prototype-ui-select" size="small" aria-labelledby="prototype-ui-select-label"
      data-moma-ui-variant={uiVariant} value={uiVariant} optionList={adminOptions}
      onChange={id => {
        const target = versions.find(version => version.id === id);
        if (target && id !== uiVariant) window.location.assign(target.path + '#/admin-2/dashboard');
      }} />
  </>;

  return <nav className="prototype-ui-switch" aria-label="原型版本" data-moma-ui-variant={uiVariant}>
    {versions.map(({ id, label, path }) => id === uiVariant
      ? <span key={id} aria-current="page">{label}</span>
      : <a key={id} href={path}>{label}</a>)}
  </nav>;
}
