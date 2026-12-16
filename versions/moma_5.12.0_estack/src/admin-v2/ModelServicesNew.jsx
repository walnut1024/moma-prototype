import { displayLabel } from '../display-label.mjs';
import { modelServiceDisplayId } from '../model-identities.mjs';
import { MODEL_TASK_LABELS, MODEL_TYPE_LABELS } from '../model-types.mjs';
import { modelServiceExamples } from './model-service-samples.mjs';
import { channelEnglish, useChannelText } from './channel-language';
import { API_FORMATS } from './api-formats.js';
import { callLogFieldHelp } from '../components/call-log-field-help';
import TableFieldHelp from '../components/TableFieldHelp';
import { Fragment, lazy, Suspense, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Info, Paperclip, Pencil, Shuffle } from 'lucide-react';
import Descriptions from './AdminDescriptions';
import { AdminModal, AdminSideSheet } from './AdminOverlay';
import { Banner, Button, Card, CheckboxGroup, Empty, Input, InputNumber, RadioGroup, Radio, Select, Space, Tabs, Tag, TextArea, Toast, Tooltip, Typography } from './xa24/HaloUI.jsx';
import { IconPlus, IconSearch } from './xa24/HaloIcons.jsx';
import { resourceId } from '../resource-id.mjs';
import { approvalSubmissionHandled, cloudAdminRequest } from './admin-client.mjs';
import ModelModuleHeading from './ModelModuleHeading';
import ModelVersionAliases from './ModelVersionAliases';
import serviceArtwork from './xa27-artwork/xaModelServices.png';
import FailoverFields from './FailoverFields';
import { failoverError, failoverValues, globalPolicyDefaults } from './global-routing-parameters.mjs';
import AdminStatus from './AdminStatus';
import Table from './AdminTable';
import { Choice, CopyId, Field, FieldLabel, Modal, Notice } from './ServiceUI';
import { displayTime } from './model-management';
import { channelListType, connectionDirectoryRows, connectionPickerLabel } from './channel-connection-directory';
import { connectionDisplayName, connectionExamplesFor } from './inference-connection-example.mjs';
import { supplierDirectory } from './moma-provider';
import { workbenchProtocolLabel } from './workbench-protocol';
import {
  compatibleServiceProtocols, declaredServiceProtocols, modelServiceProtocolIssue, previousProviderFormats,
  serviceEndpointOption, serviceEndpointPath, serviceEndpoints, serviceGatewayBase, serviceProtocolCoverage, serviceProtocolOptions,
} from './model-service-protocols';
import { channelFingerprint } from './provider-channels';
import { registeredServiceUpstreams } from './service-model-mappings';
import { pages } from './navigation.mjs';
import { DEFAULT_ROUTING_STRATEGY, ROUTING_STRATEGIES } from './service-routing-strategies.mjs';
import {
  channelSetupIssue, contextRoutingEnabled, groupWeights, preferredServiceChannels, readNewServices, SERVICE_DESCRIPTION_LIMIT,
  MAX_GROUP_UPSTREAM_MODELS, MAX_SERVICE_PRIORITY_GROUPS, GROUP_UPSTREAM_MODEL_LIMIT, MODEL_ID_LABEL, MODEL_ID_LOCKED,
  MODEL_SERVICE_TYPES, modelServiceType, SERVICE_PRIORITY_GROUP_LIMIT, serviceStatus,
  serviceChannelShares, serviceFormIssues, servicePriorityGroups, simulatedServiceChannels, validContextLength,
} from './model-services-new';
import './model-services-new.css';

const pageHref = '#/admin-2/listing-new';
const pageTitle = pages['listing-new'].label;
const ModelServiceBatchCreate = lazy(() => import('./ModelServiceBatchCreate'));
const { Text } = Typography;
const tabs = [['basic', '基本信息', Info], ['channels', '关联上游模型', Paperclip], ['failover', '故障转移策略', Shuffle]];
const priorityHelp = <>
  <div><strong>组间顺序</strong>　数值越小，优先级越高。优先使用当前请求可用的最高优先级组；该组没有可用上游模型，或调用失败且满足故障转移条件时，再尝试下一组。</div>
  <div><strong>组内选择</strong>　同组上游模型按当前路由策略选择。使用「加权随机」时，按可用上游模型的权重比例分配请求。</div>
</>;
const endpointLabel = '接口端点';
const supportedEndpointsLabel = '支持的接口端点';
const supportedEndpointsHelp = '平台用户调用本模型服务时使用的 API 请求路径。关联上游模型时，只显示支持至少一个已选端点的模型。';
const editEndpointsHelp = '接口端点须与关联上游模型匹配。服务中每个勾选端点均需有可用的上游模型。';
const defaultEndpointByTask = {
  text: 'openai',
  multimodal: 'openai',
  image: 'images',
  video: 'openai-video',
  audio: 'transcription',
  embedding: 'openai-embeddings',
  rerank: 'cohere-rerank-v1',
};
const blank = { name: '', callId: '', type: 'text', protocols: [defaultEndpointByTask.text], note: '', description: '' };
const typeOptions = Object.entries(MODEL_TASK_LABELS).map(([value, label]) => ({ value, label }));
const protocolLabel = '对外协议';
const protocolMismatch = '上游模型与服务对外协议或模型类型不匹配';
const protocolCoverageIssue = '请为每种对外协议关联并启用测试通过的上游模型';
const pagination = { pageSize: 20, showSizeChanger: true, pageSizeOpts: [10, 20, 50, 100] };
const fixedTableColumnsQuery = '(min-width: 840px)';
const typeLabel = type => MODEL_SERVICE_TYPES[modelServiceType(type)]?.[0] || '—';
const detailHref = (id, tab) => pageHref + '?' + new URLSearchParams({ service: id, ...(tab !== 'basic' && { tab }) });
const searchMatches = (query, ...fields) => fields.join(' ').toLowerCase().includes(query.trim().toLowerCase());
const sourceFingerprint = source => source.simulated ? source.id : channelFingerprint(source);
const shareFormat = new Intl.NumberFormat('zh-CN', { style: 'percent', maximumFractionDigits: 1 });
const contextLabel = '上游模型上下文长度（Token）';
const weightHelp = '仅在「加权随机」策略下生效，用于在同优先级的可用上游模型之间分配请求。';
const defaultChannelWeight = 100;
const numericValue = value => value === '' || value == null ? null : Number(value);

const validWeight = value => Number.isSafeInteger(value) && value > 0;

function channelKey(row) {
  return row.simulated ? row.id : JSON.stringify([row.provider.id, row.endpointId || row.endpoint.id]);
}

function ServiceProtocolList({ options }) {
  const t = useChannelText();
  return <div className="new-service-protocols">{options.map(option =>
    <span key={option.id}>{serviceEndpointOption(option, t === channelEnglish)}</span>)}</div>;
}

function BatchChannelFields({ state, service, candidates, linked, values, change, remainingSlots }) {
  const t = useChannelText();
  const connections = useMemo(() => {
    const providers = supplierDirectory(state).filter(row => !row.deletedAt);
    return connectionDirectoryRows(state, providers).map(row => ({
      value: channelKey(row),
      label: connectionPickerLabel(row),
      format: workbenchProtocolLabel(channelListType(row)),
    }));
  }, [state]);
  const examples = connectionExamplesFor(state.endpoints).map(row => ({
    value: row.id, label: connectionPickerLabel(row), format: workbenchProtocolLabel(channelListType(row)), disabled: true,
  }));
  const options = [...connections, ...examples, ...candidates.filter(row => row.simulated).map(row => ({
    value: channelKey(row), label: t(row.name) + ' - ' + t('模拟连接'), format: '未配置接口格式',
  }))];
  const formats = [...new Set([
    ...API_FORMATS.map(format => format.name),
    ...options.map(row => row.format),
  ])];
  const selectedFormats = values.formats;
  const declaredProtocols = declaredServiceProtocols(service.protocols);
  const compatibleConnections = new Set(candidates.map(channelKey));
  const availableConnections = service.protocols
    ? options.filter(row => compatibleConnections.has(row.value))
    : options.filter(row => selectedFormats.includes(row.format));
  const connectionPrompt = availableConnections.length ? '选择连接'
    : service.protocols ? '暂无匹配服务对外协议的连接' : selectedFormats.length ? '所选接口格式下暂无连接' : '请选择接口格式';
  const models = candidates.filter(row => values.connections.includes(channelKey(row)));
  const reason = row => linked.some(link => link.channelId === row.id) ? '已关联' : row.reason;
  function selectionFor(connections) {
    const ids = values.ids.filter(id => models.some(row => row.id === id && connections.includes(channelKey(row))));
    return { connections, ids };
  }
  function changeFormats(formats) {
    const allowed = options.filter(row => formats.includes(row.format)).map(row => row.value);
    change({ formats, ...selectionFor(values.connections.filter(id => allowed.includes(id))) });
  }
  return <>
    {service.protocols ? <Field label={protocolLabel}>
      <ServiceProtocolList options={declaredProtocols}/>
    </Field> : <Field label={t('接口格式')} required><Select multiple filter aria-label={t('接口格式')}
      placeholder={t('选择接口格式（可多选）')} style={{ width: '100%' }}
      optionList={formats.map(format => ({ value: format, label: t(format) }))} value={selectedFormats} onChange={changeFormats}/></Field>}
    <Field label={t('连接')} required><Select multiple filter aria-label={t('选择连接')} disabled={!availableConnections.length}
      placeholder={t(connectionPrompt)} emptyContent={t('没有匹配的连接')}
      optionList={availableConnections.map(row => ({ value: row.value, label: row.label + ' - ' + t(row.format), disabled: row.disabled }))}
      value={values.connections} style={{ width: '100%' }}
      onChange={connections => change(selectionFor(connections))}/></Field>
    <Table className="new-service-association-table" rowKey="id" dataSource={models} pagination={false}
      scroll={{ x: 'max(100%, 560px)', y: 'min(320px, 40dvh)' }}
      empty={t(!availableConnections.length ? connectionPrompt : values.connections.length ? '所选连接下没有匹配的上游模型' : '请先选择连接')}
      rowSelection={{ selectedRowKeys: values.ids, getCheckboxProps: row => ({ disabled: Boolean(reason(row)) }),
        onChange: ids => change({ ids: ids.filter(id => models.some(row => row.id === id && !reason(row))) }) }}
      columns={[
        { title: '连接', render: (_, row) => row.simulated ? row.name : connectionDisplayName(row.endpoint) },
        { title: '上游模型 ID', dataIndex: 'upstreamModelId' },
        ...(declaredProtocols.length > 1 ? [{ title: protocolLabel, render: (_, row) => {
          const matching = compatibleServiceProtocols(service, row);
          return declaredProtocols.filter(({ id }) => matching.includes(id)).map(({ name }) => name).join('、');
        } }] : []),
        { title: '状态', render: (_, row) => reason(row) || '可添加' },
      ]}/>
    <Text type="secondary">{t('本次已选 {count} / {remaining} 个', '{count} / {remaining} selected')
      .replace('{count}', values.ids.length).replace('{remaining}', remainingSlots)}</Text>
  </>;
}

