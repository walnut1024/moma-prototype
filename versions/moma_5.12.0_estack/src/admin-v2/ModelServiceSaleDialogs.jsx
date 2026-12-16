import { modelServiceDisplayId } from '../model-identities.mjs';
import { useState } from 'react';
import { History, Tag, UserRound } from 'lucide-react';
import { Button, Input, Select, Space, Tabs, Typography } from './xa24/HaloUI.jsx';
import { IconPlus } from './xa24/HaloIcons.jsx';
import AdminStatus from './AdminStatus';
import { AdminModal, AdminSideSheet } from './AdminOverlay';
import Descriptions from './AdminDescriptions';
import Table from './AdminTable';
import { Choice, CopyId, Field, Modal, Notice } from './ServiceUI';
import { RetailPriceFields } from './ServiceWorkspaceDialogs';
import { serviceStatus } from './model-services-new';
import { displayTime, moneyDisplay } from './model-management';
import { retailItems, scopeTenants } from './service-commercial';
import { salesAudienceLabel } from './SalesAudience';
import { useChannelText, useDisplayLabel } from './channel-language';
import { tariffOptions, tariffScenarioUnit, tariffScenarioUnits } from './tariff-dictionary';

const modelPriceRows = price => (price?.items || []).map(({ name, condition, unit, currency, amount }) =>
  ({ name, condition, unit, currency, amount: String(amount / 1_000_000) }));

function QuoteItems({ items }) {
  return items.map((item, index) => <Typography.Paragraph key={index}>{item.name}：{item.currency} {moneyDisplay(item.amount)} / {item.unit}</Typography.Paragraph>);
}

function InternalPriceItems({ items, empty }) {
  const t = useChannelText();
  return <Table size="small" rowKey={(_, index) => index} pagination={false} dataSource={items} empty={empty} columns={[
    { title: t('计费项'), dataIndex: 'name' },
    { title: t('适用条件'), render: (_, item) => item.condition || '—' },
    { title: t('金额'), render: (_, item) => moneyDisplay(item.amount) },
    { title: t('计费单位'), dataIndex: 'unit' },
    { title: t('货币'), dataIndex: 'currency' },
  ]}/>;
}

const blankInternalPriceItem = { name: '', condition: '', unit: '', currency: 'CNY', amount: '' };

function InternalPriceFields({ state, rows, setRows, disabled }) {
  const t = useChannelText();
  const options = (available, value) => [['', t('请选择')], ...available.map(option => [option, option]),
    ...(value && !available.includes(value) ? [[value, value + '（已保存）']] : [])];
  const billingItems = tariffOptions(state, 'scenario');
  const currencies = tariffOptions(state, 'currency');
  const update = (index, patch) => setRows(current => current.map((item, itemIndex) => index === itemIndex ? { ...item, ...patch } : item));
  return <div className="sp-internal-price-fields">
    {rows.map((item, index) => <section key={index} className="sp-internal-price-item">
      <div className="ss-section-bar">
        <Typography.Text strong>{t('计费项')} {index + 1}</Typography.Text>
        <Button size="small" theme="borderless" disabled={disabled}
          aria-label={t('移除计费项', 'Remove Billing Item') + ' ' + (index + 1)}
          onClick={() => setRows(current => current.filter((_, itemIndex) => itemIndex !== index))}>{t('移除')}</Button>
      </div>
      <div className="sp-internal-price-grid">
        <Field label={t('计费项')} required>
          <Choice label={t('计费项') + ' ' + (index + 1)} filter value={item.name} options={options(billingItems, item.name)}
            disabled={disabled} onChange={name => update(index, { name, unit: tariffScenarioUnit(state, name) || '' })}/>
        </Field>
        <Field label={t('计费单位')} required>
          <Choice label={t('计费单位') + ' ' + (index + 1)} filter value={item.unit}
            options={options(tariffScenarioUnits(state, item.name), item.unit)}
            disabled={disabled || !item.name} onChange={unit => update(index, { unit })}/>
        </Field>
        <Field label={t('货币')} required>
          <Choice label={t('货币') + ' ' + (index + 1)} filter value={item.currency} options={options(currencies, item.currency)}
            disabled={disabled} onChange={currency => update(index, { currency })}/>
        </Field>
        <Field label={t('金额')} required>
          <Input aria-label={t('金额') + ' ' + (index + 1)} inputMode="decimal" value={item.amount} disabled={disabled}
            onChange={amount => update(index, { amount })}/>
        </Field>
        <Field label={t('适用条件')}>
          <Input aria-label={t('适用条件') + ' ' + (index + 1)} placeholder={t('选填', 'Optional')} maxLength={200}
            value={item.condition} disabled={disabled} onChange={condition => update(index, { condition })}/>
        </Field>
      </div>
    </section>)}
    <div><Button size="small" icon={<IconPlus aria-hidden="true"/>} disabled={disabled || rows.length >= 100}
      onClick={() => setRows(current => [...current, { ...blankInternalPriceItem }])}>{t('添加计费项')}</Button></div>
  </div>;
}

