import { useId, useMemo, useState } from 'react';
import { modelTypeLabel } from '../model-types.mjs';
import { resourceId } from '../resource-id.mjs';
import { AdminModal } from './AdminOverlay';
import AdminStatus from './AdminStatus';
import Table from './AdminTable';
import { channelListType, connectionDirectoryRows, connectionPickerLabel } from './channel-connection-directory';
import { useChannelText, useDisplayLabel } from './channel-language';
import { GATEWAY_FORMATS } from './api-formats.js';
import { compatibleServiceProtocols, modelServiceProtocolIssue } from './model-service-protocols.js';
import { MAX_BATCH_MODEL_SERVICES, MODEL_SERVICE_TYPES, SERVICE_DESCRIPTION_LIMIT, modelServiceType, serviceFormIssue } from './model-services-new';
import { supplierDirectory } from './moma-provider';
import { channelFingerprint } from './provider-channels';
import { Field, Notice } from './ServiceUI';
import { protocolSelectOptions, workbenchProtocolLabel } from './workbench-protocol';
import { Button, Checkbox, Input, Select, Space, TextArea, Tooltip, Typography } from './xa24/HaloUI.jsx';
import './model-service-batch-create.css';

const { Text } = Typography;
const tableScroll = { x: 'max(100%, 760px)', y: 'min(320px, 40dvh)' };
const reviewScroll = { ...tableScroll, x: 'max(100%, 1110px)' };

function batchConnections(state, sources) {
  const byId = new Map(sources.map(source => [source.id, source]));
  return connectionDirectoryRows(state, supplierDirectory(state).filter(provider => !provider.deletedAt)).map(connection => ({
    value: JSON.stringify([connection.provider.id, connection.id]),
    label: connectionPickerLabel(connection),
    format: workbenchProtocolLabel(channelListType(connection)),
    models: connection.models.flatMap(({ association, modelName }) => {
      const source = byId.get(association.id);
      return source ? [{ ...source, displayName: modelName ?? '' }] : [];
    }),
  }));
}

function connectionsForProtocol(connections, protocol) {
  if (!protocol) return [];
  return connections.map(connection => ({ ...connection, models: connection.models.flatMap(source => {
    const type = modelServiceType(source.type);
    const protocols = [protocol];
    const compatible = Object.hasOwn(MODEL_SERVICE_TYPES, type) && !modelServiceProtocolIssue(protocols, type)
      && compatibleServiceProtocols({ type, protocols }, source).includes(protocol);
    return compatible ? [{ ...source, serviceType: type }] : [];
  }) })).filter(connection => connection.models.length);
}

