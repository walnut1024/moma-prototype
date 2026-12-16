import { useChannelText, useDisplayLabel } from './channel-language';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { approvalSubmissionHandled, cloudAdminRequest } from './admin-client.mjs';
import { modelServiceDisplayId } from '../model-identities.mjs';
import { resourceId } from '../resource-id.mjs';
import { activeChannelProcurement } from './channel-change-management';
import { activeSupplyPrice } from './model-management';
import { registeredServiceUpstreams } from './service-model-mappings';
import { modelAuthorizationOrganizations, modelAuthorizationScopes } from './tenant-service-settings.mjs';
import AdminStatus from './AdminStatus';
import AdminTable from './AdminTable';
import { AdminModal } from './AdminOverlay';
import { CopyId, Field, Notice } from './ServiceUI';
import { Button, Select, Space, Toast } from './xa24/HaloUI.jsx';

export function useModelAuthorization(enabled, state) {
  const [workspace, setWorkspace] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(enabled);
  const activeRequest = useRef(null);
  const refresh = useCallback(async () => {
    if (!enabled) return;
    activeRequest.current?.abort();
    const request = new AbortController();
    activeRequest.current = request;
    setLoading(true);
    setError('');
    try {
      const next = await cloudAdminRequest('/application', { signal: request.signal });
      if (!request.signal.aborted) setWorkspace(next);
    } catch (issue) {
      if (!request.signal.aborted) setError(issue.message);
    } finally {
      if (!request.signal.aborted) setLoading(false);
    }
  }, [enabled]);
  useEffect(() => {
    void refresh();
    if (enabled) window.addEventListener('focus', refresh);
    return () => {
      window.removeEventListener('focus', refresh);
      activeRequest.current?.abort();
    };
  }, [enabled, refresh, state.revision]);
  const scoped = useMemo(() => {
    if (!workspace) return null;
    const source = { ...workspace, spacePolicy: state.spacePolicy };
    return {
      revision: source.revision,
      organizations: modelAuthorizationOrganizations(source),
      scopes: modelAuthorizationScopes(source),
      services: new Map(source.marketModelServices.map(service => [service.id, service])),
    };
  }, [workspace, state.spacePolicy]);
  return { ...scoped, error, loading, refresh };
}

export function ModelAuthorizationTargets({ organizations }) {
  const t = useChannelText();
  return <AdminTable aria-label={t('授权对象', 'Authorized Organizations')} rowKey="id" pagination={false}
    dataSource={organizations} empty={t('暂无授权对象', 'No authorized organizations')}
    columns={[
      { title: t('组织名称'), dataIndex: 'name', width: 200 },
      { title: t('组织 ID'), dataIndex: 'id', render: value => <CopyId label={t('组织 ID')} value={value}/> },
      { title: t('组织类型'), render: (_, row) => t(row.organizationType || row.type) },
      { title: t('状态'), render: (_, row) => <AdminStatus value={row.status}/> },
    ]}/>;
}