function InternalPriceQuote({ state, row, ops, change, busy }) {
  const t = useChannelText();
  const [draft, setDraft] = useState(() => row.price ? modelPriceRows(row.price)
    : [{ ...blankInternalPriceItem }]);
  const [revision, setRevision] = useState(row.revision);
  const [preview, setPreview] = useState(null);
  const stale = revision !== row.revision;
  const editing = ops.can && ops.params.get('edit') === '1';
  const title = row.price ? t('维护模型内部价', 'Maintain Model Internal Price') : t('配置模型内部价', 'Configure Model Internal Price');
  const close = () => { if (!busy) ops.go({ edit: null }, { preserveScroll: true }); };
  const review = () => {
    try {
      setPreview(retailItems(state, draft, row.price?.items));
      ops.setError('');
    } catch (issue) { ops.setError(issue.message); }
  };
  const publish = async () => {
    if (await change({ action: 'price', serviceId: row.id, revision, items: draft })) {
      ops.dirty(false);
      ops.go({ edit: null }, { saved: true, preserveScroll: true });
    }
  };
  const current = row.price?.items || [];
  return <div className="ss-body">
    <div><Button theme="solid" disabled={!ops.can} onClick={() => ops.go({ edit: '1' }, { preserveScroll: true })}>{title}</Button></div>
    <InternalPriceItems items={current} empty={t('尚未发布模型内部价', 'No internal price has been published')}/>
    {editing && <AdminSideSheet visible title={title} width="min(720px, 100vw)" placement="right" onCancel={close}
      footer={<>
        <Button disabled={busy} onClick={close}>{t('取消')}</Button>
        <Button theme="solid" disabled={busy || stale} onClick={review}>{t('预览变更')}</Button>
      </>}>
      <InternalPriceFields state={state} rows={draft} disabled={!ops.can || busy}
        setRows={update => { setDraft(update); setPreview(null); ops.dirty(true); ops.setError(''); }}/>
      {stale && <Notice error>{t('价格配置已更新，当前输入保留。', 'The price configuration was updated. Your edits are retained.')}
        <Button theme="borderless" disabled={busy}
          onClick={() => { setRevision(row.revision); setPreview(null); }}>{t('按最新版本重新核对', 'Check Against Latest Version')}</Button>
      </Notice>}
      {ops.error && !preview && <Notice error>{ops.error}</Notice>}
    </AdminSideSheet>}
    {editing && preview && <AdminModal visible centered title={t('模型内部价变更预览', 'Preview Model Internal Price Changes')}
      width="min(860px, calc(100vw - 32px))" onCancel={() => { if (!busy) setPreview(null); }} footer={<>
        <Button disabled={busy} onClick={() => setPreview(null)}>{t('返回修改', 'Back to Editing')}</Button>
        <Button theme="solid" loading={busy} disabled={busy || stale} onClick={publish}>
          {t('确认发布模型内部价', 'Publish Model Internal Price')}
        </Button>
      </>}>
      <div className="ss-body">
        <Typography.Title heading={5}>{t('当前版本', 'Current Version')}</Typography.Title>
        <InternalPriceItems items={current} empty={t('尚未发布模型内部价', 'No internal price has been published')}/>
        <Typography.Title heading={5}>{t('发布后版本', 'Version After Publishing')}</Typography.Title>
        <InternalPriceItems items={preview}/>
        {ops.error && <Notice error>{ops.error}</Notice>}
      </div>
    </AdminModal>}
  </div>;
}

export const modelServiceSaleAudience = (state, sale) => salesAudienceLabel(state, {
  openScope: sale.stage === 'formal' ? 'all' : 'selected',
  tenantIds: sale.grayTenantIds ?? [],
});

