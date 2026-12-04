import { useId, useState } from 'react';
import { portalRegionFields } from '../portal-regions.mjs';
import { portalServiceCatalogue } from '../portal-templates.mjs';
import { IconArrowDown, IconArrowUp, IconDelete, IconPlus } from './xa24/HaloIcons.jsx';
import { Button, Form, Input, Select, TextArea } from './xa24/HaloUI.jsx';

const regionFields = {
  hero: ['primaryLabel'],
  services: ['servicesTitle'],
  catalog: ['searchPlaceholder', 'modelsCategory', 'accessCategory', 'accountCategory'],
  playground: ['trials'],
  scenarios: ['scenariosTitle', 'scenariosIntro', 'scenarios'],
  plans: ['plansTitle', 'planItems'],
  capabilities: ['capabilitiesTitle', 'capabilitiesIntro', 'capabilities'],
  advantages: ['advantagesTitle', 'advantages'],
  final: ['finalTitle', 'finalDescription'],
};

const serviceOptions = [
  { value: '', label: '不显示入口' },
  ...Object.entries(portalServiceCatalogue).map(([value, { label }]) => ({ value, label })),
];

function RegionInput({ field, value, placeholder, disabled, onChange }) {
  const id = useId();
  if (field.kind === 'service') {
    return <Form.Slot label={{ id, text: field.label }}>
      <Select aria-labelledby={id} value={value ?? ''} optionList={serviceOptions}
        disabled={disabled} onChange={next => onChange(next ?? '')} />
    </Form.Slot>;
  }

  const examples = field.kind === 'examples';
  const Control = field.multiline || examples ? TextArea : Input;
  const maxLength = examples ? (field.maxLength + 1) * field.maxRows - 1 : field.maxLength;
  function updateText(text) {
    onChange(examples
      ? text.split('\n').slice(0, field.maxRows).map(line => line.slice(0, field.maxLength))
      : text);
  }

  return <Form.Slot label={{ text: field.label, name: id, required: field.required }}>
    <Control id={id} value={examples ? (value ?? []).join('\n') : value ?? ''}
      placeholder={examples ? '每行填写一项' : placeholder || undefined}
      maxLength={maxLength} required={field.required} disabled={disabled}
      {...(Control === TextArea && { rows: 3 })} onChange={updateText} />
  </Form.Slot>;
}

function RegionRows({ field, rows: sourceRows, disabled, onChange }) {
  const [announcement, setAnnouncement] = useState('');
  const rowFields = Object.entries(field.fields);
  const rows = sourceRows.map(row => Object.fromEntries(rowFields.map(([key, field]) => [
    key, row[key] ?? (field.kind === 'examples' ? [] : ''),
  ])));

  function add() {
    const empty = Object.fromEntries(rowFields.map(([key, field]) => [key, field.kind === 'examples' ? [] : '']));
    onChange([...rows, empty]);
    setAnnouncement('已添加第 ' + (rows.length + 1) + ' 项。');
  }

  function move(index, delta) {
    const target = index + delta;
    const next = [...rows];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
    setAnnouncement('已移至第 ' + (target + 1) + ' 项。');
  }

  function remove(index) {
    onChange(rows.filter((_, position) => position !== index));
    setAnnouncement('已移除第 ' + (index + 1) + ' 项。');
  }

  return <fieldset className="site-config-region-rows">
    <legend>{field.label}</legend>
    {rows.map((row, index) => {
      const name = '第 ' + (index + 1) + ' 项';
      return <fieldset className="site-config-region-row" key={index}>
        <legend>{name}</legend>
        <div className="site-config-region-row-controls">
          {rowFields.map(([key, input]) => <RegionInput key={key} field={input}
            value={row[key]} disabled={disabled}
            onChange={value => onChange(rows.map((item, position) =>
              position === index ? { ...item, [key]: value } : item))} />)}
        </div>
        <div className="site-config-region-row-actions">
          <Button size="small" theme="borderless" aria-label={'上移' + name}
            icon={<IconArrowUp aria-hidden="true" />} disabled={disabled || index === 0}
            onClick={() => move(index, -1)} />
          <Button size="small" theme="borderless" aria-label={'下移' + name}
            icon={<IconArrowDown aria-hidden="true" />} disabled={disabled || index === rows.length - 1}
            onClick={() => move(index, 1)} />
          <Button size="small" theme="borderless" aria-label={'移除' + name}
            icon={<IconDelete aria-hidden="true" />} disabled={disabled}
            onClick={() => remove(index)} />
        </div>
      </fieldset>;
    })}
    <Button size="small" icon={<IconPlus aria-hidden="true" />}
      disabled={disabled || rows.length >= field.maxRows} onClick={add}>{'添加' + field.label}</Button>
    <span className="sr-only" role="status">{announcement}</span>
  </fieldset>;
}

export default function PortalRegionFields({ region, layout, defaults, overrides, disabled, onChange }) {
  const keys = regionFields[region].filter(key => {
    const { layouts } = portalRegionFields[key];
    return !layouts || layouts.includes(layout);
  });
  const canReset = keys.some(key => Object.hasOwn(overrides, key));

  return <div className="site-config-region-fields">
    {keys.map(key => {
      const field = portalRegionFields[key];
      const change = value => onChange({ ...overrides, [key]: value });
      return field.kind === 'rows'
        ? <RegionRows key={key} field={field} rows={overrides[key] ?? defaults[key] ?? []}
          disabled={disabled} onChange={change} />
        : <RegionInput key={key} field={field} value={overrides[key] ?? defaults[key]}
          placeholder={defaults[key]} disabled={disabled} onChange={change} />;
    })}
    {canReset && <div className="site-config-region-actions">
      <Button size="small" theme="borderless" disabled={disabled} onClick={() => onChange(
        Object.fromEntries(Object.entries(overrides).filter(([key]) => !keys.includes(key))),
      )}>恢复默认</Button>
    </div>}
  </div>;
}
