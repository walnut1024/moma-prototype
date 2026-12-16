import { useChannelText, useDisplayLabel } from './channel-language';
import { workbenchProtocolLabel } from './workbench-protocol';
import { useEffect, useRef, useState } from 'react';
import {
  XaButton as Button, XaCheckbox as Checkbox, XaInput as Input, XaSelect as Select, XaSpace as Space,
  XaTabs as Tabs, XaTextArea as TextArea, XaTypography as Typography, XaChoice as Choice, XaField as Field,
  XaOperationDialog as Modal,
} from './xa24/HaloComponents.jsx';
import Table from './xa24/HaloTable.jsx';
import ChannelAdvancedFields from './ChannelAdvancedFields';
import ChannelProtocolFields, { ReadOnlyChannelProtocolFields } from './ChannelProtocolFields';
import { Notice } from './ModelOperationsUI';
import SupplierCreationDialog from './SupplierCreationDialog';
import SupplierApiKeyField from './SupplierApiKeyField';
import { CHANNEL_SOURCE_TYPES, channelProtocolPaths, channelSourceTypeLabel, prepareListedChannelInterface } from './channel-connection-directory';
import { API_FORMATS } from './api-formats';
import { CHANNEL_INTERFACES, prepareChannelAdapterOptions, prepareChannelInterface, suggestChannelRoot } from './channel-interface';
import { maskProviderApiKey, providerApiKeysDraft, UPSTREAM_API_KEY_LIMIT } from './provider-management';
import { workspaceStoragePrefix } from '../workspace-storage.mjs';
import { adapterDraftTypes, normalizeAdapterDraft } from './channel-adapter-catalogue';
import { channelMaterialOptions } from './channel-material-import';

const keyInput = () => ({ id: crypto.randomUUID(), raw: '', name: '' });
const TabPane = Tabs.TabPane;
const adapters = [...CHANNEL_INTERFACES.map(row => ({ ...row, label: workbenchProtocolLabel(row.label) })), { id: 'custom', label: '自定义任务 API', protocol: '其他' }];
const emptyInterface = { interfaceType: '', baseUrl: '' };