function routingNumberColumn(label, dataIndex, width, help, muted = false) {
  return {
    title: <TableFieldHelp name={label} description={help} sortable/>,
    dataIndex, width,
    ...(muted && { render: value => <Text type="tertiary">{value ?? '—'}</Text> }),
    sorter: (a, b) => a[dataIndex] - b[dataIndex],
    onHeaderCell: ({ sortOrder }) => ({
      'aria-sort': { ascend: 'ascending', descend: 'descending' }[sortOrder] || 'none',
    }),
  };
}

function changedChannelSettings(saved, current) {
  try {
    const previous = JSON.parse(saved);
    const next = JSON.parse(sourceFingerprint(current));
    const labels = ['关联模型', '上游模型 ID', '连接配置', '接口格式或地址'];
    return labels.filter((_, index) => JSON.stringify(previous[index]) !== JSON.stringify(next[index])).join('、') || '接入配置';
  } catch {
    return '接入配置';
  }
}

function ChannelWeightFields({ rows, values, change, disabled, total, valid, weighted, adding = false }) {
  const t = useChannelText();
  const summaryId = useId();
  const draft = rows.filter(row => row.enabled && !row.reason).map(row => ({ ...row, weight: values[row.id] }));
  const shares = draft.every(row => validWeight(row.weight)) ? serviceChannelShares(draft) : new Map();
  const difference = 100 - total;
  return <section className="new-service-weight-fields">
    <div className="new-service-weight-heading">
      <h3>{t('组内权重', 'Group Weights')}</h3>
      {weighted && <Text id={summaryId} role="status" aria-live="polite" type={valid ? 'secondary' : 'warning'}>
        {t('权重合计', 'Weight Total')} {total} / 100{
          difference > 0 ? '，还差 ' + difference : difference < 0 ? '，超出 ' + -difference : !valid ? '，请输入正整数' : ''
        }
      </Text>}
    </div>
    <p>{t(weighted ? '组内权重须为正整数，合计为 100。' : weightHelp)}</p>
    <Table className="new-service-weight-table" rowKey="id" pagination={false} scroll={{ x: 'max(100%, 560px)', y: 'min(320px, 40dvh)' }} dataSource={rows}
      empty={t('本组暂无上游模型')}
      columns={[
        { title: '连接', width: 162, render: (_, row) => <Space vertical align="start" spacing={2}>
          <Text strong>{row.name}</Text><Text type="secondary">{row.provider}</Text>
          {adding && <Text type="secondary">{row.upstreamId}</Text>}
        </Space> },
        { title: '当前权重', dataIndex: 'weight', width: 86, align: 'right', render: (value, row) => row.newLink ? '—' : value },
        { title: '新权重', width: 120, align: 'right', render: (_, row) => {
          const invalid = !validWeight(values[row.id]);
          return <InputNumber size="small" step={1} hideButtons disabled={disabled}
            value={values[row.id] ?? ''} validateStatus={invalid ? 'error' : undefined} aria-invalid={invalid}
            aria-label={[row.provider, displayLabel(row.name, adding ? row.upstreamId : '', t === channelEnglish), t('新权重', 'New weight')].join(' / ')}
            aria-describedby={weighted ? summaryId : undefined} onChange={value => change({ [row.id]: numericValue(value) })}/>;
        } },
        { title: '组内分流（预览）', width: 140, align: 'right', render: (_, row) =>
          row.reason ? '不可用' : !row.enabled ? '已停用' : shares.has(row.id) ? shareFormat.format(shares.get(row.id)) : '—' },
      ]}/>
  </section>;
}

function GroupPriorityField({ value, onChange, hint }) {
  return <Field label={<TableFieldHelp name="组优先级" description={priorityHelp}/>} hint={hint} required>
    <Input aria-label="组优先级" inputMode="numeric" pattern="[0-9]*" placeholder="请输入非负整数"
      value={value == null ? '' : String(value)} onChange={text => {
        if (text === '') onChange(null);
        else if (/^[0-9]+$/.test(text) && Number.isSafeInteger(Number(text))) onChange(Number(text));
      }}/>
  </Field>;
}

function NumberField({ label, value, onChange, min = 0, disabled = false }) {
  return <Field label={label} required={!disabled}><InputNumber min={min} step={1} hideButtons disabled={disabled}
    value={value ?? ''} aria-label={label}
    onChange={next => onChange(numericValue(next))}/></Field>;
}

function ServiceEndpoint({ option, ellipsis = false, relative = false, showName = false }) {
  const t = useChannelText();
  const path = relative ? option.paths[0] : serviceEndpointPath(option);
  const value = option.supported ? <CopyId label={endpointLabel} value={path} ellipsis={ellipsis}/> : path;
  return <>
    {showName && <>{option.name}{t('（', ' (')}</>}
    {value}
    {showName && t('）', ')')}
    {!option.supported && <Text type="tertiary"> {t('未配置', 'Not configured')}</Text>}
  </>;
}

function serviceIdentityFields(service, t) {
  return [
    ['模型服务 ID', <CopyId label="模型服务 ID" value={modelServiceDisplayId(service.id)}/>],
    [MODEL_ID_LABEL, <CopyId label={MODEL_ID_LABEL} value={service.callId}/>],
    ['模型类型', t(MODEL_TASK_LABELS[service.type] || typeLabel(service.type))],
  ];
}

function BasicInformation({ service, sources, baseUrl }) {
  const t = useChannelText();
  const [serviceId, modelId, modelType] = serviceIdentityFields(service, t);
  const endpoints = serviceEndpoints(service, sources);
  const previous = previousProviderFormats(service.protocols);
  const addresses = Map.groupBy(endpoints, option => serviceGatewayBase(baseUrl, option));
  const serviceAddresses = !baseUrl || !endpoints.length ? t('未配置', 'Not configured') : <div className="new-service-protocols">
    {[...addresses].map(([base, options]) => <div key={base}>
      {addresses.size > 1 && <div>{options.map(({ name }) => name).join('、')}</div>}
      <code className="new-service-address">{base}</code>
    </div>)}
  </div>;
  const endpointList = endpoints.length ? <div className="new-service-protocols">
    {endpoints.map(option => <div key={option.id}>
      <span className="new-service-endpoint-chip"><ServiceEndpoint option={option} showName={endpoints.length > 1} relative={!!baseUrl}/></span>
    </div>)}
  </div> : '—';
  const details = [
    serviceId, modelId,
    ['服务地址', serviceAddresses],
    [endpointLabel, endpointList],
    ['服务状态', <span className="new-service-status-chip"><AdminStatus value={serviceStatus(service)} label={t(serviceStatus(service))}/></span>],
    ['创建人', service.createdBy],
    ['创建时间', displayTime(service.createdAt)],
    modelType,
    ...(endpoints.length ? [[protocolLabel, <Space wrap>{endpoints.map(({ id, name }) => <Tag key={id}>{name}</Tag>)}</Space>]] : []),
    ...(previous.length ? [[t('原接口格式', 'Previous API format'), previous.map(format => format.name).join('、')]] : []),
    ['标签', service.tags],
    ['备注', service.note],
    ['服务描述', service.description],
  ];
  return <Descriptions className="new-service-information" align="left" size="small"
    style={{ gridTemplateColumns: 'var(--new-service-information-columns, minmax(0, 1fr))', gap: '16px 24px' }}
    data={details.map(([key, value]) => ({
      key, value: value || '—',
      className: key === '备注' || key === '服务描述' ? 'new-service-wide-field' : undefined,
      style: { gridTemplateColumns: 'minmax(0, 1fr)', gap: 4 },
    }))}/>;
}