function TenantPicker({ choices, tenantIds, change, disabled }) {
  return <Field label="销售对象" required><Select multiple filter value={tenantIds} optionList={choices}
    disabled={disabled} style={{ width: '100%' }} onChange={change}/></Field>;
}

function useTenantsForSale(state) {
  const labelWithDetail = useDisplayLabel();
  return scopeTenants(state).map(row => ({ value: row.id, label: labelWithDetail(row.name, row.id) }));
}
const hasValidTenants = (ids, choices) => ids.length > 0 && ids.every(id => choices.some(row => row.value === id));

function SaleQuote({ state, row, ops, change, busy, pricingOnly }) {
  const t = useChannelText();
  const [draft, setDraft] = useState(() => modelPriceRows(row.price));
  const [revision, setRevision] = useState(row.revision);
  const [preview, setPreview] = useState(null);
  const editing = ops.can && ops.params.get('edit') === '1';
  const stale = revision !== row.revision;
  const priceLabel = pricingOnly ? '模型内部价' : '模型刊例价';
  const close = saved => ops.go({ edit: null }, { saved, preserveScroll: true });
  const previewQuote = () => {
    try {
      setPreview(retailItems(state, draft, row.price?.items));
      ops.setError('');
    } catch (error) { ops.setError(error.message); }
  };
  const publish = async () => {
    if (await change({ action: 'price', serviceId: row.id, revision, items: draft })) {
      ops.dirty(false);
      close(true);
    }
  };
  return <div className="ss-body">
    {editing && stale && <Notice error>{pricingOnly
      ? t('价格配置已更新，当前输入保留。', 'The price configuration was updated. Your edits are retained.')
      : '售卖配置已更新，当前输入保留。'}
      <Button theme="borderless" disabled={busy} onClick={() => { setRevision(row.revision); setPreview(null); }}>按最新版本重新核对</Button>
    </Notice>}
    <RetailPriceFields state={state} rows={editing ? draft : modelPriceRows(row.price)} readOnly={!editing}
      onEdit={() => ops.go({ edit:'1' }, { preserveScroll: true })} ops={{ ...ops, can: ops.can && !busy }} prefix={priceLabel} pricingOnly={pricingOnly}
      setRows={update => { setDraft(update); setPreview(null); ops.dirty(true); ops.setError(''); }}/>
    {editing && preview && <Notice>
      <Typography.Title heading={5}>{t(priceLabel + '变更预览')}</Typography.Title>
      <Typography.Paragraph>{t('当前' + priceLabel)}{row.price ? ' v' + row.price.version : t('未配置')}</Typography.Paragraph>
      <QuoteItems items={row.price?.items || []}/>
      <Typography.Paragraph>{t('发布后' + priceLabel)}</Typography.Paragraph>
      <QuoteItems items={preview}/>
      {!pricingOnly && <Typography.Paragraph>发布后，已有订购组织的后续新请求也按新价格计费。</Typography.Paragraph>}
    </Notice>}
    {editing && <div className="ss-footer">
      <Button type="tertiary" disabled={busy} onClick={() => preview ? setPreview(null) : close(false)}>{preview ? '取消预览' : '取消'}</Button>
      <Button theme="solid" loading={busy} disabled={busy || stale} onClick={preview ? publish : previewQuote}>
        {t(preview ? '确认发布' + priceLabel : '预览变更')}
      </Button>
    </div>}
  </div>;
}

