import { useCallback, useEffect, useRef, useState } from 'react';
import { ClipboardCheck } from 'lucide-react';
import { cloudAdminRequest } from './admin-client.mjs';
import { AdminModal } from './AdminOverlay.jsx';
import Table from './AdminTable.jsx';
import { Banner, Button, Form, Space, TextArea, Toast, Typography } from './xa24/HaloUI.jsx';
import './admin-approvals.css';

const endpoint = '/approvals';
const updatedEvent = 'moma:approval-changed';

function notifyUpdates(previous, current) {
  const oldById = new Map((previous.records ?? []).map(record => [record.id, record]));
  const updates = (current.records ?? []).flatMap(record => {
    const old = oldById.get(record.id);
    const label = record.canApprove && !old?.canApprove ? '待你审批'
      : record.canApply && !old?.canApply ? '待你确认生效'
      : record.mine && old && (record.approvalStatus !== old.approvalStatus || record.executionStatus !== old.executionStatus)
        ? '申请进度已更新' : '';
    return label ? [{ number: record.number || record.id, label }] : [];
  });
  if (updates.length === 1) Toast.info(`${updates[0].number} ${updates[0].label}`);
  else if (updates.length > 1) Toast.info(`有 ${updates.length} 条审批更新`);
}

export function useAdminApprovals(accountId) {
  const [state, setState] = useState({});
  const request = useRef(null);
  const previous = useRef(null);
  const refresh = useCallback(async (silent = false) => {
    if (!accountId) return;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    try {
      const data = await cloudAdminRequest(endpoint, { signal: controller.signal });
      if (!controller.signal.aborted) {
        if (previous.current?.accountId === accountId && silent !== true) notifyUpdates(previous.current.data, data);
        previous.current = { accountId, data };
        setState({ accountId, data });
      }
    } catch (error) {
      if (!controller.signal.aborted) setState(current => ({
        accountId, data: current.accountId === accountId ? current.data : null, error: error.message,
      }));
    }
  }, [accountId]);

  useEffect(() => {
    if (!accountId) return;
    const refreshVisible = () => { if (!document.hidden) void refresh(); };
    void refresh();
    window.addEventListener(updatedEvent, refresh);
    window.addEventListener('focus', refreshVisible);
    const timer = setInterval(refreshVisible, 30_000);
    return () => {
      request.current?.abort();
      previous.current = null;
      window.removeEventListener(updatedEvent, refresh);
      window.removeEventListener('focus', refreshVisible);
      clearInterval(timer);
    };
  }, [accountId, refresh]);

  return state.accountId === accountId
    ? { data: state.data, error: state.error, refresh }
    : { refresh };
}

export const writeAdminApproval = body => cloudAdminRequest(endpoint, { method: 'POST', body });

export function AdminApprovalEntry({ approvals, active, english, open }) {
  const count = approvals?.pendingCount ?? 0;
  if (!approvals || !(count || approvals.available?.length || approvals.records?.length)) return null;
  const label = english ? 'Approvals' : '审批';
  return <button type="button" className="v2-approval-entry" aria-current={active ? 'page' : undefined}
    aria-label={count ? (english ? `Approvals, ${count} pending` : `审批，${count} 条待办`) : label}
    onClick={open}><ClipboardCheck size={15} aria-hidden="true"/>{label}
    {count > 0 && <span aria-hidden="true">{count}</span>}</button>;
}

function valueText(value) {
  if (value == null || value === '') return '—';
  if (typeof value === 'boolean') return value ? '是' : '否';
  if (Array.isArray(value)) return value.map(valueText).join('、') || '—';
  if (typeof value === 'object') return Object.entries(value).map(([name, nested]) => `${name} ${valueText(nested)}`).join('，') || '—';
  return String(value);
}

export function ApprovalDiff({ changes, before, after }) {
  const attributes = value => value == null ? {} : typeof value === 'object' && !Array.isArray(value) ? value : { 变更值: value };
  const previous = attributes(before);
  const next = attributes(after);
  const rows = Array.isArray(changes) && changes.length
    ? changes.map((change, index) => ({
      id: String(index), name: change.label ?? change.field ?? change.name ?? '变更值',
      before: change.before, after: change.after,
    }))
    : [...new Set([...Object.keys(previous), ...Object.keys(next)])].map(name => ({
      id: name, name, before: previous[name], after: next[name],
    })).filter(row => JSON.stringify(row.before) !== JSON.stringify(row.after));
  const columns = [
    { title: '变更项', dataIndex: 'name' },
    { title: '当前值', dataIndex: 'before', render: valueText },
    { title: '拟改值', dataIndex: 'after', render: valueText },
  ];
  return rows.length ? <Table aria-label="变更对照" rowKey="id" columns={columns} dataSource={rows} pagination={false}/> : null;
}

export function AdminApprovalPrompt() {
  const [request, setRequest] = useState(null);
  const [reason, setReason] = useState('');
  const pending = useRef(null);
  useEffect(() => {
    const open = event => {
      event.preventDefault();
      if (pending.current) { event.detail.reject(); return; }
      pending.current = event.detail;
      setReason('');
      setRequest(event.detail);
    };
    const submitted = event => {
      if (!event.detail?.approval) return;
      const number = event.detail.approval.number || event.detail.approval.id;
      Toast.success(number ? `已提交审批 ${number}` : '已提交审批');
    };
    window.addEventListener('moma:approval-required', open);
    window.addEventListener(updatedEvent, submitted);
    return () => {
      window.removeEventListener('moma:approval-required', open);
      window.removeEventListener(updatedEvent, submitted);
      pending.current?.reject();
      pending.current = null;
    };
  }, []);
  if (!request) return null;

  const complete = accepted => {
    const current = pending.current;
    if (!current) return;
    pending.current = null;
    setRequest(null);
    if (accepted) current.resolve(reason.trim());
    else current.reject();
  };
  const title = request.title || request.ruleLabel || '变更需审批';
  return <AdminModal visible width="min(640px, calc(100vw - 32px))" title="提交审批"
    maskClosable={false} closeOnEsc onCancel={() => complete(false)}
    footer={<Space><Button onClick={() => complete(false)}>取消</Button>
      <Button theme="solid" disabled={!reason.trim()} onClick={() => complete(true)}>提交审批</Button></Space>}>
    <div className="v2-approval-dialog">
      <Banner type="info" closeIcon={null} title={title} description={request.ruleLabel && request.ruleLabel !== title ? request.ruleLabel : undefined}/>
      <ApprovalDiff changes={request.changes} before={request.before} after={request.after}/>
      {!!request.approverNames?.length && <Typography.Text>审批人　{request.approverNames.join('、')}</Typography.Text>}
      <Form.Slot label={{ text: '申请原因', name: 'approval-submit-reason', required: true }}>
        <TextArea id="approval-submit-reason" autoFocus maxLength={500} rows={3} aria-required="true"
          value={reason} onChange={setReason} placeholder="说明变更原因和预期影响"/>
      </Form.Slot>
    </div>
  </AdminModal>;
}