function reviewIssues(drafts, sources, services) {
  const saved = new Map(services.map(service => [service.callId, service]));
  const counts = new Map();
  for (const row of drafts) {
    const key = row.callId.trim();
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return new Map(drafts.flatMap(row => {
    const callId = row.callId.trim();
    const source = sources.get(row.sourceId);
    const name = row.name.trim();
    let issue;
    if (!source || source.reason || channelFingerprint(source) !== row.fingerprint) {
      issue = { field: 'source', message: source?.reason || '上游模型配置已变化，请移出后重新选择' };
    } else if (source.serviceType !== row.type) {
      issue = { field: 'source', message: '上游模型类型已变化，请移出后重新选择' };
    } else if (!name || name.length > 120) {
      issue = { field: 'name', message: name ? '模型服务名称最多 120 字' : '请填写模型服务名称' };
    } else {
      const existing = saved.get(callId);
      const message = serviceFormIssue({ name, callId }, [])
        || (existing ? '已被「' + existing.name + '」占用' : '')
        || (counts.get(callId) > 1 ? '与本批另一行的模型 ID 重复' : '');
      if (message) issue = { field: 'callId', message };
    }
    return issue ? [[row.sourceId, issue]] : [];
  }));
}

export default function ModelServiceBatchCreate({
  state, sources, services, canEdit, saving, discardActions, onCancel, onDirty, onCreate, onView,
}) {
  const t = useChannelText();
  const labelWithDetail = useDisplayLabel();
  const formId = useId();
  const connections = useMemo(() => batchConnections(state, sources), [state, sources]);
  const [protocol, setProtocol] = useState('');
  const [connectionKey, setConnectionKey] = useState();
  const [query, setQuery] = useState('');
  const [drafts, setDrafts] = useState(() => new Map());
  const [created, setCreated] = useState(null);
  const [error, setError] = useState('');
  const [removedCount, setRemovedCount] = useState(0);
  const matchingConnections = useMemo(() => connectionsForProtocol(connections, protocol), [connections, protocol]);
  const connection = matchingConnections.find(row => row.value === connectionKey);
  const models = connection?.models ?? [];
  const sourceById = new Map(models.map(row => [row.id, row]));
  const term = query.trim().toLowerCase();
  const visible = models.filter(row => [row.displayName, row.upstreamModelId].some(value => value?.toLowerCase().includes(term)));
  const selected = [...drafts.values()].filter(row => row.selected && row.connectionKey === connectionKey);
  const selectable = visible.filter(row => !row.reason);
  const selectedVisible = selectable.filter(row => drafts.get(row.id)?.selected).length;
  const issues = reviewIssues(selected, sourceById, services);
  const tooMany = selected.length > MAX_BATCH_MODEL_SERVICES;
  const blocked = issues.size > 0 || tooMany;
  const locked = !canEdit || saving || Boolean(discardActions);
  const sourceLabel = t('模型展示名称 / 上游模型 ID', 'Model Display Name / Upstream Model ID');
  const protocolLabel = t('对外协议', 'Public API Protocol');
  const selectedProtocol = GATEWAY_FORMATS.find(option => option.id === protocol);

  function changeProtocol(value) {
    const matching = connectionsForProtocol(connections, value);
    const retainedConnection = matching.find(row => row.value === connectionKey && row.models.some(model => !model.reason));
    const nextConnection = retainedConnection ?? matching.find(row => row.models.some(model => !model.reason)) ?? matching[0];
    const compatibleSources = new Map(matching.flatMap(row => row.models.map(model => [model.id, model])));
    const nextDrafts = new Map([...drafts].filter(([id, row]) => compatibleSources.get(id)?.serviceType === row.type));
    setProtocol(value);
    setConnectionKey(nextConnection?.value);
    setDrafts(nextDrafts);
    setRemovedCount([...drafts.values()].filter(row => row.selected && !nextDrafts.has(row.sourceId)).length);
    onDirty([...nextDrafts.values()].some(row => row.selected));
    setQuery('');
    setError('');
  }

  function changeSelection(rows, checked) {
    const next = new Map(drafts);
    for (const row of rows) {
      const previous = next.get(row.id);
      if (!checked) {
        if (previous) next.set(row.id, { ...previous, selected: false });
        continue;
      }
      if (row.reason) continue;
      next.set(row.id, {
        ...(previous ?? {
          id: resourceId('model-service'),
          sourceId: row.id,
          displayName: row.displayName,
          upstreamModelId: row.upstreamModelId,
          name: row.displayName,
          callId: row.upstreamModelId,
          note: '',
          description: '',
          connectionKey,
        }),
        type: row.serviceType,
        fingerprint: channelFingerprint(row),
        selected: true,
      });
    }
    setDrafts(next);
    onDirty([...next.values()].some(row => row.selected));
    setRemovedCount(0);
    setError('');
  }

  function editRow(row, field, value) {
    setDrafts(current => new Map(current).set(row.sourceId, { ...current.get(row.sourceId), [field]: value }));
    setError('');
  }

  const inputId = (row, field) => formId + '-' + row.id + '-' + field;
  const issueId = row => inputId(row, 'issue');
  function focusIssue() {
    const row = selected.find(item => issues.has(item.sourceId));
    const field = issues.get(row?.sourceId)?.field;
    const input = document.getElementById(row ? inputId(row, field === 'callId' ? 'callId' : 'name') : formId + '-limit');
    input?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    input?.focus({ preventScroll: true });
  }

  async function submit(event) {
    event.preventDefault();
    if (locked || created || !protocol || !selected.length) return;
    if (blocked) {
      focusIssue();
      return;
    }
    setError('');
    try {
      const rows = await onCreate(selected.map(({ id, name, callId, type, note, description, sourceId, fingerprint }) => ({
        id, name, callId: callId.trim(), type, note, description, sourceId, fingerprint, protocols: [protocol],
      })));
      if (!rows) return;
      onDirty(false);
      setCreated(rows);
    } catch (issue) {
      setError(issue.message);
    }
  }

  function identity(name, upstreamId) {
    return <div className="batch-service-identity"><Text strong>{name}</Text>
      <Text size="small" type="tertiary">{upstreamId}</Text></div>;
  }

  const fieldLabel = (row, label) => labelWithDetail(t(label), row.displayName);

  function editableCell(row, field, label, maxLength) {
    const issue = issues.get(row.sourceId);
    const invalid = issue?.field === field;
    return <div className="batch-service-identity">
      <Input id={inputId(row, field)} aria-label={fieldLabel(row, label)} value={row[field]}
        aria-invalid={invalid || undefined} aria-describedby={invalid ? issueId(row) : undefined}
        maxLength={maxLength} disabled={locked} onChange={value => editRow(row, field, value)}/>
      {invalid && <Text id={issueId(row)} type="danger" size="small">{t(issue.message)}</Text>}
    </div>;
  }

  return <AdminModal visible centered maskClosable={false} closeOnEsc={!saving} width="min(1180px, calc(100vw - 32px))" title={t('批量新建模型服务', 'Batch Create Model Services')}
    onCancel={onCancel} footer={discardActions || <div className="batch-service-footer">
      <Text aria-live="polite">{created || !selected.length ? '' : t(
        '可创建 {ready} 个 · 待处理 {issues} 个', '{ready} ready · {issues} to review',
      ).replace('{ready}', selected.length - issues.size).replace('{issues}', issues.size)}</Text>
      <Space className="batch-service-footer-actions" wrap>
        {created ? <Button theme="solid" onClick={() => onView(created)}>{t('查看本批服务', 'View Created Services')}</Button> : <>
          <Button disabled={saving} onClick={onCancel}>{t('取消')}</Button>
          <Button theme="solid" form={formId} htmlType="submit" loading={saving} disabled={locked || !protocol || !selected.length}>
            {blocked ? t('检查并创建', 'Review and Create') : selected.length
              ? t('创建 {count} 个模型服务', 'Create {count} Model Services').replace('{count}', selected.length)
              : t('创建模型服务', 'Create Model Services')}</Button>
        </>}
      </Space>
    </div>}>
    <form id={formId} className="batch-service-form" noValidate onSubmit={submit}>
      <div className="batch-service-fields">
        <Field label={protocolLabel} required>
          <Select aria-label={protocolLabel} value={protocol || undefined}
            optionList={protocolSelectOptions(t, GATEWAY_FORMATS)}
            placeholder={t('请选择本批共用的对外协议', 'Select a public protocol for this batch')}
            disabled={locked || Boolean(created)} onChange={changeProtocol}/>
          {removedCount > 0 && <Text type="secondary" size="small" role="status">{t(
            '有 {count} 个上游模型不支持当前协议，已移出。', '{count} selected upstream models were removed because they do not support this protocol.'
          ).replace('{count}', removedCount)}</Text>}
        </Field>
        <Field label={t('接口端点')}>
          <code className="batch-service-endpoint" aria-live="polite">{selectedProtocol?.path ?? '—'}</code>
        </Field>
        <Field label={t('选择模型连接', 'Choose a Model Connection')} required>
          <Select filter value={connection?.value}
            optionList={matchingConnections.map(({ value, label, format }) => ({ value, label: label + ' - ' + t(format) }))}
            placeholder={!protocol ? t('请先选择对外协议', 'Select a public API protocol first')
              : !matchingConnections.length ? t('暂无支持该协议的模型连接', 'No model connections support this protocol')
                : t('请选择一个模型连接', 'Select a Model Connection')}
            emptyContent={t('没有匹配的连接')} disabled={locked || Boolean(created) || !matchingConnections.length}
            onChange={value => { setConnectionKey(value); setQuery(''); setError(''); }}/>
        </Field>
      </div>
      {created ? <section aria-labelledby={formId + '-result'}>
        <h3 id={formId + '-result'}>{t('已创建 {count} 个模型服务', 'Created {count} Model Services').replace('{count}', created.length)}</h3>
        <Table aria-labelledby={formId + '-result'} rowKey="id" dataSource={created} pagination={false} scroll={tableScroll} columns={[
          { title: '模型服务名称', dataIndex: 'name', width: 230 },
          { title: '模型 ID', dataIndex: 'callId', width: 220 },
          { title: '上游模型 ID', width: 200, render: (_, row) => row.channels[0].upstreamId },
          { title: '服务状态', width: 110, render: () => <AdminStatus value="已停服"/> },
        ]}/>
      </section> : <>
        <section aria-labelledby={formId + '-sources'}>
          <div className="batch-service-toolbar">
            <h3 id={formId + '-sources'}>{t('选择上游模型')}</h3>
            {connection && <Space wrap>
              <Input className="batch-service-search" icon="search" showClear disabled={locked} value={query} onChange={setQuery}
                aria-label={t('搜索上游模型 ID、模型展示名称')} placeholder={t('搜索上游模型 ID、模型展示名称')}
                onKeyDown={event => { if (event.key === 'Enter') event.preventDefault(); }}/>
              <Text type="secondary" aria-live="polite">{t('已选 {count} 个', '{count} selected').replace('{count}', selected.length)}</Text>
            </Space>}
          </div>
          <Table aria-labelledby={formId + '-sources'} rowKey="id" dataSource={visible} pagination={false} scroll={tableScroll}
            empty={!protocol ? t('请先选择对外协议', 'Select a public API protocol first')
              : !matchingConnections.length ? t('暂无支持该协议的上游模型', 'No upstream models support this protocol')
                : t(connection ? '没有匹配的上游模型' : '请选择一个模型连接')} columns={[
              { title: <Tooltip content={t('全选当前搜索结果中的可用模型', 'Select All Available Search Results')}>
                <Checkbox aria-label={t('全选当前搜索结果中的可用模型', 'Select All Available Search Results')}
                  checked={selectable.length > 0 && selectedVisible === selectable.length}
                  indeterminate={selectedVisible > 0 && selectedVisible < selectable.length} disabled={locked || !selectable.length}
                  onChange={event => changeSelection(selectable, event.target.checked)}/></Tooltip>, width: 44,
              render: (_, row) => <Checkbox aria-label={t('选择上游模型') + ' ' + labelWithDetail(row.displayName, row.upstreamModelId)}
                checked={Boolean(drafts.get(row.id)?.selected)} disabled={locked || Boolean(row.reason)}
                onChange={event => changeSelection([row], event.target.checked)}/> },
              { title: sourceLabel, width: 360, render: (_, row) => identity(row.displayName, row.upstreamModelId) },
              { title: '模型类型', width: 130, render: (_, row) => t(modelTypeLabel(row.type) || '—') },
              { title: '状态', width: 226, render: (_, row) => row.reason ? <Text type="secondary">{t(row.reason)}</Text> : <AdminStatus value="可用"/> },
            ]}/>
          {connection && <Text size="small" type="secondary">{t('共 {count} 款', '{count} models').replace('{count}', visible.length)}</Text>}
        </section>
        <section aria-labelledby={formId + '-drafts'}>
          <h3 id={formId + '-drafts'}>{t('预计创建的模型服务', 'Model Services to Create')}</h3>
          {selected.length ? <>
            <Text type="secondary" size="small">{t('模型 ID 创建后只读，新服务初始为「已停服」。', 'Model IDs become read-only after creation. New services start stopped.')}</Text>
            <Table aria-labelledby={formId + '-drafts'} rowKey="sourceId" dataSource={selected} pagination={false} scroll={reviewScroll} columns={[
              { title: '模型服务名称', width: 165, render: (_, row) => editableCell(row, 'name', '模型服务名称', 120) },
              { title: '模型 ID', width: 180, render: (_, row) => editableCell(row, 'callId', '模型 ID', 128) },
              { title: '模型类型', width: 130, render: (_, row) => t(modelTypeLabel(row.type) || '—') },
              { title: '备注', width: 125, render: (_, row) => editableCell(row, 'note', '备注', 240) },
              { title: '服务描述', width: 170, render: (_, row) => <TextArea className="batch-service-description"
                aria-label={fieldLabel(row, '服务描述')} value={row.description} maxLength={SERVICE_DESCRIPTION_LIMIT}
                rows={2} disabled={locked} onChange={value => editRow(row, 'description', value)}/> },
              { title: sourceLabel, width: 185, render: (_, row) => identity(row.displayName, row.upstreamModelId) },
              { title: t('检查结果', 'Check Result'), width: 95, render: (_, row) => {
                const issue = issues.get(row.sourceId);
                return issue?.field === 'source' ? <Text type="danger">{t(issue.message)}</Text> :
                  <AdminStatus value={issue ? '待处理' : '可创建'}/>;
              } },
              { title: '操作', width: 60, render: (_, row) => <Button theme="borderless" disabled={locked}
                aria-label={t('移出') + ' ' + row.displayName}
                onClick={() => changeSelection([{ id: row.sourceId }], false)}>{t('移出')}</Button> },
            ]}/>
          </> : <p className="batch-service-empty">{t('勾选上游模型后，服务列表会出现在这里。', 'Select upstream models to populate the service list.')}</p>}
        </section>
        {tooMany && <div id={formId + '-limit'} tabIndex={-1}><Notice error>{t('每批最多创建 {count} 个模型服务', 'Create up to {count} model services per batch').replace('{count}', MAX_BATCH_MODEL_SERVICES)}</Notice></div>}
        {error && <Notice error>{error}</Notice>}
      </>}
    </form>
  </AdminModal>;
}
