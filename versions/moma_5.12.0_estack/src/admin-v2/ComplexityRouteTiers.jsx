import { displayLabel } from '../display-label.mjs';
import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import catalogModels from '../../database/complexity-routing-demo-models.json';
import { callLogFieldHelp } from '../components/call-log-field-help.js';
import TableFieldHelp from '../components/TableFieldHelp';
import Table from './AdminTable';
import { CopyId, Modal } from './ServiceUI';
import { channelEnglish, useChannelText } from './channel-language';
import { Button, Input, Space } from './xa24/HaloUI.jsx';
import { IconPlus } from './xa24/HaloIcons.jsx';
import './complexity-route-tiers.css';

const tierDefinitions = [
  { tier: 'SIMPLE', title: ['简单任务', 'Simple Tasks'], description: ['单步即可完成，例如简短问答、短句改写。', 'One step, such as a short answer or a rewrite.'] },
  { tier: 'MEDIUM', title: ['普通任务', 'Medium Tasks'], description: ['需结合少量上下文，例如摘要、邮件起草。', 'Some context, such as summarizing or drafting an email.'] },
  { tier: 'COMPLEX', title: ['复杂任务', 'Complex Tasks'], description: ['需整合信息或分步处理，例如方案比较、代码排查。', 'Multiple steps, such as comparing plans or debugging code.'] },
  { tier: 'REASONING', title: ['深度推理', 'Deep Reasoning'], description: ['需多步推理和验证，例如数学证明、复杂方案推演。', 'Reasoning and verification, such as a mathematical proof.'] },
];
const visibleServiceLimit = 5;
export const sampleRowsByTier = Object.fromEntries(tierDefinitions.map(({ tier }) => [
  tier, catalogModels[tier].slice(0, visibleServiceLimit).map(([callId, name]) => ({
    id: callId, callId, name, active: true, protocols: ['openai'],
  })),
]));
const nameOrder = new Intl.Collator('zh-CN-u-co-pinyin', { numeric: true, sensitivity: 'base' });
const tierScroll = { y: 'min(240px, 48dvh)' };
const pickerScroll = { y: 'min(320px, 48dvh)' };
const matchesService = (row, query) => `${row.name ?? ''} ${row.callId ?? ''}`.toLowerCase().includes(query.trim().toLowerCase());

function serviceColumns(t, simulated = false, compact = false) {
  const name = row => <>
    {row.name}{row.active === false && <span className="complexity-route-stopped">{t('（已停服）', ' (Stopped)')}</span>}
  </>;
  const modelId = row => row.callId ? <CopyId value={row.callId} label="模型 ID" ellipsis={!compact}/> : '—';
  if (compact) return [{
    title: t('模型服务', 'Model Service'), render: (_, row) => <span className="complexity-route-service-summary">
      <span>{name(row)}</span>
      <span className="complexity-route-service-id"><span className="sr-only">{t('模型 ID', 'Model ID')} </span>{modelId(row)}</span>
    </span>,
  }];
  const idHelp = simulated
    ? t('样例中的模型 ID 来自模型目录，未加入当前档位。', 'Sample model IDs come from the catalog and are not assigned to this tier.')
    : t(callLogFieldHelp.callId, 'The value callers send in the model field of a MoMA API request.');
  return [
    { title: t('模型服务名称', 'Model Service Name'), width: 170, render: (_, row) => name(row) },
    { title: <TableFieldHelp name={t('模型 ID', 'Model ID')} description={idHelp}/>,
      width: 190, render: (_, row) => modelId(row) },
  ];
}

function ServiceSearch({ query, onChange, label, inputRef }) {
  const t = useChannelText();
  return <Input className="complexity-route-search" icon="search" showClear value={query}
    ref={inputRef} onChange={onChange} aria-label={label} placeholder={t('搜索名称或模型 ID', 'Search by name or model ID')}/>;
}