function ChannelModels({ service, rows, canEdit, open, fixedActions }) {
  const t = useChannelText();
  const declared = declaredServiceProtocols(service.protocols);
  const previous = previousProviderFormats(service.protocols);
  const needsProtocol = previous.length > 0 && !declared.length;
  const [input, setInput] = useState('');
  const [status, setStatus] = useState('all');
  const [tokens, setTokens] = useState(null);
  const contextEnabled = contextRoutingEnabled(service);
  const strategy = service.routingStrategy ?? DEFAULT_ROUTING_STRATEGY;
  const weighted = strategy === DEFAULT_ROUTING_STRATEGY;
  const shares = contextEnabled && weighted ? serviceChannelShares(rows, tokens) : null;
  const preview = contextEnabled && (shares
    ? rows.filter(row => shares.has(row.id)).map(row => row.name + ' ' + shareFormat.format(shares.get(row.id)))
    : preferredServiceChannels(rows, tokens).map(row => row.name));
  const filtered = rows.filter(row => searchMatches(input, row.provider, row.name, row.upstreamId)
    && (status === 'all' || status === (row.enabled ? 'enabled' : 'disabled')));
  const priorities = servicePriorityGroups(service);
  const matchingGroups = Map.groupBy(filtered, row => row.priority);
  const visibleGroups = !input.trim() && status === 'all' ? priorities : priorities.filter(priority => matchingGroups.has(priority));
  const columns = [
    { title: t('上游模型 / 服务商'), width: 148, render: (_, row) => <div className="new-service-cell"><Text strong>{row.name}</Text><Text type="tertiary">{row.provider}</Text></div> },
    { title: '上游模型 ID', width: 220, render: (_, row) => <CopyId label="上游模型 ID" value={row.upstreamId}/> },
    { title: '模型类型', width: 96, render: (_, row) => <Tag color="blue">{typeLabel(row.type || (row.simulated && service.type))}</Tag> },
    { title: t('关联上游模型状态'), width: 132, render: (_, row) => <div className="new-service-cell"><AdminStatus value={row.enabled ? '已启用' : '已停用'}/>{row.reason && <Text type="tertiary">{row.reason}</Text>}</div> },
    routingNumberColumn('权重', 'weight', 80, weightHelp, !weighted),
    { title: '操作', fixed: fixedActions ? 'right' : undefined, width: 172, render: (_, row) => <Space className="new-service-channel-actions" spacing={4} wrap>
      {row.needsReview && <Button size="small" theme="borderless" disabled={!canEdit} onClick={() => open('channel', row)}>核对连接配置</Button>}
      <Button size="small" theme="borderless" disabled={!canEdit || !row.enabled && Boolean(row.reason)}
        onClick={() => open(row.enabled ? 'stopChannel' : 'startChannel', row)}>{row.enabled ? '停用' : '启用'}</Button>
      <Button size="small" theme="borderless" type="danger" disabled={!canEdit} onClick={() => open('removeChannel', row)}>{t("移除")}</Button>
    </Space> },
  ];
  return <>
    <dl className="new-service-routing-summary">
      <div>
        <dt>{t('路由策略')}</dt>
        <dd>{t(ROUTING_STRATEGIES[strategy].label)}{t('（继承全局）', ' (Inherited from Global)')}</dd>
      </div>
      <div>
        <dt>{t(MODEL_ID_LABEL)}</dt>
        <dd><CopyId label={MODEL_ID_LABEL} value={service.callId}/></dd>
      </div>
      {!!declared.length && <div>
        <dt>{t(protocolLabel)}</dt>
        <dd><ServiceProtocolList options={declared}/></dd>
      </div>}
      {!!previous.length && <div>
        <dt>{t('原接口格式', 'Previous API format')}</dt>
        <dd>{previous.map(format => format.name).join('、')}</dd>
      </div>}
    </dl>
    {needsProtocol && <Text type="secondary">{t('请先编辑模型服务，选择对外协议。', 'Edit the service and select a public API protocol first.')}</Text>}
    <div className="xa24-toolbar new-service-detail-toolbar">
      <div className="new-service-list-filters">
        <Input className="new-service-list-search" prefix={<IconSearch aria-hidden="true"/>} value={input} onChange={setInput}
          showClear aria-label={t('搜索关联上游模型', 'Search Linked Provider Models')} placeholder={t('搜索连接或上游模型', 'Search Connection or Provider Model')}/>
        <Choice label={t('关联上游模型状态')} className="new-service-list-status" translateOptions
          options={[['all', '全部状态'], ['enabled', '已启用'], ['disabled', '已停用']]} value={status} onChange={setStatus}/>
      </div>
      <Space className="new-service-list-create" wrap>
        <Text type="secondary">{t('优先级组', 'Priority Groups')} {priorities.length} / {MAX_SERVICE_PRIORITY_GROUPS}</Text>
        <span title={priorities.length >= MAX_SERVICE_PRIORITY_GROUPS ? SERVICE_PRIORITY_GROUP_LIMIT : undefined}
          tabIndex={priorities.length >= MAX_SERVICE_PRIORITY_GROUPS ? 0 : undefined}>
          <Button disabled={!canEdit || priorities.length >= MAX_SERVICE_PRIORITY_GROUPS} theme="solid" icon={<IconPlus/>}
            onClick={() => open('newGroup', { priority: Math.max(-1, ...priorities) + 1 })}>{t('添加优先级组', 'Add Priority Group')}</Button>
        </span>
      </Space>
    </div>
    <div className="new-service-priority-groups">{visibleGroups.map(priority => {
      const matches = matchingGroups.get(priority) || [];
      const group = rows.filter(row => row.priority === priority);
      const total = group.reduce((sum, row) => sum + row.weight, 0);
      return <section key={priority} className="new-service-priority-group">
        <div className="xa24-toolbar new-service-detail-toolbar new-service-group-toolbar">
          <Space wrap spacing={16}>
            <h3 className="new-service-group-title">{t('优先级', 'Priority')} {priority}</h3>
            <div className="new-service-group-meta">
              <span>{t('上游模型', 'Provider Models')} {group.length} / {MAX_GROUP_UPSTREAM_MODELS}</span>
              {weighted && group.length > 0 && <span>{t('权重合计', 'Weight Total')} {total}</span>}
            </div>
          </Space>
          <Space wrap><Button disabled={!canEdit} onClick={() => open('weights', {
            priority, originalPriority: priority, ...Object.fromEntries(group.map(row => [row.id, row.weight]))
          })}>配置优先级与权重</Button>
          <span title={group.length >= MAX_GROUP_UPSTREAM_MODELS ? GROUP_UPSTREAM_MODEL_LIMIT : undefined}
            tabIndex={group.length >= MAX_GROUP_UPSTREAM_MODELS ? 0 : undefined}>
            <Button disabled={!canEdit || needsProtocol || group.length >= MAX_GROUP_UPSTREAM_MODELS} onClick={() => open('addChannels', {
              ids: [], connections: [], formats: [], priority
            })}>{t('关联上游模型', 'Link Provider Models')}</Button>
          </span>
          <span title={group.length ? t('请先移除组内的关联上游模型。', 'Remove the linked provider models from this group first.') : undefined}
            tabIndex={group.length ? 0 : undefined}>
            <Button disabled={!canEdit || group.length > 0}
              onClick={() => open('removeGroup', { priority })}>{t('移除优先级组', 'Remove Priority Group')}</Button>
          </span></Space>
        </div>
        {group.length > 0 && <Table columns={columns} dataSource={matches} rowKey="id"
          scroll={{ x: columns.reduce((width, column) => width + column.width, 0) }}
          pagination={matches.length > pagination.pageSize ? pagination : false}/>}
      </section>;
    })}</div>
    {!visibleGroups.length && <Empty description={t(priorities.length ? '暂无匹配的上游模型' : '暂无优先级组，可点击添加优先级组。')}/>}
    {preview && <div className="xa24-toolbar new-service-route-preview">
      <InputNumber min={1} step={1} hideButtons value={tokens ?? ''} aria-label="预览请求 Token 数"
        placeholder={weighted ? '输入 Token 数预览分流' : '输入 Token 数预览候选上游模型'} onChange={value => {
          const count = numericValue(value);
          setTokens(validContextLength(count) ? count : null);
        }}/>
      <Text type="secondary" aria-live="polite">{preview.join('、') || '没有符合条件的上游模型'}</Text>
    </div>}
  </>;
}