function SaleAudience({ state, row, ops, change, busy }) {
  const [tenantIds, setTenantIds] = useState(row.grayTenantIds);
  const [revision, setRevision] = useState(row.revision);
  const [preview, setPreview] = useState(false);
  const choices = useTenantsForSale(state), stale = revision !== row.revision;
  const canEditScope = row.stage === 'gray';
  const canSave = canEditScope && ops.can && !busy && !stale && hasValidTenants(tenantIds, choices);
  const changed = tenantIds.length !== row.grayTenantIds.length || tenantIds.some(id => !row.grayTenantIds.includes(id));
  const current = modelServiceSaleAudience(state, row);
  const submit = async () => {
    const result = await change({ action: 'scope', serviceId: row.id, revision, grayTenantIds: tenantIds });
    if (result) {
      setRevision(result.revision);
      setPreview(false);
      ops.dirty(false);
    }
  };
  return <div className="ss-body">
    <Typography.Text>当前范围：{current}</Typography.Text>
    {canEditScope && <>
      {stale && <Notice error>售卖配置已更新，当前输入保留。
        <Button theme="borderless" disabled={busy} onClick={() => { setRevision(row.revision); setPreview(false); }}>按最新范围重新核对</Button>
      </Notice>}
      <TenantPicker choices={choices} tenantIds={tenantIds} disabled={!ops.can || busy} change={ids => { setTenantIds(ids); ops.dirty(true); }}/>
      <div className="ss-footer"><Button theme="solid" disabled={!canSave || !changed} onClick={() => setPreview(true)}>预览变更</Button></div>
    </>}
    {preview && <Modal title="确认销售对象变更" description={row.callId} onClose={() => !busy && setPreview(false)} footer={<>
      <Button disabled={busy} onClick={() => setPreview(false)}>返回修改</Button>
      <Button theme="solid" loading={busy} disabled={!canSave} onClick={submit}>确认保存</Button>
    </>}>
      <p>当前范围：{current}</p>
      <p>调整后：{salesAudienceLabel(state, { openScope: 'selected', tenantIds })}</p>
      {ops.error && <Notice error>{ops.error}</Notice>}
    </Modal>}
  </div>;
}

export function ModelServiceSaleDetail({ state, row, ops, change, busy, tab, pricingOnly, authorizationAction, authorizationTargets, authorizationStatus }) {
  const labelWithDetail = useDisplayLabel();
  const t = useChannelText();
  const tabLabel = (Icon, label) => <span className="channel-workspace-tab-label"><Icon size={16} aria-hidden="true"/>{t(label)}</span>;
  const priceLabel = pricingOnly ? '模型内部价' : '模型刊例价';
  const priceVersionLabel = priceLabel + '版本';
  return <div className="ss-body">
    {authorizationAction && <div>{authorizationAction}</div>}
    <Descriptions className="sp-detail-facts" style={{gridTemplateColumns:undefined}} data={[
      { key: '模型服务 ID', value: <CopyId value={modelServiceDisplayId(row.id)} label="模型服务 ID"/> },
      { key: '模型 ID', value: <CopyId value={row.callId} label="模型 ID"/> },
      { key: '服务状态', value: <AdminStatus value={serviceStatus(row.service)}/> },
      ...(!pricingOnly ? [{ key: '售卖状态', value: <Space><AdminStatus value={row.status}/>{!row.price && <AdminStatus value="不可售"/>}</Space> }]
        : authorizationTargets ? [{ key: t('授权状态', 'Authorization Status'), value: <AdminStatus value={authorizationStatus}/> }] : []),
      { key: priceVersionLabel, value: row.price ? `v${row.price.version}` : '待配置' },
    ].map(entry => ({ ...entry, style: { gridTemplateColumns: 'minmax(0, 1fr)' } }))}/>
    <Tabs activeKey={tab} keepDOM={false} onChange={item => ops.go({ tab: item, edit: null }, { preserveScroll: true })}>
      <Tabs.TabPane itemKey="pricing" tab={tabLabel(Tag, priceLabel)}>
        {authorizationTargets
          ? <InternalPriceQuote key={row.id + ':' + ops.params.get('edit')} state={state} row={row} ops={ops} change={change} busy={busy}/>
          : <SaleQuote key={row.id + ':' + ops.params.get('edit')} state={state} row={row} ops={ops} change={change} busy={busy} pricingOnly={pricingOnly}/>}
      </Tabs.TabPane>
      {(!pricingOnly || authorizationTargets) && <Tabs.TabPane itemKey="scope" tab={tabLabel(UserRound, authorizationTargets ? '授权对象' : '销售对象')}>
        {authorizationTargets || <SaleAudience key={row.id} state={state} row={row} ops={ops} change={change} busy={busy}/>}
      </Tabs.TabPane>}
      <Tabs.TabPane itemKey="history" tab={tabLabel(History, '变更记录')}>
        <div className="ss-tab-content ss-body">
          {authorizationTargets ? (row.prices.length ? row.prices.slice().reverse().map(version => <section key={version.id} className="sp-price-history-version">
            <div className="ss-section-bar">
              <Typography.Text strong>{labelWithDetail('v' + version.version, version.id)}</Typography.Text>
              <Typography.Text type="secondary">{t('生效时间')} {displayTime(version.effectiveAt)}</Typography.Text>
            </div>
            <InternalPriceItems items={version.items}/>
          </section>) : <Typography.Text type="secondary">{t('尚无模型内部价版本', 'No internal price versions')}</Typography.Text>) : <>
          <Typography.Title heading={5}>{t(priceVersionLabel)}</Typography.Title>
          <Table size="small" rowKey="id" pagination={false} scroll={{x:760,y:420}} empty={t('尚无' + priceVersionLabel + '。')}
            dataSource={row.prices.slice().reverse()} columns={[
              { title: priceVersionLabel + ' ID', dataIndex: 'id', width: 280, render: value => <CopyId value={value} label={priceVersionLabel + ' ID'}/> },
              { title: '版本', dataIndex: 'version', width: 80 },
              { title: '生效时间', dataIndex: 'effectiveAt', width: 180, render: displayTime },
              { title: '计费项与' + priceLabel, render: (_, price) => <QuoteItems items={price.items}/> },
            ]}/></>}
        </div>
      </Tabs.TabPane>
    </Tabs>
  </div>;
}

