import { useState } from 'react';
import { Button, Input, Select } from './xa24/HaloUI.jsx';
import { AdminModal } from './AdminOverlay';
import { Field, Notice } from './ServiceUI';
import { supplierProtocolOptions, validateOffer } from './supplier-offer-fields';
import { modelTypeLabel } from '../model-types.mjs';
import { PROTOCOL_ENDPOINT_LABEL, protocolAndEndpoint, workbenchProtocolLabel } from './workbench-protocol';

export function SupplierOfferEditor({ offer, provider, ops, close }) {
  const protocols = supplierProtocolOptions(offer.type);
  const options = protocols.map(({ label, name }) => ({ value: label, label: name }));
  const blank = () => ({ upstream: '', protocol: protocols[0]?.label, url: '' });
  const [draft, setDraft] = useState(() => ({ ...offer, bindings:offer.bindings.length ? offer.bindings : [blank()] }));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const bindings = value => setDraft({ ...draft, bindings:value });
  const change = (index, patch) => bindings(draft.bindings.map((row,i) => i === index ? { ...row,...patch } : row));
  async function save() {
    setBusy(true);
    try {
      validateOffer(draft, provider);
      if (await ops.run('supplierOffersSave', { providerId:provider.id, offers:[draft] })) close();
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  return <AdminModal visible title="编辑供应模型" width={800} onCancel={() => !busy && close()} onOk={save} okText="保存" confirmLoading={busy}>
    <Field label="模型展示名称"><Input value={draft.name} onChange={name => setDraft({ ...draft,name })}/></Field>
    <Field label="模型编码">{draft.code}</Field><Field label="模型类型">{modelTypeLabel(draft.type)}</Field>
    {draft.bindings.map((row, i) => {
      const format = protocols.find(item => item.label === row.protocol);
      const choices = format || !row.protocol ? options : [
        { value: row.protocol, label: workbenchProtocolLabel(row.protocol), disabled: true }, ...options,
      ];
      const path = format?.path.replace('{model}', encodeURIComponent((row.upstream || 'model-id').toWellFormed()));
      return <div key={i}>
        <Field label="上游模型 ID"><Input value={row.upstream} onChange={upstream => change(i,{ upstream })}/></Field>
        <Field label="模型接口格式"><Select aria-label="模型接口格式" value={row.protocol} optionList={choices}
          onChange={protocol => change(i,{ protocol })}/></Field>
        <Field label="完整请求地址"><Input value={row.url} placeholder={path ? 'https://api.example.com' + path : undefined}
          onChange={url => change(i,{ url })}/></Field>
        <Field label={PROTOCOL_ENDPOINT_LABEL}><span style={{ overflowWrap: 'anywhere' }}>{protocolAndEndpoint(row.protocol,row.url)}</span></Field>
        <Button disabled={draft.bindings.length === 1} onClick={() => bindings(draft.bindings.filter((_,j) => j !== i))}>移除此地址</Button>
      </div>;
    })}
    <Button disabled={!options.length} onClick={() => bindings([...draft.bindings,blank()])}>添加接口格式地址</Button>
    {(error || ops.error) && <Notice error>{error || ops.error}</Notice>}
  </AdminModal>;
}