function AddTierServices({ title, candidates, close, submit, canEdit, compact }) {
  const t = useChannelText();
  const [query, setQuery] = useState('');
  const [pending, setPending] = useState([]);
  const availableIds = new Set(candidates.map(service => service.id));
  const pendingIds = pending.filter(id => availableIds.has(id));
  const caption = t('添加模型服务', 'Add Model Services');
  function select(ids) {
    const selected = new Set(ids);
    setPending(previous => {
      const alreadySelected = new Set(previous);
      return [...previous.filter(id => selected.has(id)), ...ids.filter(id => !alreadySelected.has(id))];
    });
  }
  return <Modal title={displayLabel(caption, title, t === channelEnglish)} centered wide className="complexity-route-picker" onClose={close}
    footer={<>
      <Button onClick={close}>{t('取消', 'Cancel')}</Button>
      <Button theme="solid" disabled={!canEdit || !pendingIds.length} onClick={() => submit(pendingIds)}>{caption}</Button>
    </>}>
    <div className="complexity-route-controls xa24-toolbar">
      <ServiceSearch query={query} onChange={setQuery} label={t('搜索可添加的模型服务', 'Search available model services')}/>
      <span aria-live="polite">{t(`已选 ${pendingIds.length} 个模型服务`, `${pendingIds.length} selected`)}</span>
    </div>
    <Table aria-label={t('可添加的模型服务', 'Available model services')} rowKey="id" pagination={false} className="complexity-route-tier-table"
      scroll={pickerScroll} dataSource={candidates.filter(row => matchesService(row, query))}
      empty={query.trim() ? t('没有匹配的模型服务', 'No matching model services') : t('暂无可添加的模型服务', 'No available model services')}
      rowSelection={{ selectedRowKeys: pendingIds, hideSelectAll: true, disabled: !canEdit, onChange: select,
        getCheckboxProps: service => ({ 'aria-label': t(`选择 ${service.callId}`, `Select ${service.callId}`) }) }}
      columns={serviceColumns(t, false, compact)}/>
  </Modal>;
}