async function submitServiceCommand(body, operationId) {
  try {
    return await cloudAdminRequest('/model-services-new', { method: 'POST', body, operationId });
  } catch (issue) {
    if (issue.status && issue.status < 500) throw issue;
    return cloudAdminRequest('/operations/' + operationId).catch(() => { throw issue; });
  }
}

function sortServiceRows(rows) {
  return rows.sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt) || left.id.localeCompare(right.id));
}

function loadLocalServices() {
  try { return { rows: readNewServices(localStorage), error: '' }; }
  catch (error) { return { rows: [], error: error.message }; }
}

export default function ModelServicesNew({ state, params, dirtyRef, sourceConflict, reloadWorkspace, onServiceBreadcrumb }) {
  const t = useChannelText();
  const [data, setData] = useState({ rows: [], deletedIds: [], error: '', loading: true });
  const [legacy] = useState(loadLocalServices);
  const [saving, setSaving] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const pending = useRef(false);
  const batchAttempt = useRef(null);
  useEffect(() => {
    const request = new AbortController();
    cloudAdminRequest('/model-services-new', { signal: request.signal })
      .then(result => { if (!request.signal.aborted) setData({ ...result, error: '', loading: false }); })
      .catch(issue => {
        if (!request.signal.aborted) setData(current => ({ ...current, loading: false, error: issue.message }));
      });
    return () => request.abort();
  }, [attempt]);
  const reload = () => {
    setData(current => ({ ...current, loading: true, error: '' }));
    setAttempt(current => current + 1);
  };
  const importable = legacy.rows.filter(row => !data.rows.some(current => current.id === row.id) && !data.deletedIds.includes(row.id));
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [batchIds, setBatchIds] = useState(null);
  const [fixedTableColumns, setFixedTableColumns] = useState(() => matchMedia(fixedTableColumnsQuery).matches);
  useEffect(() => {
    const media = matchMedia(fixedTableColumnsQuery);
    const update = () => setFixedTableColumns(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  const [editState, setEditState] = useState(null);
  const formId = useId();
  const opener = useRef(null);
  const serviceId = params.get('service');
  if (editState && (editState.serviceId !== serviceId || (editState.kind === 'failover' && params.get('tab') !== 'failover'))) setEditState(null);
  const service = data.rows.find(row => row.id === serviceId);
  const examples = modelServiceExamples(data, importable);
  const example = serviceId && !service ? examples.find(row => row.id === serviceId) : null;
  const detailName = service?.name || (example ? displayLabel(example.name, t('样例', 'Example'), t === channelEnglish) : '');
  useLayoutEffect(() => {
    if (!detailName) return;
    onServiceBreadcrumb({ id: serviceId, name: detailName });
    return () => onServiceBreadcrumb(null);
  }, [onServiceBreadcrumb, serviceId, detailName]);
  const listRows = [...data.rows, ...examples];
  const defaults = data.defaults ?? globalPolicyDefaults;
  const routingStrategy = defaults.strategy;
  const failover = service?.failoverCustom ? service.failover : failoverValues(defaults);
  const weighted = routingStrategy === DEFAULT_ROUTING_STRATEGY;
  const requestedTab = params.get('tab');
  const listTab = requestedTab === 'aliases' ? 'aliases' : 'services';
  const activeTab = requestedTab === 'strategy' ? 'channels' : tabs.some(([id]) => id === requestedTab) ? requestedTab : 'basic';
  useEffect(() => {
    if (serviceId && requestedTab === 'strategy') location.replace(detailHref(serviceId, 'channels'));
  }, [requestedTab, serviceId]);
  const dialog = editState?.serviceId === serviceId ? editState : null;
  const { kind, values } = dialog || {};
  const serviceForm = kind === 'create' || kind === 'edit';
  const protocolOptions = serviceForm ? serviceProtocolOptions(values.type, values.initialProtocols) : [];
  const protocolsChanged = kind === 'edit' && (values.protocols.length !== values.initialProtocols.length
    || values.protocols.some(protocol => !values.initialProtocols.includes(protocol)));
  const protocolError = kind === 'create' || protocolsChanged
    ? modelServiceProtocolIssue(values.protocols, values.type, values.initialProtocols) : '';
  const writable = !sourceConflict && ['平台管理员', '运营人员'].includes(state.currentRole);
  const canEdit = !data.loading && !data.error && writable;
  const registeredChannels = useMemo(() => registeredServiceUpstreams(state), [state]);
  const simulatedChannels = service?.protocols ? [] : simulatedServiceChannels(service, registeredChannels);
  const candidates = [...registeredChannels, ...simulatedChannels];
  const candidatesById = new Map(candidates.map(channel => [channel.id, channel]));
  const matchesProtocol = (record, source) => !record.protocols || compatibleServiceProtocols(record, source).length > 0;
  const associationCandidates = service?.protocols ? candidates.filter(source => matchesProtocol(service, source)) : candidates;
  const usableRegisteredSources = record => record.channels.flatMap(row => {
    if (!row.enabled || row.simulated) return [];
    const source = candidatesById.get(row.channelId);
    return source && !source.simulated && !source.reason && matchesProtocol(record, source)
      && sourceFingerprint(source) === row.fingerprint ? [source] : [];
  });
  const channelGroups = Map.groupBy(service?.channels || [], row => row.priority);
  const normalizedWeights = Object.assign({}, ...Array.from(channelGroups.values(), group =>
    group.length <= 100 ? groupWeights(group) : {}));
  const channels = service?.channels.map(row => {
    const source = candidatesById.get(row.channelId);
    const incompatible = source && !matchesProtocol(service, source);
    const needsReview = Boolean(source && !source.reason && !incompatible && row.fingerprint !== sourceFingerprint(source));
    const reason = !source ? '上游模型已不可用' : incompatible ? protocolMismatch : source.reason || (needsReview ? '连接配置已变更，请重新核对' : '');
    return { ...row, type: source?.type, weight: normalizedWeights[row.id] ?? row.weight, reason, needsReview };
  }) || [];
  const dirty = Boolean(dialog?.dirty);
  useLayoutEffect(() => {
    dirtyRef.current = dirty;
    return () => { dirtyRef.current = false; };
  }, [dirty, dirtyRef]);
  const close = () => {
    dirtyRef.current = false;
    setEditState(null);
    const button = opener.current;
    requestAnimationFrame(() => { if (button?.isConnected && document.activeElement === document.body) button.focus({ preventScroll: true }); });
  };
  const open = (kind, values = {}) => {
    if (!dialog) opener.current = document.activeElement;
    if (kind === 'batchCreate') batchAttempt.current = null;
    const checking = kind === 'unlist' || kind === 'remove';
    setEditState({ kind, values, serviceId, error: '', checking });
    if (checking) {
      const query = new URLSearchParams({ inspect: values.target });
      cloudAdminRequest('/model-services-new?' + query)
        .then(check => setEditState(current => current?.values === values ? { ...current, check, checking: false } : current))
        .catch(issue => setEditState(current => current?.values === values ? { ...current, error: issue.message, checking: false } : current));
    }
  };
  const editService = row => {
    const protocols = (row.protocols ? declaredServiceProtocols(row.protocols) : serviceEndpoints(row, usableRegisteredSources(row)))
      .map(({ id }) => id);
    open('edit', { target: row.id, revision: row.revision, name: row.name, type: row.type, protocols, initialProtocols: protocols,
      note: row.note ?? '', description: row.description ?? '' });
  };
  const change = patch => setEditState(current => ({
    ...current, values: { ...current.values, ...patch }, error: '', dirty: true,
    ...(current.fieldErrors && { fieldErrors: Object.fromEntries(
      Object.entries(current.fieldErrors).filter(([field]) => !Object.hasOwn(patch, field)),
    ) }),
  }));
  const error = message => setEditState(current => ({ ...current, error: message }));
  const save = async (record, action = 'save', expectedSale) => {
    if (pending.current) return false;
    pending.current = true;
    setSaving(true);
    const operationId = resourceId('operation');
    const body = { action, id: record.id, revision: record.revision ?? 0, operationId,
      ...(expectedSale !== undefined && { expectedSale }),
      ...(action !== 'delete' && { row: record }) };
    try {
      const result = await submitServiceCommand(body, operationId);
      setData(current => {
        const rows = current.rows.filter(row => row.id !== result.id);
        if (result.row) rows.push(result.row);
        return { ...current, rows: sortServiceRows(rows), deletedIds: result.row ? current.deletedIds : [...current.deletedIds, result.id] };
      });
      close();
      Toast.success(action === 'import' ? '已导入' : action === 'delete' ? '已删除' : '已保存');
      return true;
    } catch (issue) {
      if (issue.approval) close();
      if (approvalSubmissionHandled(issue)) return false;
      throw issue;
    } finally {
      pending.current = false;
      setSaving(false);
    }
  };
  const saveBatch = async rows => {
    if (!canEdit || pending.current) return null;
    const signature = JSON.stringify(rows);
    if (batchAttempt.current?.signature !== signature) {
      batchAttempt.current = { signature, operationId: resourceId('operation') };
    }
    const { operationId } = batchAttempt.current;
    pending.current = true;
    setSaving(true);
    try {
      const result = await submitServiceCommand({ action: 'batchCreate', operationId, rows }, operationId);
      const createdIds = new Set(result.rows.map(row => row.id));
      setData(current => ({
        ...current, rows: sortServiceRows([...current.rows.filter(row => !createdIds.has(row.id)), ...result.rows]),
      }));
      batchAttempt.current = null;
      return result.rows;
    } catch (issue) {
      if (issue.status && issue.status < 500) batchAttempt.current = null;
      if (issue.approval) close();
      if (approvalSubmissionHandled(issue)) return null;
      if (issue.code === 'DUPLICATE_CALL_ID') {
        const latest = await cloudAdminRequest('/model-services-new').catch(() => null);
        if (latest) setData(current => ({ ...current, ...latest }));
      }
      if (issue.code === 'REVISION_CONFLICT') void reloadWorkspace();
      throw issue;
    } finally {
      pending.current = false;
      setSaving(false);
    }
  };
  const apply = async () => {
    if (!canEdit || !dialog || dialog.discard || pending.current) return;
    const { kind, values } = dialog;
    const record = values.target ? data.rows.find(row => row.id === values.target) : service;
    try {
      if (kind === 'import') { await save(values, 'import'); return; }
      if (kind === 'create' || kind === 'edit') {
        if (kind === 'edit' && !record) throw Error('未找到指定模型服务');
        if (kind === 'edit' && record.revision !== values.revision) throw Error('其他页面已更新模型服务，请载入最新配置');
        const fields = {
          name: values.name.trim(),
          callId: kind === 'create' ? values.callId.trim() : record.callId,
          note: values.note === record?.note ? record.note : values.note.trim(),
          description: values.description === record?.description ? record.description : values.description.trim(),
        };
        const fieldErrors = serviceFormIssues(fields, data.rows, record?.id);
        if (protocolError) fieldErrors.protocols = protocolError;
        if (Object.keys(fieldErrors).length) {
          setEditState(current => ({ ...current, error: '', fieldErrors }));
          return;
        }
        if (kind === 'create') {
          if (values.type && !Object.hasOwn(MODEL_SERVICE_TYPES, modelServiceType(values.type))) throw Error('请选择有效的模型类型');
          const initial = { ...fields, type: values.type || '', protocols: values.protocols, id: values.id, listed: false, channels: [], priorityGroups: [0] };
          if (await save(initial)) location.hash = detailHref(initial.id, 'channels');
        } else {
          await save({ ...record, ...fields, ...(protocolsChanged && { protocols: values.protocols }) });
        }
        return;
      }
      if (!record) throw Error('未找到指定模型服务');
      const next = { ...record };
      if (kind === 'list' || kind === 'unlist') {
        if (kind === 'unlist' && (dialog.check?.revision !== record.revision || dialog.check.stopIssue)) {
          throw Error(dialog.check?.stopIssue || '服务配置已变化，请重新检查');
        }
        if (kind === 'list') {
          if (previousProviderFormats(record.protocols).length) {
            throw Error(t('请先编辑模型服务，选择对外协议。', 'Edit the service and select a public API protocol first.'));
          }
          const sources = usableRegisteredSources(record);
          if (record.protocols && !serviceProtocolCoverage(record, sources)) throw Error(protocolCoverageIssue);
          if (!sources.length) throw Error('请先关联并启用测试通过的上游模型');
        }
        next.listed = kind === 'list';
      } else if (kind === 'failover') {
        if (values.custom && failoverError(values.policy)) throw Error(failoverError(values.policy));
        next.failoverCustom = values.custom;
        next.failover = values.custom ? values.policy : record.failover;
      } else if (kind === 'newGroup') {
        if (!Number.isSafeInteger(values.priority) || values.priority < 0) throw Error('优先级需为非负整数');
        const priorities = servicePriorityGroups(record);
        if (priorities.length >= MAX_SERVICE_PRIORITY_GROUPS) throw Error(SERVICE_PRIORITY_GROUP_LIMIT);
        if (priorities.includes(values.priority)) throw Error('该优先级已存在');
        next.priorityGroups = [...priorities, values.priority];
      } else if (kind === 'removeGroup') {
        if (groupRemovalBlocked) throw Error(t('该优先级组不存在或仍有成员，请重新核对。', 'Check again. The priority group is missing or still has members.'));
        next.priorityGroups = servicePriorityGroups(record).filter(priority => priority !== values.priority);
      } else if (kind === 'addChannels' || kind === 'channel') {
        const previous = service.channels.find(row => row.id === values.id);
        const ids = kind === 'channel' ? [values.channelId] : values.ids;
        if (!ids.length) throw Error('请选择上游模型');
        if (kind === 'addChannels' && associationGroupTooLarge) throw Error(GROUP_UPSTREAM_MODEL_LIMIT);
        if (kind === 'addChannels' && weighted && !associationWeightsValid) throw Error('组内权重须为正整数且合计为 100');
        if (kind === 'addChannels' && contextRoutingEnabled(service) && !validContextLength(values.context)) throw Error('请输入正整数的上下文长度');
        const links = ids.map(id => {
          const source = candidatesById.get(id);
          if (!source || source.reason) throw Error(source?.reason || '上游模型不可用');
          if (!matchesProtocol(service, source)) throw Error(protocolMismatch);
          if (service.channels.some(row => row.channelId === id && row.id !== values.id)) throw Error('该上游模型已关联');
          return {
            ...previous, id: previous?.id || resourceId('service-channel'), channelId: source.id,
            name: source.sourceName || source.name || source.endpoint.name, provider: source.provider.name,
            upstreamId: source.upstreamModelId, fingerprint: sourceFingerprint(source),
            simulated: Boolean(source.simulated), ...(!previous && values.context != null && { context: values.context }),
            priority: values.priority,
            weight: kind === 'addChannels' && weighted ? associationWeights[id] : previous?.weight ?? defaultChannelWeight,
            enabled: previous?.enabled ?? true,
          };
        });
        if (previous) next.channels = service.channels.map(row => row.id === previous.id ? links[0] : row);
        else {
          const existing = kind === 'addChannels' && weighted ? service.channels.map(row => row.priority === values.priority
            ? { ...row, weight: associationWeights[row.id] } : row) : service.channels;
          next.channels = [...existing, ...links];
        }
      } else if (kind === 'weights') {
        const group = service.channels.filter(row => row.priority === values.originalPriority);
        if (!Number.isSafeInteger(values.priority) || values.priority < 0) throw Error('优先级需为非负整数');
        if (values.priority !== values.originalPriority && servicePriorityGroups(record).includes(values.priority)) throw Error('该优先级已存在');
        if (group.length && weighted && (group.some(row => !validWeight(values[row.id])) || group.reduce((sum, row) => sum + values[row.id], 0) !== 100)) throw Error('组内权重须为正整数且合计为 100');
        next.priorityGroups = servicePriorityGroups(record).map(priority => priority === values.originalPriority ? values.priority : priority);
        next.channels = service.channels.map(row => row.priority === values.originalPriority
          ? { ...row, priority: values.priority, weight: weighted ? values[row.id] : row.weight } : row);
      } else if (['stopChannel', 'startChannel', 'removeChannel'].includes(kind)) {
        if (kind === 'startChannel' && channels.find(row => row.id === values.id)?.reason) throw Error('请先核对上游模型配置');
        next.channels = kind === 'removeChannel' ? service.channels.filter(row => row.id !== values.id)
          : service.channels.map(row => row.id === values.id ? { ...row, enabled: kind === 'startChannel' } : row);
        if (kind === 'startChannel') {
          const issue = channelSetupIssue(next);
          if (issue) throw Error(issue);
        }
        if (next.listed && !values.simulated && !next.channels.some(row => row.enabled && !row.simulated && !channels.find(channel => channel.id === row.id)?.reason)) {
          throw Error('服务中的模型服务至少需要一个可用的关联上游模型，请先停止服务');
        }
      } else if (kind === 'remove') {
        if (dialog.check?.revision !== record.revision || dialog.check.deleteIssue) {
          throw Error(dialog.check?.deleteIssue || '服务配置已变化，请重新检查');
        }
        if (await save(record, 'delete', dialog.check.archiveSale)) {
          location.hash = pageHref;
          void reloadWorkspace();
        }
        return;
      }
      if (kind === 'addChannels' || kind === 'removeChannel') {
        next.priorityGroups = servicePriorityGroups(record);
        if (kind === 'removeChannel' || !weighted) {
          const group = next.channels.filter(row => row.priority === values.priority).map(row => ({ ...row, weight: normalizedWeights[row.id] ?? row.weight }));
          if (group.length <= 100) {
            const weights = groupWeights(group);
            next.channels = next.channels.map(row => row.priority === values.priority ? { ...row, weight: weights[row.id] } : row);
          }
        }
      }
      if (await save(next, 'save', kind === 'unlist' ? dialog.check.sale : undefined)
        && (kind === 'list' || kind === 'unlist')) void reloadWorkspace();
    } catch (issue) {
      if (kind === 'create' && issue.code === 'DUPLICATE_CALL_ID') {
        setEditState(current => ({ ...current, error: '', fieldErrors: { callId: `${MODEL_ID_LABEL} 已存在` } }));
      } else error(issue.message);
    }
  };

  const endpointColumn = { title: endpointLabel, width: 264, render: (_, row) => {
    const endpoints = serviceEndpoints(row, row.example ? [] : usableRegisteredSources(row));
    const previous = previousProviderFormats(row.protocols);
    return endpoints.length || previous.length ? <div className="new-service-cell">
      {previous.map(option => <Text key={option.id} type="tertiary">{displayLabel(t('原接口格式', 'Previous API format'), option.name, t === channelEnglish)}</Text>)}
      {endpoints.map(option =>
      <Fragment key={option.id}>
        <span className="new-service-cell-meta">{option.name}</span>
        <ServiceEndpoint option={option} ellipsis/>
      </Fragment>)}</div> : '—';
  } };
  const typeColumn = {
    title: <TableFieldHelp name="模型类型" description={t('模型主要支持的任务类型。', 'The main task supported by the model.')}/>,
    width: 108, render: (_, row) => {
    const type = MODEL_SERVICE_TYPES[modelServiceType(row.type)];
    if (!type) return '—';
    return <Tooltip content={type[1]}><span tabIndex={0} aria-label={type.join('，')}>{t(type[0])}</span></Tooltip>;
  } };
  const columns = [
    { title: '模型服务名称 / 模型服务 ID', width: 246, fixed: fixedTableColumns ? 'left' : undefined, render: (_, row) => <div className="new-service-cell">
      <div className="new-service-name">
        <Text ellipsis title={row.name} link={{ href: detailHref(row.id, 'basic') }}>{row.name}</Text>
        <CopyId label="模型服务名称" value={row.name} displayValue="" copyAtStart/>
      </div>
      <span className="new-service-cell-meta"><CopyId label="模型服务 ID" value={modelServiceDisplayId(row.id)} ellipsis/></span>
    </div> },
    {
      title: <TableFieldHelp name={MODEL_ID_LABEL} description={callLogFieldHelp.callId}/>,
      width: 206, render: (_, row) => <CopyId label={MODEL_ID_LABEL} value={row.callId} ellipsis/>,
    },
    typeColumn, endpointColumn,
    { title: <TableFieldHelp name="服务状态" description="服务状态用于控制模型服务是否可在模型广场、项目授权和调用链路中使用。"/>,
      width: 132, render: (_, row) => <div className="new-service-cell">
        <span className="new-service-status-chip"><AdminStatus value={serviceStatus(row)} label={t(serviceStatus(row))}/></span>
        {!row.example && !usableRegisteredSources(row).length && <Text type={'tertiary'}>{t('无可用上游模型', 'No Available Provider Models')}</Text>}
      </div> },
    { title: t('创建人 / 时间', 'Creator / Created At'), width: 166, render: (_, row) => <div className="new-service-cell">
      <Text>{row.createdBy}</Text><Text className="new-service-time" type="tertiary">{displayTime(row.createdAt)}</Text>
    </div> },
    { title: '备注', dataIndex: 'note', width: 90, ellipsis: true, render: value => value || '—' },
    { title: '操作', width: 176, align: 'center', fixed: fixedTableColumns ? 'right' : undefined, className: 'admin-table-actions', render: (_, row) => {
      if (row.example) return '—';
      const toggle = <Button theme="borderless" disabled={!canEdit}
        onClick={() => open(row.listed ? 'unlist' : 'list', { target: row.id })}>{t(row.listed ? '停止服务' : '启动服务')}</Button>;
      const edit = <Button theme="borderless" disabled={!canEdit}
        onClick={() => editService(row)}>{t("编辑")}</Button>;
      return <Space className="new-service-list-row-actions" spacing={[12, 4]} wrap>
        {edit}{toggle}
        <Button theme="borderless" disabled={!canEdit || row.listed}
          onClick={() => open('remove', { target: row.id })}>{t("删除")}</Button>
      </Space>;
    } },
  ];

  const editingGroup = kind === 'weights' ? channels.filter(row => row.priority === values.originalPriority) : [];
  const draftTotal = editingGroup.reduce((sum, row) => sum + (values[row.id] || 0), 0);
  const weightsValid = draftTotal === 100 && editingGroup.every(row => validWeight(values[row.id]));
  const associating = kind === 'addChannels';
  const selectedSources = associating ? values.ids.map(id => candidatesById.get(id)).filter(Boolean) : [];
  const existingGroup = associating ? channels.filter(row => row.priority === values.priority) : [];
  const associationGroupTooLarge = associating && existingGroup.length + values.ids.length > MAX_GROUP_UPSTREAM_MODELS;
  const associationGroup = weighted && selectedSources.length ? [...existingGroup, ...selectedSources.map(source => ({
    id: source.id, name: source.sourceName || source.name || source.endpoint.name, provider: source.provider.name,
    upstreamId: source.upstreamModelId, priority: values.priority, weight: defaultChannelWeight,
    enabled: true, reason: source.reason, newLink: true,
  }))] : [];
  const associationWeights = associationGroup.length && !associationGroupTooLarge
    ? { ...groupWeights(associationGroup), ...values.weightEdits } : {};
  const associationTotal = associationGroup.reduce((sum, row) => sum + (associationWeights[row.id] || 0), 0);
  const associationWeightsValid = associationTotal === 100 && associationGroup.every(row => validWeight(associationWeights[row.id]));
  const associationBlocked = associating && (!values.ids.length || associationGroupTooLarge ||
    selectedSources.length !== values.ids.length || selectedSources.some(source => source.reason || !matchesProtocol(service, source)) ||
    (weighted && !associationWeightsValid));
  const fieldErrors = dialog?.fieldErrors;
  const endpointError = fieldErrors?.protocols;
  const endpointErrorId = formId + '-endpoints-error';
  const reviewSource = kind === 'channel' && values.id ? candidatesById.get(values.channelId) : null;
  const target = values?.target ? data.rows.find(row => row.id === values.target) : service;
  const previousFormats = kind === 'edit' ? previousProviderFormats(target?.protocols) : [];
  const nameDraft = serviceForm ? values.name.trim() : '';
  const duplicateName = nameDraft && data.rows.some(row => row.id !== target?.id && row.name.trim() === nameDraft);
  const groupMembers = kind === 'removeGroup' ? target?.channels.filter(row => row.priority === values.priority).length : 0;
  const groupRemovalBlocked = kind === 'removeGroup' && (!target || !servicePriorityGroups(target).includes(values.priority) || groupMembers > 0);
  const requiresCheck = kind === 'unlist' || kind === 'remove';
  const checkIssue = kind === 'unlist' ? dialog?.check?.stopIssue : dialog?.check?.deleteIssue;
  const checkBlocked = requiresCheck && (!dialog.check || dialog.check.revision !== target?.revision || Boolean(checkIssue));
  const titles = {
    import: '导入浏览器记录', create: '新建模型服务', edit: t('编辑模型服务', 'Edit Model Service'), list: '启动服务', unlist: '停止服务',
    channel: '核对连接配置', newGroup: '添加优先级组',
    addChannels: t('关联上游模型（优先级 {priority}）', 'Link Provider Models (Priority {priority})').replace('{priority}', values?.priority),
    startChannel: '启用上游模型', stopChannel: '停用上游模型',
    removeChannel: '移除关联上游模型', removeGroup: t('移除优先级组', 'Remove Priority Group'),
    weights: t('配置优先级与权重（优先级 {priority}）', 'Configure Priority and Weights (Priority {priority})').replace('{priority}', values?.originalPriority),
    remove: '删除模型服务', failover: '配置故障转移策略',
  };
  const useEditorSheet = kind === 'weights' || kind === 'addChannels';
  const ServiceEditor = serviceForm ? AdminModal : useEditorSheet ? AdminSideSheet : Modal;
  const dismissEditor = () => {
    if (saving) return;
    if (dirty) setEditState(current => ({ ...current, discard: true }));
    else close();
  };
  const discardActions = dialog?.discard && <div key="discard" className="new-service-actions">
    <Text role="alert">{t('放弃本次未保存的修改？')}</Text>
    <Button onClick={() => setEditState(current => ({ ...current, discard: false }))}>{t('继续编辑')}</Button>
    <Button type="danger" onClick={close}>{t('放弃修改')}</Button>
  </div>;
  const serviceList = <>
    <div className="new-service-list-toolbar xa24-toolbar">
      <Space wrap spacing={[8, 8]} className="new-service-list-create">
        <Button theme="solid" icon={<IconPlus size={12}/>} disabled={!canEdit} onClick={() => open('create', { ...blank, id: resourceId('model-service') })}>{t("新建模型服务")}</Button>
        <Button disabled={!canEdit} onClick={() => open('batchCreate')}>{t('批量新建', 'Batch Create')}</Button>
        {batchIds && <Button aria-label={t('取消本批筛选', 'Clear Batch Filter')} onClick={() => setBatchIds(null)}>{t('本批新建', 'Created in Batch')} ×</Button>}
      </Space>
      <div className="new-service-list-filters">
        <Choice label="服务状态" className="new-service-list-status" value={statusFilter} translateOptions
          options={[[ '', '全部服务状态' ], [ '服务中', '服务中' ], [ '已停服', '已停服' ]]} onChange={setStatusFilter}/>
        <div className="new-service-list-search">
          <Input id={formId + '-search'} className="new-service-list-search-input" showClear aria-label={t("搜索模型服务")}
            placeholder={t('搜索模型服务名称、模型服务 ID 或模型 ID', 'Search service name, service ID, or model ID')} value={query} onChange={setQuery}/>
          <label htmlFor={formId + '-search'} className="new-service-list-search-icon" aria-hidden="true"><IconSearch size={16}/></label>
        </div>
      </div>
    </div>
    <Table className="new-service-list" columns={columns} loading={data.loading} dataSource={listRows.filter(row => (!batchIds || batchIds.has(row.id)) && searchMatches(query, row.name, row.id, row.callId) &&
      (!statusFilter || serviceStatus(row) === statusFilter))}
      rowKey="id" scroll={{ x: columns.reduce((width, column) => width + column.width, 0) }} pagination={pagination} empty={t("暂无匹配的模型服务")}/>
  </>;
  return <div className="admin-page-stack new-model-services">
    {data.error && serviceId && <Banner type="danger" closeIcon={null} description={<Space>{data.error}
      <Button onClick={reload}>重新加载</Button></Space>}/>}
    {!serviceId ? <>
      <ModelModuleHeading module="service" title={t(pageTitle)} className="xa24-entry-header" artwork={serviceArtwork}/>
      {listTab === 'services' && canEdit && importable.length > 0 && <Banner type="info" closeIcon={null} description={<Space wrap>
        <Text>检测到此浏览器保存的模型服务</Text>
        {importable.map(row => <Button key={row.id} size="small" onClick={() => open('import', row)}>{t("导入")}{row.name}</Button>)}
      </Space>}/>}
      {listTab === 'services' && legacy.error && <Banner type="warning" description={legacy.error} closeIcon={null}/>}
      <Card className="xa24-page-card">
        <Tabs aria-label={t('模型服务配置', 'Model Service Configuration')} activeKey={listTab} keepDOM={false}
          onChange={tab => { location.hash = tab === 'aliases' ? pageHref + '?tab=aliases' : pageHref; }}>
          <Tabs.TabPane itemKey="services" tab={t(pageTitle)}>
            {listTab === 'services' && <>
              {data.error && <Banner className="new-service-list-error" type="danger" closeIcon={null}
                description={<Space wrap>{data.error}<Button onClick={reload}>{t('重新加载', 'Reload')}</Button></Space>}/>}
              {serviceList}
            </>}
          </Tabs.TabPane>
          <Tabs.TabPane itemKey="aliases" tab={t('模型别名', 'Model Aliases')}>
            {listTab === 'aliases' && <ModelVersionAliases dirtyRef={dirtyRef} writable={writable} fixedActions={fixedTableColumns}/>}
          </Tabs.TabPane>
        </Tabs>
      </Card>
    </> : data.loading ? <Card>正在读取模型服务…</Card> : example ? <>
      <h1 className="sr-only">{detailName}</h1>
      <Card className="xa24-page-card new-service-detail-card"><BasicInformation service={example} sources={[]} baseUrl={data.baseUrl}/></Card>
    </> : service ? <>
      <h1 className="sr-only">{detailName}</h1>
      <Card className="xa24-page-card new-service-detail-card">
        <Tabs aria-label={t('模型服务详情', 'Model Service Details')} activeKey={activeTab} keepDOM={false}
          onChange={tab => { location.hash = detailHref(service.id, tab); }}>
          {tabs.map(([id, label, Icon]) => <Tabs.TabPane key={id} itemKey={id} tab={<span className="xa24-tab-label">
            <Icon className="xa24-outline-icon" size={16} aria-hidden="true"/>{t(label)}
          </span>}>
            {activeTab === id && <>
              <Space className="new-service-detail-actions" spacing={12} wrap>
                <Button theme="solid" icon={<Pencil size={14} aria-hidden="true"/>} disabled={!canEdit || Boolean(dialog)}
                  onClick={() => editService(service)}>{t('编辑信息')}</Button>
                <Button className="new-service-lifecycle-action" disabled={!canEdit || Boolean(dialog)}
                  onClick={() => open(service.listed ? 'unlist' : 'list', { target: service.id })}>
                  {t(service.listed ? '停止服务' : '启动服务')}
                </Button>
              </Space>
              {id === 'basic' && <BasicInformation service={service} sources={usableRegisteredSources(service)} baseUrl={data.baseUrl}/>}
              {id === 'channels' && <ChannelModels service={{ ...service, routingStrategy }} rows={channels} canEdit={canEdit}
                open={open} fixedActions={fixedTableColumns}/>}
              {id === 'failover' && <>
                <div className="xa24-toolbar new-service-detail-toolbar">
                  <Space wrap><Text strong>{t('策略来源', 'Policy Source')}</Text>{kind === 'failover'
                    ? <RadioGroup aria-label={t('策略来源', 'Policy Source')} disabled={saving || !canEdit} value={values.custom ? 'custom' : 'global'}
                        onChange={event => change({ custom: event.target.value === 'custom' })}>
                        <Radio value="global">{t('继承全局', 'Inherit Global Policy')}</Radio><Radio value="custom">{t('自定义', 'Custom')}</Radio>
                      </RadioGroup>
                    : <Tag>{service.failoverCustom ? t('自定义', 'Custom') : t('继承全局', 'Inherit Global Policy')}</Tag>}</Space>
                  {kind === 'failover' ? <Space>
                    <Button disabled={saving} onClick={close}>{t("取消")}</Button>
                    <Button theme="solid" disabled={!canEdit || !dirty} loading={saving} onClick={apply}>{t("保存")}</Button>
                  </Space> : <Button theme="solid" disabled={!canEdit} onClick={() => open('failover', { custom: !!service.failoverCustom,
                    policy: service.failover ?? failoverValues(defaults) })}>{t("编辑")}</Button>}
                </div>
                {kind === 'failover' && dialog.error && <Notice error>{dialog.error}</Notice>}
                {kind === 'failover' && dialog.error.includes('其他页面') && <Button onClick={() => { reload(); close(); }}>放弃本次修改并载入最新配置</Button>}
                <FailoverFields compactReadOnly values={kind === 'failover' ? (values.custom ? values.policy : defaults) : failover}
                  disabled={kind !== 'failover' || !values.custom || saving || !canEdit}
                  change={patch => change({ policy: { ...values.policy, ...patch } })}/>
              </>}
            </>}
          </Tabs.TabPane>)}
        </Tabs>
      </Card>
    </> : <Card><Empty description="未找到指定模型服务"><Button onClick={() => { location.hash = pageHref; }}>返回{pageTitle}</Button></Empty></Card>}
    {kind === 'batchCreate' && <Suspense fallback={null}>
      <ModelServiceBatchCreate state={state} sources={registeredChannels} services={data.rows} canEdit={canEdit}
        saving={saving} discardActions={discardActions} onCancel={dismissEditor}
        onDirty={batchDirty => setEditState(current => current?.kind !== 'batchCreate' || current.dirty === batchDirty
          ? current : { ...current, dirty: batchDirty })} onCreate={saveBatch} onView={rows => {
          setBatchIds(new Set(rows.map(row => row.id)));
          setQuery('');
          setStatusFilter('');
          close();
        }}/>
    </Suspense>}
    {dialog && !['failover', 'batchCreate'].includes(kind) && <ServiceEditor title={t(titles[kind])}
      {...(serviceForm ? { visible: true, centered: true, width: 'min(620px, calc(100vw - 32px))', className: 'new-service-editor', onCancel: dismissEditor }
        : useEditorSheet ? { visible: true, placement: 'right', width: `min(${kind === 'weights' ? 640 : 680}px, 100vw)`, onCancel: dismissEditor }
        : { onClose: dismissEditor })}
      maskClosable={false} footer={discardActions || <div key="submit" className="new-service-actions">
        <Button className={serviceForm ? 'new-service-editor-cancel' : undefined} disabled={saving} onClick={dismissEditor}>{t("取消")}</Button>
        <Button theme="solid" type={kind === 'removeGroup' || kind === 'remove' ? 'danger' : undefined}
          disabled={!canEdit || (kind === 'edit' && !dirty) || checkBlocked || associationBlocked || groupRemovalBlocked || ((kind === 'weights' || kind === 'newGroup') && !Number.isSafeInteger(values.priority)) || (kind === 'weights' && (!dirty || editingGroup.length > 0 && weighted && !weightsValid))} loading={saving} form={formId} htmlType="submit">{kind === 'removeGroup' ? t('确认移除', 'Remove Group') : t(
          kind === 'import' ? '确认导入' : kind === 'create' ? '创建模型服务' : kind === 'list' ? '确认启动' : kind === 'unlist' ? '确认停服'
            : kind === 'remove' ? '确认删除' : kind === 'channel' && values.id ? '确认更新关联' : kind === 'newGroup' ? '添加优先级组' : kind === 'addChannels' ? '确认关联' : '保存'
        )}</Button>
      </div>}>
      <form id={formId} className={serviceForm ? 'new-service-form new-service-basic' : 'new-service-form'}
        onSubmit={event => { event.preventDefault(); apply(); }}>
        {serviceForm && <>
          <Field label="模型服务名称" required error={fieldErrors?.name && t(fieldErrors.name, 'Enter a model service name.')}
            hint={duplicateName ? t('已有同名模型服务，请核对名称。', 'A model service already uses this name. Verify the name.') : undefined}>
            <Input aria-label={t("模型服务名称")} placeholder={kind === 'create' ? t('请输入模型服务名称', 'Enter model service name') : undefined}
              value={values.name} maxLength={120} showWordLimit onChange={value => change({ name: value })}/>
          </Field>
          {kind === 'edit' && target && serviceIdentityFields(target, t).map(([label, value]) =>
            <Field label={label} key={label} help={label === MODEL_ID_LABEL ? MODEL_ID_LOCKED : undefined}>
              <div className="new-service-readonly">{value}</div>
            </Field>)}
          {kind === 'create' && <Field label={MODEL_ID_LABEL} help="调用方在 API 请求的 model 字段填写此值。" required
            error={fieldErrors?.callId && t(fieldErrors.callId)}>
            <Input aria-label={t(MODEL_ID_LABEL)} value={values.callId} maxLength={128}
              placeholder={t('请输入模型 ID', 'Enter model ID')} onChange={value => change({ callId: value })}/>
          </Field>}
          {kind === 'create' && <Field label="模型类型" required>
            <Select value={values.type} optionList={[
              ...typeOptions.map(({ value, label }) => ({ value, label: t(label) })),
              { value: 'other', label: t(MODEL_TYPE_LABELS.other) + t('（暂无接口端点）'), disabled: true },
            ]}
              onChange={type => {
                if (type === values.type) return;
                const options = serviceProtocolOptions(type);
                const protocols = values.protocols.filter(id => options.some(option => option.id === id));
                change({ type, protocols: protocols.length ? protocols : [defaultEndpointByTask[type]] });
              }} style={{ width: '100%' }}/>
          </Field>}
          {!!previousFormats.length &&
            <Field label={t('原接口格式', 'Previous API format')} hint={t('选择对外协议后将替换原接口格式。', 'Selecting a client protocol replaces the previous API format.')}>
              <div className="new-service-readonly">{previousFormats.map(format => format.name).join('、')}</div>
            </Field>}
          <Field label={<FieldLabel name={supportedEndpointsLabel} description={kind === 'edit'
            ? t(editEndpointsHelp, 'Endpoints must match the linked upstream models. While the service is running, every selected endpoint needs an available upstream model.')
            : supportedEndpointsHelp}/>} required={protocolOptions.length > 0 && (!previousFormats.length || protocolsChanged)}
            error={endpointError ? <span id={endpointErrorId}>{values.protocols.length
              ? t(endpointError) : t('请至少勾选一个接口端点', 'Select at least one API endpoint.')}</span> : undefined}>
            {protocolOptions.length ? <CheckboxGroup className="new-service-endpoint-options" aria-label={t(supportedEndpointsLabel)} disabled={saving || !canEdit}
              aria-describedby={endpointError ? endpointErrorId : undefined} aria-invalid={Boolean(endpointError) || undefined}
              value={values.protocols} options={protocolOptions.map(option => ({
                value: option.id, label: serviceEndpointOption(option, t === channelEnglish),
                disabled: !values.protocols.includes(option.id) && Boolean(modelServiceProtocolIssue(
                  [...values.protocols, option.id], values.type, values.initialProtocols)),
              }))}
              onChange={protocols => change({ protocols })}/>
              : <Text type="tertiary">{t('该模型类型暂无可选接口端点', 'No API endpoints are available for this model type.')}</Text>}
          </Field>
          <Field label="备注"><Input aria-label={t("备注")} value={values.note} maxLength={240} showWordLimit
            placeholder={t('请输入备注', 'Enter a note')} onChange={value => change({ note: value })}/></Field>
          <Field label="服务描述" error={fieldErrors?.description && t(fieldErrors.description, 'The description can contain up to 300 characters.')}>
            <TextArea aria-label={t("服务描述")} value={values.description} placeholder={t('请输入服务描述', 'Enter a service description')}
            maxLength={SERVICE_DESCRIPTION_LIMIT} maxCount={SERVICE_DESCRIPTION_LIMIT}
            onChange={value => change({ description: value })}/></Field>
        </>}
        {kind === 'channel' && values.id && reviewSource && <>
          <Text strong>{values.name}</Text>
          <Text>上游接入配置已变更，请核对当前关联后确认。</Text>
          <Descriptions data={[
            { key: '变更项', value: changedChannelSettings(values.fingerprint, reviewSource) },
            { key: '服务商', value: reviewSource.provider.name },
            { key: '上游模型 ID', value: reviewSource.upstreamModelId === values.upstreamId ? values.upstreamId : values.upstreamId + ' → ' + reviewSource.upstreamModelId },
            { key: '模型连接', value: reviewSource.endpoint.name },
          ]}/>
        </>}
        {kind === 'newGroup' && <GroupPriorityField hint="数值越小越优先，例如 0 优先于 1" value={values.priority} onChange={priority => change({ priority })}/>}
        {kind === 'removeGroup' && <Descriptions data={[
          { key: t('优先级', 'Priority'), value: values.priority },
          { key: t('组内成员数', 'Group Members'), value: groupMembers ?? '—' },
        ]}/>}
        {kind === 'addChannels' && <>
          <BatchChannelFields state={state} service={service} candidates={associationCandidates} linked={channels} values={values} change={change}
            remainingSlots={Math.max(0, MAX_GROUP_UPSTREAM_MODELS - existingGroup.length)}/>
          {associationGroupTooLarge ? <Notice error>{GROUP_UPSTREAM_MODEL_LIMIT}</Notice>
            : associationGroup.length > 0 &&
              <ChannelWeightFields rows={associationGroup} values={associationWeights} total={associationTotal} valid={associationWeightsValid}
                change={patch => change({ weightEdits: { ...values.weightEdits, ...patch } })}
                disabled={saving || !canEdit} weighted adding/>}
          {contextRoutingEnabled(service) && <NumberField label={t(contextLabel)} min={1} value={values.context} onChange={context => change({ context })}/>}
        </>}
        {kind === 'weights' && <><GroupPriorityField value={values.priority} onChange={priority => change({ priority })}/>
          <ChannelWeightFields rows={editingGroup} total={draftTotal} valid={weightsValid} values={values} change={change}
            disabled={saving || !canEdit || !weighted} weighted={weighted}/></>}
        {kind === 'import' && <Text>将「{values.name}」导入共享列表，保留原服务 ID 和创建信息。</Text>}
        {['list', 'unlist'].includes(kind) && <Text>{titles[kind] + '「' + target?.name + '」？'}</Text>}
        {kind === 'remove' && <Text>{t('确认删除模型服务「{name}」？', 'Delete model service “{name}”?').replace('{name}', target?.name)}</Text>}
        {requiresCheck && dialog.checking && <Text role="status">{t('正在检查服务引用…', 'Checking service references…')}</Text>}
        {requiresCheck && dialog.check && <div role="status" className="new-service-cell">
          {kind === 'unlist' && <Text>{dialog.check.marketLinked
            ? dialog.check.marketListed ? '已关联模型卡片，正在展示该服务' : '已关联模型卡片，未展示该服务'
            : '未关联模型广场'}</Text>}
          {checkIssue ? <Notice error>{t(checkIssue)}</Notice>
            : dialog.check.revision !== target?.revision ? <Notice error>{t('其他页面已更新模型服务，请载入最新配置')}</Notice>
            : kind === 'unlist' ? <Text>检查通过</Text>
            : <Notice>{dialog.check.archiveSale
              ? t('删除后无法恢复。关联的售卖配置将一并归档，历史刊例价、订单、调用记录和审计日志将保留。',
                'This cannot be undone. The sales configuration will be archived. Past list prices, orders, call records and audit logs will be retained.')
              : t('删除后无法恢复，历史调用记录和审计日志将保留。',
                'This cannot be undone. Past call records and audit logs will be retained.')}</Notice>}
          {kind === 'unlist' && !checkIssue && dialog.check.sale &&
            <Notice>将同时停售「{dialog.check.sale.name}」（{dialog.check.sale.callId}，{dialog.check.sale.status}）。
              停服期间已订购组织无法调用。重新启动服务后，须手动开售。</Notice>}
        </div>}
        {['startChannel', 'stopChannel', 'removeChannel'].includes(kind)
          && <Text>{'确认' + titles[kind] + '「' + values.name + '」？'}</Text>}
        {dialog.error && <Notice error>{t(dialog.error)}</Notice>}
        {dialog.error.includes('其他页面') && <Button onClick={() => {
          reload();
          close();
        }}>放弃本次修改并载入最新配置</Button>}
      </form>
    </ServiceEditor>}
  </div>;
}