export function ModelServiceSaleStatusDialog({ state, row, ops, stage, revision, change, busy, close, configure }) {
  const t = useChannelText();
  const [tenantIds, setTenantIds] = useState(row.grayTenantIds);
  const pause = stage === 'pause', gray = stage === 'gray';
  const title = pause ? '停售' : gray ? '灰度开售' : '开售';
  const choices = useTenantsForSale(state), stale = revision !== row.revision;
  const checks = gray ? [...row.checks, { label: '销售对象有效', passed: hasValidTenants(tenantIds, choices) }] : row.checks;
  const targets = {
    service: () => ops.go({ service: row.id, returnTo: location.hash }, { base: 'listing-new', reset: true }),
    pricing: () => configure(row),
    cost: check => ops.go({
      ...(check.connectionId && { connection: check.connectionId, tab: 'model-costs', modelCost: check.upstreamId }), returnTo: location.hash,
    }, { base: 'providers-reference', reset: true }),
  };
  return <AdminModal visible width={`min(${pause ? 580 : 600}px, calc(100vw - 32px))`} centered title={t(title)}
    onCancel={() => !busy && close()} footer={<>
    <Button disabled={busy} onClick={close}>{t('取消')}</Button>
    <Button theme="solid" type={pause ? 'danger' : 'primary'} loading={busy}
      disabled={!ops.can || busy || stale || !pause && checks.some(check => !check.passed && !check.warning)} onClick={async () => {
        const result = await change({
          action: pause ? 'pause' : 'start', serviceId: row.id, revision,
          ...(!pause && { stage }), ...(gray && { grayTenantIds: tenantIds }),
        });
        if (result) close();
      }}>{t('确认' + title)}</Button>
  </>}>
    <div className="sp-listing-dialog">
      <div className="sp-listing-service">
        <strong>{row.modelName}</strong>
        <span>{t('模型服务 ID')}：{modelServiceDisplayId(row.id)}</span>
      </div>
      {pause ? <p>{t('停售后暂停新订购，已有订单与调用权限继续有效。')}</p> : <>
        {gray ? <TenantPicker choices={choices} tenantIds={tenantIds} disabled={busy || !ops.can} change={setTenantIds}/>
          : <div className="sp-listing-scope"><span>{t('销售对象')}</span><strong>{t('全部客户', 'All Customers')}</strong></div>}
        <section className="sp-listing-checks">
          <h3>{t('开售检查', 'Sale Checks')}</h3>
          {checks.map(check => <div className="sp-listing-check" key={check.upstreamId || check.label}>
            <span>{t(check.label)}</span>
            <Space wrap>
              <AdminStatus value={check.passed ? '通过' : check.warning ? '需关注' : '待验证'}/>
              {!check.passed && targets[check.target] && <Button theme="borderless" disabled={busy}
                onClick={() => { close(); targets[check.target](check); }}>{t('前往配置')}</Button>}
            </Space>
          </div>)}
        </section>
      </>}
      {stale && <Notice error>售卖配置已更新，请关闭后重新核对。</Notice>}
      {ops.error && <Notice error>{ops.error}</Notice>}
    </div>
  </AdminModal>;
}