export default function ChannelDirectoryCreation({ state, providers, connections, source, ops, close, locate, reference = false }) {
  const labelWithDetail = useDisplayLabel();
  const t = useChannelText();
  const [providerId, setProviderId] = useState(source?.provider.id || 'unselected');
  const [adapterTab, setAdapterTab] = useState('common');
  const [configuring, setConfiguring] = useState(Boolean(source));
  const [createdId, setCreatedId] = useState('');
  const [pendingValues, setPendingValues] = useState({});
  const provider = providers.find(item => item.id === providerId);
  const endpoint = source?.endpoint;
  const [value, setValue] = useState(() => ({
    name: source ? (source.name.slice(0, 57) + '-副本') : reference ? null : '',
    interfaceType: endpoint?.interfaceType || adapters.find(row => row.protocol === endpoint?.protocol)?.id || (reference ? '' : 'openai'),
    channelSourceType: null,
    baseUrl: endpoint?.baseUrl || '', taskUrls: endpoint?.taskUrls || {}, adapterOptions: endpoint?.adapterOptions || {},
    timeoutSeconds: endpoint?.timeoutSeconds || 60, capacity: '',
    authMode: 'independent', apiKeyId: '', mode: 'single', keyStrategy: 'priority', note: '',
  }));
  const [inputs, setInputs] = useState(() => [keyInput()]);
  const [models, setModels] = useState(() => [...new Map((source?.models || []).map(({ association }) =>
    [association.modelId, { modelId: association.modelId, upstreamModelId: association.upstreamModelId }])).values()]);
  const [copyOptions, setCopyOptions] = useState({ rules: true, commercial: false, suffix: '-副本' });
  const draftKey = workspaceStoragePrefix + 'channel-directory-batch:' + (state.adminSession?.accountId || state.currentRole);
  const [recoverable, setRecoverable] = useState(() => {
    try { return !source && JSON.parse(localStorage.getItem(draftKey)); } catch { return null; }
  });
  const [preview, setPreview] = useState(null), [saved, setSaved] = useState([]);
  const [failed, setFailed] = useState({});
  const [suggestedRoot, setSuggestedRoot] = useState('');
  const [busy, setBusy] = useState(false);
  const [keyText, setKeyText] = useState('');
  const [instanceId, setInstanceId] = useState();
  const referenceKeys = keyText.split(/\r\n|[\r\n]/).filter(line => line.trim());
  const keyLimitError = referenceKeys.length > UPSTREAM_API_KEY_LIMIT
    ? t('每个连接最多配置 {limit} 把上游 API 密钥').replace('{limit}', UPSTREAM_API_KEY_LIMIT)
    : undefined;
  const listedType = reference ? API_FORMATS.find(item => item.id === value.interfaceType) : null;
  const channelSourceType = value.channelSourceType ??
    (CHANNEL_SOURCE_TYPES.includes(provider?.sourceType) ? provider.sourceType : 'thirdParty');
  const builtIn = reference && channelSourceType === 'selfHosted';
  const instances = builtIn ? state.inferenceConnectionTargets ?? [] : [];
  const connectedEndpoints = new Set(builtIn ? state.endpoints.filter(row => !row.deletedAt && row.inferenceSource)
    .map(row => row.inferenceSource.endpointId) : []);
  const eligibleInstances = instances.filter(row => !connectedEndpoints.has(row.endpointId));
  const selectedInstance = eligibleInstances.find(row => row.id === instanceId);
  const authMode = value.authMode;
  const eligibleProviders = reference ? providers.filter(row =>
    row.status === '已启用' && !row.profileRemovedAt && row.sourceType === channelSourceType) : [];
  const eligibleProvider = eligibleProviders.find(row => row.id === providerId);
  const formatName = listedType?.name || '';
  const providerDefaultName = eligibleProvider && formatName
    ? eligibleProvider.name.slice(0, 60 - formatName.length - 3) + ' - ' + formatName : '';
  const channelName = value.name ?? (builtIn ? selectedInstance?.name.slice(0, 60) ?? '' : providerDefaultName);
  const allowHttp = provider?.sourceType === 'selfHosted';
  const endpointPath = listedType ? channelProtocolPaths({ interfaceType: listedType.id, baseUrl: value.baseUrl })[0] : undefined;
  const lock = useRef(false);
  const creationId = useRef(crypto.randomUUID());
  useEffect(() => {
    if (!ops.can) {
      setKeyText('');
      setInputs(items => items.map(row => ({ ...row, raw: '' })));
      setPreview(null);
    }
  }, [ops.can]);
  const writing = busy || !ops.can;
  const savedAddresses = new Set(connections.filter(row => row.provider.id === providerId && row.endpoint.interfaceType === value.interfaceType)
    .map(row => row.endpoint.baseUrl));
  const providerAddress = provider?.baseUrl;
  if (!source && typeof providerAddress === 'string' && providerAddress && value.interfaceType !== 'custom' && !value.interfaceType.startsWith('draft:') &&
    (provider.defaultProtocol || []).includes(adapters.find(row => row.id === value.interfaceType)?.protocol)) {
    try {
      savedAddresses.add(suggestChannelRoot({ interfaceType: value.interfaceType, baseUrl: providerAddress, allowHttp: provider.sourceType === 'selfHosted' }) || providerAddress);
    } catch { /* Current provider lacks a valid default for this adapter. */ }
  }
  const reusableAddresses = [...savedAddresses].filter(Boolean);
  const pendingType = adapterDraftTypes.find(row => 'draft:' + row.id === value.interfaceType);
  const independent = !pendingType && authMode === 'independent';
  const batch = independent && value.mode === 'batch';
  const change = () => { setSuggestedRoot(''); ops.setError(''); ops.dirty(true); };
  const set = patch => { setValue(current => ({ ...current, ...patch })); change(); };
  const editInput = (id, patch) => {
    setInputs(items => items.map(row => row.id === id ? { ...row, ...patch } : row));
    setFailed(previous => ({ ...previous, [id]: null }));
    change();
  };
  const saveBatchDraft = (plan, completed, errors) => {
    if (!batch) return;
    const pending = inputs.filter(row => !completed.some(item => item.creationId === row.id));
    try {
      if (!pending.length) { localStorage.removeItem(draftKey); setRecoverable(null); return; }
      const stored = { providerId, value: {
        name: value.name, baseUrl: plan.baseUrl, interfaceType: plan.interfaceType, adapterOptions: plan.adapterOptions, taskUrls: plan.taskUrls,
        capacity: value.capacity, timeoutSeconds: value.timeoutSeconds, authMode: 'independent', mode: 'batch', keyStrategy: value.keyStrategy,
      }, models: plan.models, completed, errors, inputs: inputs.map(row => ({ id: row.id, name: row.name })) };
      localStorage.setItem(draftKey, JSON.stringify(stored));
      setRecoverable(stored);
    } catch { ops.setError('批量草稿未能保存到当前浏览器。'); }
  };
  const resumeBatch = () => ops.proceed(() => {
    if (!recoverable || !providers.some(row => row.id === recoverable.providerId)) {
      ops.setError('草稿服务商已不存在，请重新创建'); return;
    }
    setProviderId(recoverable.providerId); setValue(current => ({ ...current, ...recoverable.value }));
    setInputs(recoverable.inputs.map(row => ({ ...row, raw: '' })));
    setModels(recoverable.models); setSaved(recoverable.completed); setFailed(recoverable.errors);
    setConfiguring(true);
    ops.setError('');
  });
  const review = async () => {
    if (lock.current || writing) return;
    lock.current = true;
    setBusy(true);
    ops.setError('');
    try {
      if (builtIn) {
        if (!selectedInstance) throw Error(t('请选择模型实例'));
        if (!ops.isCurrent()) throw Error('权限或数据已有变化，请重新核对');
        const next = await ops.run('channelDirectoryCreateInference', {
          instanceId: selectedInstance.id, name: channelName.trim(), note: value.note, creationId: creationId.current,
        });
        const connection = next?.endpoints.find(row => row.directoryCreationId === creationId.current);
        if (connection) {
          setValue(current => ({ ...current, name: connection.name }));
          setCreatedId(connection.id);
        }
        return;
      }
      if (!provider) throw Error('请选择服务商');
      if (reference && !eligibleProvider) throw Error(t('请选择匹配连接类型的已启用服务商。'));
      if (!pendingType && authMode === 'specific' && !provider.apiKeys?.some(key => key.id === value.apiKeyId && key.status !== 'disabled' && !key.revokedAt)) throw Error('请选择可用的上游 API 密钥');
      const adapterDraft = pendingType ? normalizeAdapterDraft({ kind: pendingType.id, values: pendingValues }) : null;
      const address = { ...value, endpointPath, allowHttp };
      const config = adapterDraft ? { protocol: '其他', baseUrl: value.baseUrl.trim() } :
        reference ? prepareListedChannelInterface(address) : prepareChannelInterface(address);
      const adapterOptions = adapterDraft ? {} : prepareChannelAdapterOptions(value.adapterOptions);
      const name = channelName.trim();
      if (models.some(row => !row.upstreamModelId.trim() || row.upstreamModelId.length > 200 || /\s/u.test(row.upstreamModelId.trim())) ||
        new Set(models.map(row => row.upstreamModelId.trim())).size !== models.length) throw Error('请填写不重复且有效的上游模型 ID');
      const validateName = input => {
        if (!input || input.length > 60 || /[\r\n]/.test(input)) throw Error('请填写有效的连接名称，最多 60 字');
        if (connections.some(row => row.provider.id === providerId && row.name === input)) throw Error('此服务商已有同名连接');
      };
      const remaining = inputs.filter(row => !saved.some(item => item.creationId === row.id));
      const rows = [];
      if (batch) {
        const names = new Set(), keys = new Set(connections.filter(row => row.provider.id === providerId)
          .map(row => row.endpoint.directoryBatchCredential).filter(Boolean));
        for (const input of remaining) {
          if (reference && !input.raw.trim()) continue;
          const ordinal = inputs.findIndex(row => row.id === input.id) + 1;
          const candidate = { creationId: input.id, line: ordinal,
            name: input.name.trim() || (name ? name + '-' + String(ordinal).padStart(2, '0') : ''), keys: [] };
          try {
            candidate.keys = (await providerApiKeysDraft([input.raw])).apiKeys;
            if (keys.has(candidate.keys[0].fingerprint)) {
              candidate.duplicate = true;
              throw Error('重复密钥，跳过');
            }
            validateName(candidate.name);
            if (names.has(candidate.name)) throw Error('本批次包含重复名称');
            names.add(candidate.name);
            keys.add(candidate.keys[0].fingerprint);
          } catch (error) {
            candidate.error = reference ? error.message.replace(/^第 1 条 /, '') : error.message;
          }
          rows.push(candidate);
        }
      } else {
        validateName(name);
        const rawKeys = reference ? referenceKeys
          : (value.mode === 'single' ? remaining.slice(0, 1) : remaining).map(row => row.raw);
        const keys = independent ? (await providerApiKeysDraft(rawKeys)).apiKeys : [];
        if (independent && value.mode === 'multi' && keys.length < 2) throw Error('多密钥模式至少需要两把密钥');
        rows.push({ creationId: creationId.current, name, keys });
      }
      if (!ops.isCurrent()) throw Error('权限或数据已有变化，请重新核对');
      const next = { providerId, ...config, adapterOptions, timeoutSeconds: value.timeoutSeconds, capacity: value.capacity,
        authMode: adapterDraft ? 'pending' : authMode, ...(authMode === 'specific' ? { apiKeyId: value.apiKeyId } : {}), keyStrategy: value.keyStrategy, perCredential: batch, rows,
        ...(reference ? { note: value.note, channelSourceType } : {}),
        ...(adapterDraft ? { adapterDraft } : {}),
        ...(source ? { copyFrom: { endpointId: source.id, expectedUpdatedAt: endpoint.updatedAt,
          expectedProviderUpdatedAt: provider.updatedAt, rules: copyOptions.rules, commercial: copyOptions.commercial } } : {}),
        models: models.map(row => ({ ...row, upstreamModelId: row.upstreamModelId.trim() })) };
      if (reference && !batch) {
        const savedState = await ops.run('channelDirectoryCreate', next);
        if (savedState) {
          const id = savedState.endpoints.find(item => item.providerId === providerId && item.directoryCreationId === rows[0].creationId)?.id;
          if (id) setCreatedId(id); else close();
        }
        return;
      }
      if (!reference) saveBatchDraft(next, saved, Object.fromEntries(rows.filter(row => row.error).map(row => [row.creationId, row.error])));
      setPreview(next);
    } catch (error) {
      if (error.suggestedBaseUrl) setSuggestedRoot(error.suggestedBaseUrl);
      ops.setError(error.message);
    } finally { lock.current = false; setBusy(false); }
  };
  const create = async () => {
    if (lock.current || writing) return;
    lock.current = true;
    setBusy(true);
    const rows = preview.rows.filter(row => !row.error).map(({ creationId, name, keys }) => ({ creationId, name, keys }));
    try {
      const next = await ops.run('channelDirectoryCreate', { ...preview, rows });
      if (!next) return;
      if (!batch) {
        const id = next.endpoints.find(item => item.providerId === providerId && item.directoryCreationId === rows[0].creationId)?.id;
        if (id) setCreatedId(id); else close();
        return;
      }
      const created = rows.map(row => ({
        creationId: row.creationId, name: row.name, credential: row.keys[0].maskedKey,
        endpointId: next.endpoints.find(item => item.providerId === providerId && item.directoryCreationId === row.creationId)?.id,
        modelCount: preview.models.length,
      })).filter(row => row.endpointId);
      if (reference) {
        if (created.length) { setSaved(created); setPreview(null); } else close();
        return;
      }
      setSaved(previous => [...previous, ...created]);
      setInputs(items => items.map(row => created.some(item => item.creationId === row.id) ? { ...row, raw: '' } : row));
      setFailed(Object.fromEntries(preview.rows.filter(row => row.error).map(row => [row.creationId, row.error])));
      saveBatchDraft(preview, [...saved, ...created], Object.fromEntries(preview.rows.filter(row => row.error).map(row => [row.creationId, row.error])));
      setPreview(null);
      ops.dirty(preview.rows.some(row => row.error));
    } finally { lock.current = false; setBusy(false); }
  };

  const createdConnections = <Table size="small" rowKey="endpointId" pagination={false} dataSource={saved} columns={[
        { title: '连接名称', dataIndex: 'name' }, { title: '上游 API 密钥摘要', dataIndex: 'credential' }, { title: '连接 ID', dataIndex: 'endpointId' },
        { title: '待验证模型', dataIndex: 'modelCount' },
        { title: '操作', render: (_, row) => <Button theme="borderless" size="small" onClick={() => locate(row.endpointId, true)}>打开连接（新页签）</Button> },
      ]}/>;

  const modelCount = builtIn ? 1 : models.length;
  if (createdId) return <Modal className="xa24-modal-centered" title="连接已创建" description={[builtIn ? t('内置模型推理') : provider?.name, channelName.trim()].filter(Boolean).join(' / ')}
    onClose={close} footer={<>
      <Button onClick={close}>{t("返回连接列表")}</Button>
      <Button theme="solid" onClick={() => locate(createdId)}>查看新连接</Button>
    </>}>
    <Typography.Paragraph>{pendingType ? '连接已保存为待适配草稿。' : modelCount
      ? `已接入 ${modelCount} 款待验证模型。请完成连接测试。`
      : '打开连接后可添加上游模型并执行连接测试。'}</Typography.Paragraph>
  </Modal>;

  if (reference && saved.length) return <Modal wide className="xa24-modal-centered" title={t('批量创建完成')} description={provider?.name}
    onClose={close} footer={<Button onClick={close}>{t('返回连接列表')}</Button>}>
    {createdConnections}
  </Modal>;

  if (reference && !preview) return (
    <SupplierCreationDialog wide className="channel-directory-create-dialog" description=""
      title={t('新建连接')} cancelLabel={t('取消')} cancel={() => !busy && ops.proceed(close)}
      submit={review} action={t(batch ? '预览批量创建' : '创建连接')}
      disabled={writing || !channelName.trim() || (builtIn ? !selectedInstance :
        !eligibleProvider || !listedType || !value.baseUrl.trim() || !referenceKeys.length || Boolean(keyLimitError))}>
      <Field label={t('连接类型')} required>
        <Choice label={t('连接类型')} value={channelSourceType} disabled={writing}
          options={CHANNEL_SOURCE_TYPES.map(type => [type, t(channelSourceTypeLabel(type))])}
          onChange={next => {
            if (next === channelSourceType) return;
            setProviderId('unselected');
            setInstanceId(undefined);
            set({ channelSourceType: next, ...emptyInterface });
          }}/>
      </Field>
      <section className="channel-create-section" aria-label={t('上游接口')}>
        <div className="channel-create-section-header">
          <Typography.Title heading={5} component="h3">{t('上游接口')}</Typography.Title>
        </div>
        {builtIn ? <>
          <Field label={t('服务商')}>
            <Input aria-label={t('服务商')} value={t('内置模型推理')} readonly/>
          </Field>
          <Field label={t('模型实例')} required>
            <Choice label={t('模型实例')} value={selectedInstance?.id} disabled={writing || !eligibleInstances.length}
              placeholder={t(eligibleInstances.length ? '请选择模型实例' : '暂无可接入的模型实例')} filter
              options={eligibleInstances.map(row => [row.id, labelWithDetail(row.name, row.deploymentName)])}
              onChange={id => { setInstanceId(id); change(); }}/>
          </Field>
          <ReadOnlyChannelProtocolFields {...selectedInstance}/>
        </> : <>
          <Field label={t('服务商')} required help={t('服务商列表在基础资料中维护')}>
            <Choice label={t('服务商')} value={eligibleProvider?.id} placeholder={t('请选择服务商')} filter disabled={writing}
              options={eligibleProviders.map(row => [row.id, row.name])} onChange={id => {
                if (id === providerId) return;
                setProviderId(id);
                const references = channelMaterialOptions(eligibleProviders.find(row => row.id === id));
                const { interfaceType, baseUrl } = references.length === 1 ? references[0] : emptyInterface;
                set({ interfaceType, baseUrl });
              }}/>
          </Field>
          <ChannelProtocolFields protocol={value.interfaceType} baseUrl={value.baseUrl} allowHttp={allowHttp}
            disabled={writing} root={suggestedRoot} endpointPath={endpointPath} readOnlyEndpoint showHelp
            onProtocolChange={interfaceType => set({ interfaceType })} onBaseUrlChange={baseUrl => set({ baseUrl })}/>
        </>}
      </section>
      <section className="channel-create-section" aria-label={t('连接信息')}>
        <div className="channel-create-section-header">
          <Typography.Title heading={5} component="h3">{t('连接信息')}</Typography.Title>
        </div>
        <Field label={t('连接名称')} required help={t('填写便于识别的名称，同一服务商下不可重复。')}>
          <Input aria-label={t('连接名称')} value={channelName} maxLength={60} disabled={writing} onChange={name => set({ name })}/>
        </Field>
        {!builtIn && <Field label={t('上游 API 密钥')} required error={keyLimitError}
          hint={t('每行一把密钥，最多 {limit} 把，支持粘贴多行。').replace('{limit}', UPSTREAM_API_KEY_LIMIT)}>
          <TextArea aria-label={t('上游 API 密钥')} required value={keyText} rows={4} autoComplete="off" spellCheck={false}
            disabled={writing} onChange={text => { setKeyText(text); change(); }}/>
        </Field>}
        <Field label={t('简介')}><TextArea aria-label={t('简介')} value={value.note} rows={2} maxLength={300} disabled={writing} onChange={note => set({ note })}/></Field>
      </section>
      {ops.error && <Notice error>{ops.error}</Notice>}
    </SupplierCreationDialog>
  );

  if (preview) {
    const createCount = preview.rows.filter(row => !row.error).length;
    const duplicateCount = preview.rows.filter(row => row.duplicate).length;
    const invalidCount = preview.rows.length - createCount - duplicateCount;
    return <SupplierCreationDialog wide className="xa24-modal-centered" title={reference ? t('预览批量创建') : '核对创建连接'}
      cancel={() => !busy && setPreview(null)} cancelLabel="返回修改" submit={create}
      action={reference ? `创建 ${createCount} 个连接` : '确认创建'} disabled={writing || !createCount}>
      <Typography.Paragraph>{labelWithDetail(provider?.name, preview.baseUrl)}</Typography.Paragraph>
      {reference && <Typography.Paragraph aria-live="polite">
        将创建 {createCount} 个连接 · 跳过 {duplicateCount} 条重复密钥
        {invalidCount > 0 && ` · ${invalidCount} 条待修正`}
      </Typography.Paragraph>}
      <Table size="small" rowKey="creationId" pagination={false} dataSource={preview.rows} columns={[
        ...(reference ? [{ title: '行号', dataIndex: 'line' }] : []),
        { title: reference ? '连接名称' : '连接名称', dataIndex: 'name' },
        { title: '上游 API 密钥摘要', render: (_, row) => row.keys.map(key => key.maskedKey).join('、') || (pendingType ? '待适配' : independent ? '—' : value.authMode === 'none' ? '无需认证' : maskProviderApiKey(provider.apiKeys?.find(key => key.id === value.apiKeyId)?.maskedKey)) },
        { title: '预检结果', render: (_, row) => row.error || (preview.adapterDraft ? '待适配（未启用）' : '待创建（未启用）') },
      ]}/>
      <Typography.Paragraph type="tertiary">{preview.models.length ? '每条连接加入 ' + preview.models.length + ' 款待验证模型。' : '可在创建后添加上游模型，再进行验证和启用。'}</Typography.Paragraph>
      {preview.copyFrom && <Typography.Paragraph>请求规则：{preview.copyFrom.rules ? '复制' : '不复制'} · 容量和服务商成本价：{preview.copyFrom.commercial ? '复制容量和报价草稿' : '后续配置'}</Typography.Paragraph>}
      {ops.error && <Notice error>{ops.error}</Notice>}
    </SupplierCreationDialog>;
  }

  return <SupplierCreationDialog wide className="channel-directory-create-dialog" title={source ? '复制连接' : '新建连接'}
    description={configuring ? [provider?.name, pendingType?.name || adapters.find(row => row.id === value.interfaceType)?.label].filter(Boolean).join(' / ') : '选择服务商与上游接口'}
    cancel={() => !busy && ops.proceed(close)}
    footer={!source && configuring && !saved.length && <Button disabled={busy} onClick={() => setConfiguring(false)}>返回选择接口</Button>}
    submit={configuring ? review : () => { ops.setError(''); setConfiguring(true); }}
    action={!configuring ? '下一步：配置连接' : batch && saved.length === inputs.length ? undefined : saved.length ? '核对待重试连接' : '核对创建'}
    disabled={writing || !provider}>
    {!source && recoverable && !batch && <Button theme="light" disabled={writing} onClick={resumeBatch}>继续本地批量草稿</Button>}
    {batch && recoverable && inputs.some(row => !row.raw && !saved.some(item => item.creationId === row.id)) &&
      <Notice>刷新后可继续编辑失败行。待重试的密钥需重新输入。</Notice>}
    {saved.length > 0 && <><Typography.Title heading={5}>已创建 {saved.length} 条连接</Typography.Title>
      {createdConnections}</>}
    {(!batch || saved.length !== inputs.length) && <>
      {source && <Notice>复制接口和地址设置。请重新选择上游 API 密钥，并核对要复制的模型。新连接以未启用的状态保存。</Notice>}
      {source && <Space wrap>
        <Checkbox checked={copyOptions.rules} disabled={writing} onChange={event => { setCopyOptions(current => ({ ...current, rules: event.target.checked })); change(); }}>复制请求规则</Checkbox>
        <Checkbox checked={copyOptions.commercial} disabled={writing || !models.length} onChange={event => { setCopyOptions(current => ({ ...current, commercial: event.target.checked })); change(); }}>复制容量与服务商成本价草稿</Checkbox>
      </Space>}
      {!source && !configuring && <>
      <div className="channel-operation-fields">
        <Field label="服务商 *"><Choice label="服务商" value={providerId} disabled={writing} options={[
          ['unselected', t('请选择服务商')], ...providers.filter(row => row.status === '已启用' && !row.profileRemovedAt).map(row => [row.id, row.name]),
        ]} onChange={id => {
          if (id === providerId) return;
          const apply = () => {
            setProviderId(id);
            setModels([]);
            setInputs([keyInput()]);
            setPendingValues({});
            set({ baseUrl: '', taskUrls: {}, adapterOptions: {}, apiKeyId: '', authMode: 'independent', mode: 'single' });
          };
          if (value.baseUrl || models.length || inputs.some(row => row.raw) || Object.keys(pendingValues).length) ops.proceed(apply);
          else apply();
        }}/></Field>
      </div>
      <Tabs activeKey={adapterTab} onChange={setAdapterTab} aria-label="接口格式筛选">
        {[['common', '常用'], ['all', '全部类型'], ['tasks', '任务插件'], ['gateway', '网关'], ['advanced', '高级自定义']]
          .map(([id, label]) => <TabPane key={id} itemKey={id} tab={label}/>)}
      </Tabs>
      </>}
      {(!configuring || source) &&
      <div className="channel-operation-fields">
        <Field label="上游接口 *"><Choice label="上游接口" value={value.interfaceType} disabled={writing || !provider || Boolean(saved.length)} filter
          options={[...adapters.filter(row => source || adapterTab === 'all' || adapterTab === 'common' || row.id === value.interfaceType ||
            adapterTab === 'gateway' && row.id.startsWith('openai') || ['advanced', 'tasks'].includes(adapterTab) && row.id === 'custom')
            .map(row => [row.id, row.id === 'custom' ? '高级自定义 / 任务接口' : row.label]),
          ...adapterDraftTypes.filter(row => !source && (adapterTab === 'all' || 'draft:' + row.id === value.interfaceType ||
            adapterTab === 'tasks' && [57, 61].includes(row.number) || adapterTab === 'gateway' && [59, 60].includes(row.number)))
            .map(row => ['draft:' + row.id, labelWithDetail(row.name, row.number) + ' 待适配'])]}
          onChange={interfaceType => {
            const apply = () => {
              setPendingValues({});
              if (interfaceType.startsWith('draft:')) { setInputs([keyInput()]); setModels([]); }
              set({ interfaceType, taskUrls: {}, adapterOptions: {}, ...(interfaceType.startsWith('draft:') ? { mode: 'single' } : {}) });
            };
            if (Object.keys(value.taskUrls).length || Object.keys(value.adapterOptions).length ||
              interfaceType.startsWith('draft:') && (models.length || inputs.some(row => row.raw))) ops.proceed(apply);
            else apply();
          }}/></Field>
      </div>}
      {configuring && <>
      <Typography.Title heading={5} component="h3">{t("连接信息")}</Typography.Title>
      <div className="channel-operation-fields">
        <Field label={batch ? '批量命名前缀' : '连接名称 *'}><Input aria-label={batch ? '批量命名前缀' : '连接名称'} value={value.name} maxLength={60}
          disabled={writing} onChange={name => set({ name })}/></Field>
        {source && <Field label="名称后缀"><Input aria-label="名称后缀" value={copyOptions.suffix} maxLength={20} disabled={writing}
          onChange={suffix => { setCopyOptions(current => ({ ...current, suffix })); set({ name: source.name.slice(0, 60 - suffix.length) + suffix }); }}/></Field>}
        <Field label={value.interfaceType === 'custom' ? '完整任务地址 *' : '服务地址 *'}>
          <Input aria-label={t("服务地址")} value={value.baseUrl} placeholder="https://api.example.com/v1" maxLength={2048}
            disabled={writing} onChange={baseUrl => set({ baseUrl })}/>
        </Field>
        {!source && !pendingType && reusableAddresses.length > 0 && <Field label="沿用已有地址"><Choice label="沿用已有地址"
          value={reusableAddresses.includes(value.baseUrl) ? value.baseUrl : 'manual'} disabled={writing}
          options={[[ 'manual', '手工填写' ], ...reusableAddresses.map(url => [url, url])]}
          onChange={baseUrl => set({ baseUrl: baseUrl === 'manual' ? '' : baseUrl })}/></Field>}
        {!pendingType && <Field label="上游 API 密钥来源"><Choice label="上游 API 密钥来源" value={value.authMode} disabled={writing || Boolean(saved.length)} options={[
          ['independent', '连接专属密钥'], ['specific', '选择上游 API 密钥'],
          ...(provider?.sourceType === 'selfHosted' ? [['none', '无需认证']] : []),
        ]} onChange={authMode => {
          setInputs([keyInput()]);
          set({ authMode, mode: 'single' });
        }}/></Field>}
        {independent && <Field label="添加模式"><Choice label="添加模式" value={value.mode} disabled={writing || Boolean(saved.length)}
          options={[['single', '单密钥'], ['multi', '多密钥（一个连接）'], ...(!source ? [['batch', '逐行批量（每行一个连接）']] : [])]}
          onChange={mode => {
            setInputs([keyInput()]);
            set({ mode });
          }}/></Field>}
        {independent && value.mode === 'multi' && <Field label="池内选择策略"><Choice label="池内选择策略" value={value.keyStrategy}
          disabled={writing} options={[['priority', '按优先级'], ['random', '随机'], ['roundRobin', '轮询']]}
          onChange={keyStrategy => set({ keyStrategy })}/></Field>}
      </div>
      {suggestedRoot && <Button disabled={writing} onClick={() => set({ baseUrl: suggestedRoot })}>{t("使用建议的服务地址")}{suggestedRoot}</Button>}
      {pendingType && <><Notice>此类型可保存为未启用草稿。完成适配后再接入模型并测试。</Notice>
        {pendingType.fields.map(([key, title]) => <Field key={key} label={title}><Input aria-label={title} maxLength={100} disabled={writing}
          value={pendingValues[key] || ''} onChange={text => { setPendingValues(current => ({ ...current, [key]: text })); change(); }}/></Field>)}</>}
      {!pendingType && value.authMode === 'specific' && provider && <SupplierApiKeyField provider={provider}
        value={value.apiKeyId} disabled={writing} onChange={apiKeyId => set({ apiKeyId })}/>}
      {independent && <>
        {inputs.flatMap((input, index) => saved.some(row => row.creationId === input.id) ? [] : [<div className="channel-operation-fields" key={input.id}>
          {batch && <Field label={'连接名称 ' + (index + 1)}><Input aria-label={'连接名称 ' + (index + 1)} value={input.name}
            maxLength={60} placeholder={value.name ? value.name + '-' + String(index + 1).padStart(2, '0') : '填写名称或使用批量前缀'}
            disabled={writing} onChange={name => editInput(input.id, { name })}/></Field>}
          <Field label={'上游 API 密钥 ' + (index + 1)} error={failed[input.id]}><Input mode="password" autoComplete="new-password" value={input.raw}
            aria-label={'上游 API 密钥 ' + (index + 1)} maxLength={512} disabled={writing} onChange={raw => editInput(input.id, { raw })}/></Field>
          {inputs.length > 1 && <Space><Button theme="borderless" disabled={writing}
            onClick={() => { setInputs(items => items.filter(row => row.id !== input.id)); change(); }}>移除此行</Button></Space>}
        </div>])}
        {value.mode !== 'single' && <Button theme="light" disabled={writing || inputs.length >= 20}
          onClick={() => { setInputs(items => [...items, keyInput()]); change(); }}>{t("添加一把密钥")}</Button>}
      </>}
      {!pendingType && provider && <>
        <Typography.Title heading={5} component="h3">接入模型（选填）</Typography.Title>
        <Field label="服务商供应模型"><Select multiple filter maxTagCount={4} aria-label="上游模型接入范围"
          disabled={writing} value={models.map(row => row.modelId)}
          optionList={(provider.catalogModels || []).filter(row => row.libraryId).map(row => ({ value: row.modelId, label: row.name || row.modelId }))}
          onChange={ids => { setModels(ids.map(modelId => models.find(row => row.modelId === modelId) || { modelId, upstreamModelId: modelId })); change(); }}/></Field>
        {models.map(row => <Field key={row.modelId} label={labelWithDetail('上游模型 ID', row.modelId)}><Input aria-label={labelWithDetail('上游模型 ID', row.modelId)}
          value={row.upstreamModelId} maxLength={200} disabled={writing} onChange={upstreamModelId => {
            setModels(items => items.map(model => model.modelId === row.modelId ? { ...model, upstreamModelId } : model)); change();
          }}/></Field>)}
      </>}
      {!pendingType && <ChannelAdvancedFields value={value} onChange={set} disabled={writing}/>}
      </>}
    </>}
    {ops.error && <Notice error>{ops.error}</Notice>}
  </SupplierCreationDialog>;
}