function TierCard({ definition, ids, services, serviceById, onChange, canEdit, readOnly, compact, changes = {}, onSave, onDiscard, saving }) {
  const t = useChannelText();
  const headingId = useId();
  const statusId = useId();
  const { tier, title, description } = definition;
  const name = t(...title);
  const { dirty, stale, issue } = changes;
  const editingDisabled = !canEdit || Boolean(stale || saving);
  const cancelDisabled = Boolean(saving);
  const saveDisabled = !dirty || editingDisabled || Boolean(issue);
  const isSaving = saving === tier;
  const status = issue || (stale ? t('此档位已有更新，请取消后重新配置。', 'This tier has changed. Cancel before configuring it again.') : '');
  const configureLabel = t('配置', 'Configure');
  const cancelLabel = t('取消', 'Cancel');
  const saveLabel = t('保存配置', 'Save Configuration');
  const [configuring, setConfiguring] = useState(false);
  const [picking, setPicking] = useState(false);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('added');
  const [hiddenSampleIds, setHiddenSampleIds] = useState(() => new Set());
  const section = useRef(null);
  const searchInput = useRef(null);
  const restoreModeFocus = useRef(false);
  const editing = !readOnly && configuring;
  const currentIds = new Set(ids);
  // Simulated rows are shared with the offline preview. Only configured service IDs are saved.
  const simulated = ids.length === 0;
  const displayed = simulated ? sampleRowsByTier[tier].filter(row => !hiddenSampleIds.has(row.id))
    : ids.map(id => serviceById.get(id) ?? { id, name: t('不可用的模型服务', 'Unavailable model service') });
  const showTools = editing || displayed.length > visibleServiceLimit;
  const rows = showTools ? displayed.filter(row => matchesService(row, query)) : displayed;
  const listed = showTools && sort === 'name' ? rows.toSorted((a, b) => nameOrder.compare(a.name, b.name)) : rows;
  const scroll = listed.length > visibleServiceLimit ? tierScroll : undefined;
  const label = t('添加模型服务', 'Add Model Services');
  const count = t(`${displayed.length} 个模型服务`, `${displayed.length} model services`);
  const tableLabel = t(`${name}模型服务`, `${name} model services`);
  const empty = t('没有匹配的模型服务', 'No matching model services');

  useLayoutEffect(() => {
    if (!restoreModeFocus.current) return;
    restoreModeFocus.current = false;
    const container = section.current;
    const target = editing ? 'add' : 'configure';
    // HaloE can mount the underlying button after the section commits.
    const focusControl = () => {
      const button = container.querySelector(`button[data-tier-focus="${target}"]`);
      if (!button) return;
      observer.disconnect();
      button.focus({ preventScroll: true });
    };
    const observer = new MutationObserver(focusControl);
    const frame = requestAnimationFrame(() => {
      observer.observe(container, { childList: true, subtree: true });
      focusControl();
    });
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [editing]);

  function enterConfiguration() {
    if (editingDisabled) return;
    restoreModeFocus.current = true;
    setConfiguring(true);
  }

  function closeConfiguration() {
    restoreModeFocus.current = true;
    setConfiguring(false);
    setPicking(false);
    if (ids.length <= visibleServiceLimit) {
      setQuery('');
      setSort('added');
    }
    setHiddenSampleIds(new Set());
  }

  function cancelConfiguration() {
    if (cancelDisabled) return;
    onDiscard(tier);
    closeConfiguration();
  }

  async function saveConfiguration() {
    if (!saveDisabled && await onSave(tier)) closeConfiguration();
  }

  function removeRow(row) {
    const index = listed.findIndex(candidate => candidate.id === row.id);
    const neighbor = listed[index + 1] ?? listed[index - 1];
    const nextButton = neighbor && section.current?.querySelector(`button[data-tier-remove="${CSS.escape(neighbor.id)}"]`);
    (nextButton || searchInput.current)?.focus();
    if (simulated) {
      setHiddenSampleIds(current => new Set([...current, row.id]));
    } else {
      if (ids.length === 1) setQuery('');
      onChange(tier, ids.filter(id => id !== row.id));
    }
  }

  const columns = serviceColumns(t, simulated, compact);
  if (editing) columns.push({
    title: t('操作', 'Actions'), width: 88, className: 'admin-table-actions', render: (_, row) => {
      const modelId = row.callId || row.id;
      const target = row.name === modelId ? modelId : `${row.name} (${modelId})`;
      return <Button size="small" theme="borderless" data-tier-remove={row.id}
        aria-label={t(`移除 ${target}`, `Remove ${target}`)}
        disabled={editingDisabled} onClick={() => removeRow(row)}>{t('移除', 'Remove')}</Button>;
    },
  });

  return <section ref={section} className="complexity-route-tier" aria-labelledby={headingId}>
    <div className="complexity-route-tier-header">
      <div className="complexity-route-tier-heading">
        <h3 id={headingId} className="complexity-route-tier-title">
          <span>{name}</span><span className="complexity-route-tier-code">{tier}</span>
        </h3>
        <span className="complexity-route-tier-count">{count}</span>
        <p>{t(...description)}</p>
      </div>
      {!readOnly && <div className="complexity-route-tier-actions" role="group" aria-label={t(`${name}配置操作`, `${name} configuration actions`)}>
        {editing ? <>
          <Button aria-label={displayLabel(cancelLabel, name, t === channelEnglish)} aria-disabled={cancelDisabled}
            tabIndex={cancelDisabled ? -1 : undefined} onClick={cancelConfiguration}>{cancelLabel}</Button>
          <Button theme="solid" aria-label={displayLabel(saveLabel, name, t === channelEnglish)} aria-disabled={saveDisabled}
            aria-describedby={status ? statusId : undefined} aria-busy={isSaving || undefined}
            tabIndex={saveDisabled ? -1 : undefined} onClick={saveConfiguration}>{saveLabel}</Button>
        </> : <Button data-tier-focus="configure" theme="light" aria-label={displayLabel(configureLabel, name, t === channelEnglish)}
          aria-disabled={editingDisabled} tabIndex={editingDisabled ? -1 : undefined}
          onClick={enterConfiguration}>{configureLabel}</Button>}
      </div>}
    </div>
    {!readOnly && <div role="status" id={statusId}>
      {editing && status && <p className="complexity-route-tier-issue">{status}</p>}
      {isSaving && <span className="sr-only">{t('正在保存配置', 'Saving configuration')}</span>}
    </div>}
    {showTools && <div className="complexity-route-controls xa24-toolbar">
      {editing && <Space wrap>
        <Button data-tier-focus="add" theme="solid" icon={<IconPlus size={12} aria-hidden="true"/>}
          aria-label={displayLabel(label, name, t === channelEnglish)} disabled={editingDisabled} onClick={() => setPicking(true)}>{label}</Button>
        {simulated && hiddenSampleIds.size > 0 && <Button disabled={editingDisabled} onClick={() => {
          searchInput.current?.focus();
          setHiddenSampleIds(new Set());
        }}>{t('撤销移除', 'Undo Removal')}</Button>}
      </Space>}
      <div className="complexity-route-filters">
        <ServiceSearch query={query} onChange={setQuery} inputRef={searchInput} label={t(`搜索${name}模型服务`, `Search ${name} model services`)}/>
        <div className="complexity-route-sort" role="group" aria-label={t(`排序${name}模型服务`, `Sort ${name} model services`)}>
          <Button theme={sort === 'added' ? 'light' : undefined} aria-pressed={sort === 'added'} onClick={() => setSort('added')}>
            {t('按添加顺序排序', 'Sort by order added')}
          </Button>
          <Button theme={sort === 'name' ? 'light' : undefined} aria-pressed={sort === 'name'} onClick={() => setSort('name')}>
            {t('按名称排序', 'Sort by name')}
          </Button>
        </div>
      </div>
    </div>}
    <Table aria-label={tableLabel} rowKey="id" pagination={false} scroll={scroll} showHeader={showTools}
      className={editing ? 'complexity-route-tier-table complexity-route-tier-table-actions' : 'complexity-route-tier-table'}
      dataSource={listed} empty={empty} columns={columns}/>
    {scroll && <p className="complexity-route-scroll-hint">{t('在列表内滚动查看', 'Scroll within the list')}</p>}
    {editing && picking && <AddTierServices title={name} candidates={services.filter(service => service.active && !currentIds.has(service.id))}
      canEdit={!editingDisabled} compact={compact} close={() => setPicking(false)} submit={selected => {
        if (simulated) setQuery('');
        onChange(tier, [...ids, ...selected]);
        setPicking(false);
      }}/>}
  </section>;
}

export default function ComplexityRouteTiers({ tiers, services, onChange, canEdit, readOnly, tierChanges, onSave, onDiscard, saving }) {
  const serviceById = useMemo(() => new Map(services.map(service => [service.id, service])), [services]);
  const tiersRef = useRef(null);
  const [compact, setCompact] = useState(false);
  useLayoutEffect(() => {
    const container = tiersRef.current;
    // The desktop table needs 450px plus the panel's border and horizontal padding.
    const measure = () => setCompact(container.clientWidth < 480);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    return () => observer.disconnect();
  }, []);
  return <div className="complexity-route-tiers" ref={tiersRef}>
    {tierDefinitions.map(definition => <TierCard key={definition.tier} definition={definition} ids={tiers[definition.tier]}
      services={services} serviceById={serviceById} onChange={onChange} canEdit={canEdit} readOnly={readOnly} compact={compact}
      changes={tierChanges[definition.tier]} onSave={onSave} onDiscard={onDiscard} saving={saving}/>)}
  </div>;
}