export function ModelAuthorizationDialog({ row, workspace, state, ops, onClose }) {
  const labelWithDetail = useDisplayLabel();
  const t = useChannelText();
  const organizations = workspace.organizations;
  const service = workspace.services.get(row.id);
  const existing = workspace.scopes.get(row.id) || [];
  const current = existing.filter(tenant => tenant.status === '正常').map(tenant => tenant.id);
  const inactive = existing.filter(tenant => tenant.status !== '正常');
  const [selected, setSelected] = useState(current);
  const [base, setBase] = useState(workspace.revision);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(null);
  const options = organizations.filter(tenant => tenant.status === '正常' || selected.includes(tenant.id))
    .map(tenant => ({ value: tenant.id, label: labelWithDetail(tenant.name, tenant.id) }));
  const invalid = selected.filter(id => !organizations.some(tenant => tenant.id === id && tenant.status === '正常'));
  const additions = selected.filter(id => !current.includes(id));
  const allowed = additions.length === 0 || (service?.listed && service.independentService);
  const changed = selected.length !== current.length || additions.length > 0;
  const stale = base !== workspace.revision;
  const disabled = !ops.can || saving || stale || !service || !changed || !allowed || invalid.length > 0;
  const cancel = () => { if (!saving) ops.proceed(onClose); };
  const save = async () => {
    if (disabled || pending.current?.running) return;
    const action = { type: 'setModelAuthorizationScope', serviceId: row.id, organizationIds: selected };
    const signature = JSON.stringify([base, action]);
    const operationId = pending.current?.signature === signature ? pending.current.operationId : resourceId('operation');
    pending.current = { signature, operationId, running: true };
    setSaving(true);
    setError('');
    try {
      await cloudAdminRequest('/application/commands', {
        method: 'POST', body: { operationId, expectedRevision: base, action }, operationId,
      });
      pending.current = null;
      ops.dirty(false);
      onClose();
      Toast.success(t('授权配置已保存', 'Authorization saved'));
      await workspace.refresh();
    } catch (issue) {
      if (approvalSubmissionHandled(issue)) {
        pending.current = null;
        if (issue.approval) {
          ops.dirty(false);
          onClose();
        }
      } else {
        if (issue.status >= 400 && issue.status < 500) pending.current = null;
        if (issue.status === 409 || issue.status === 404) void workspace.refresh();
        setError(issue.message);
      }
    } finally {
      if (pending.current) pending.current.running = false;
      setSaving(false);
    }
  };
  const linkedChannels = new Set(service?.channelIds || []);
  const missingCosts = linkedChannels.size ? registeredServiceUpstreams(state).filter(channel => {
    if (!linkedChannels.has(channel.id)) return false;
    const version = activeChannelProcurement(channel);
    if (version !== undefined) return version === null;
    const supply = state.modelSupplies.find(item => item.channelId === channel.id && item.status === '已启用');
    return !supply || !activeSupplyPrice(state, supply.id);
  }) : [];
  const gotoService = () => ops.go({ service: row.id }, { base: 'listing-new', reset: true });
  const targetStatus = invalid.length ? '需关注' : selected.length ? '通过' : '';
  return <AdminModal visible centered title={t('授权配置', 'Authorization Settings')} width="min(600px, calc(100vw - 32px))"
    onCancel={cancel} footer={<>
      <Button disabled={saving} onClick={cancel}>{t('取消')}</Button>
      <Button theme="solid" onClick={save} loading={saving} disabled={disabled}>{t('保存配置', 'Save Configuration')}</Button>
    </>}>
    <div className="sp-listing-dialog">
      <div className="sp-listing-service">
        <strong>{row.modelName}</strong>
        <span>{t('模型服务 ID')} {modelServiceDisplayId(row.id)}</span>
      </div>
      <Field label={t('授权对象', 'Authorized Organizations')}
        hint={current.length && !selected.length
          ? inactive.length
            ? t('保存空名单将取消可编辑的组织授权。', 'Saving an empty list revokes all editable organization authorizations.')
            : t('保存空名单将取消全部组织授权。', 'Saving an empty list revokes all organization authorizations.')
          : t('移除组织并保存后，将取消该组织的授权。', 'Removing an organization and saving will revoke its authorization.')}>
        <Select multiple filter showClear value={selected} optionList={options}
          style={{ width: '100%' }} disabled={!ops.can || saving} placeholder={t('请选择', 'Please select')}
          onChange={ids => { setSelected(ids || []); setError(''); ops.dirty(true); }}/>
      </Field>
      {inactive.length > 0 && <p className="sp-authorization-empty">
        {t('当前不可编辑的授权对象', 'Existing organizations unavailable for editing')}：
        {inactive.map(tenant => `${tenant.name}（${t(tenant.status)}）`).join('、')}
      </p>}
      <section className="sp-listing-checks">
        <h3>{t('配置检查', 'Configuration Checks')}</h3>
        <div className="sp-listing-check">
          <span>{t('模型服务状态', 'Model Service Status')}</span>
          <Space wrap>
            <AdminStatus value={!service ? '暂不可用' : service.listed ? '服务中' : '已停服'}/>
            {!allowed && <Button size="small" theme="borderless" disabled={saving} onClick={gotoService}>{t('查看模型服务', 'View Model Service')}</Button>}
          </Space>
        </div>
        {!allowed && <p className="sp-listing-check-error">{t(service?.independentService
          ? '模型服务启动后才可新增授权对象。' : '该模型服务由原授权方式管理。')}</p>}
        <div className="sp-listing-check" aria-live="polite">
          <span>{t('授权对象有效', 'Authorized Organizations Valid')}</span>
          {targetStatus ? <AdminStatus value={targetStatus} label={invalid.length ? t('待处理', 'Needs Attention') : t('通过')}/>
            : <span className="sp-authorization-empty">{t('未选择', 'None Selected')}</span>}
        </div>
        {invalid.length > 0 && <p className="sp-listing-check-error">
          {t('请移除已冻结或失效的组织 {names}。', 'Remove frozen or inactive organizations: {names}.')
            .replace('{names}', invalid.map(id => organizations.find(tenant => tenant.id === id)?.name || id).join('、'))}
        </p>}
      </section>
      {missingCosts.map(channel => <div key={channel.id} className="sp-listing-check sp-listing-cost">
        <span>{t('尚未配置成本价', 'Cost Price Unconfigured')} {labelWithDetail(channel.modelSnapshot?.name, channel.upstreamModelId)}</span>
        <Button size="small" theme="borderless" disabled={saving} onClick={() => ops.go({
          connection: channel.endpointId, tab: 'model-costs', modelCost: channel.id, returnTo: location.hash,
        }, { base: 'providers-reference', reset: true })}>{t('前往成本设置', 'Configure Cost')}</Button>
      </div>)}
      {stale && <Notice error>{t('授权数据已更新，请核对当前选择。', 'Authorization changed. Check the current selection.')}
        <Button size="small" theme="borderless" disabled={saving} onClick={() => setBase(workspace.revision)}>
          {t('按最新范围重新核对', 'Check Against Latest Scope')}
        </Button>
      </Notice>}
      {error && <Notice error>{error}</Notice>}
    </div>
  </AdminModal>;
}
