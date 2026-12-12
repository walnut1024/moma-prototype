import { approvalSubmissionHandled } from './admin-client.mjs';
import Table from './AdminTable';
import AdminCollapsePanel from './AdminCollapsePanel';
import { activeAdmin } from '../linked-accounts.mjs';
import { readLinkedState } from '../service-access.mjs';
import { Children, Fragment, isValidElement, useEffect, useRef, useState } from 'react';
import { Input, Toast } from './xa24/HaloUI.jsx';
import { Collapse } from './xa24/HaloUI.jsx';
import { IconSearch } from './xa24/HaloIcons.jsx';
import { CopyId, Modal as ServiceModal, Notice, serviceOperationsUi } from './ServiceUI';
import { canMutate } from './store';
import { modelOperationTarget } from './model-operation-history';
import './model-operations.css';
import './semi-onboarding.css';

export { Notice, CopyId };
export function SearchBox({ value, onChange, placeholder = '搜索模型展示名称 / 模型 ID / 作者' }) { return <Input className="mo-search" prefix={<IconSearch aria-hidden="true"/>} aria-label={placeholder} placeholder={placeholder} value={value} onChange={onChange}/>; }
export function GridTable({ headings, children, empty, emptyMessage = '没有符合条件的记录', className = '', scrollProps }) {
  const rows = Children.toArray(children).filter(child => isValidElement(child) && child.type === Row);
  const cellsOf = row => Children.toArray(row.props.children).flatMap(node => {
    if (!isValidElement(node)) return [];
    if (node.type === Fragment) return cellsOf({ props: { children: node.props.children } });
    return node.type === Cell ? [{ children: node.props.children, colSpan: node.props.colSpan, rowSpan: node.props.rowSpan, className: node.props.className }] : [];
  });
  // HTML 表格列游标算法：单元格顺序填充，rowSpan/colSpan 占位让后续行跳过对应列
  const occupied = [];
  const grid = rows.map(() => ({}));
  rows.forEach((row, r) => {
    occupied[r] = occupied[r] || [];
    let cursor = 0;
    for (const cell of cellsOf(row)) {
      while (occupied[r][cursor]) cursor++;
      const span = cell.colSpan ?? 1, depth = cell.rowSpan ?? 1;
      for (let i = 0; i < depth; i++) for (let j = 0; j < span; j++) { occupied[r + i] = occupied[r + i] || []; occupied[r + i][cursor + j] = true; }
      grid[r][cursor] = cell;
      cursor += span;
    }
  });
  const dataSource = rows.map((row, index) => ({ key: row.key ?? index, grid: grid[index] }));
  const columns = headings.map((title, index) => ({ title, dataIndex: String(index), render: (_, record) => {
    const cell = record.grid?.[index];
    if (!cell) return { children: null, props: { colSpan: 0 } };
    const props = { ...(cell.colSpan != null ? { colSpan: cell.colSpan } : {}), ...(cell.rowSpan != null ? { rowSpan: cell.rowSpan } : {}), ...(cell.className ? { className: cell.className } : {}) };
    return { children: cell.children, props };
  } }));
  return <div {...scrollProps} className="mo-table-scroll"><Table size="small" className={`mo-table ${className}`} columns={columns} dataSource={dataSource} pagination={false} empty={empty ? emptyMessage : ' '}/></div>;
}
export function Row({ children }) { return <>{children}</>; }
export function Cell({ children }) { return <>{children}</>; }
export function Disclosure({ title, children, defaultOpen = false, className }) {
  return <Collapse className={className} defaultActiveKey={defaultOpen ? ['content'] : []} keepDOM>
    <AdminCollapsePanel itemKey="content" header={title}>{children}</AdminCollapsePanel>
  </Collapse>;
}
export function Modal({ title, description, children, onClose, wide, drawer = false, drawerSide = 'right', footer, className = '' }) { return <ServiceModal title={title} description={description ?? '请核对当前配置后继续。'} onClose={onClose} wide={wide} drawer={drawer} drawerSide={drawerSide} footer={footer} className={className}>{children}</ServiceModal>; }
export function useOperations({ state, transact, conflict, reload, notify = message => Toast.success(message), renderLeaveDialog = serviceOperationsUi.renderLeaveDialog }, base) {
  const [params, setParams] = useState(() => new URLSearchParams(location.hash.split('?')[1] || ''));
  const [dirty, setDirty] = useState(false), [leave, setLeave] = useState(null), [error, setError] = useState('');
  const running = useRef(false);
  const accepted = useRef(location.hash), bypass = useRef(false), dirtyRef = useRef(dirty); dirtyRef.current = dirty;
  const proceed = callback => { if (dirtyRef.current) setLeave(() => callback); else callback(); };
  useEffect(() => {
    const sync = () => { const next = location.hash; if (dirtyRef.current && !bypass.current) { history.replaceState(null, '', accepted.current); setLeave(() => () => { accepted.current = next; location.hash = next; setParams(new URLSearchParams(next.split('?')[1] || '')); }); } else { accepted.current = next; setParams(new URLSearchParams(next.split('?')[1] || '')); } };
    const guard = event => { if (dirtyRef.current) { event.preventDefault(); event.returnValue = ''; } };
    const click = event => { const target = event.target.closest('.v2-sidebar button, .v2-sidebar [role="tab"], .v2-sidebar a, .channel-management-tabs [role="tab"], [data-model-list-breadcrumb]'); if (dirtyRef.current && target && !bypass.current) { event.preventDefault(); event.stopPropagation(); setLeave(() => () => { bypass.current = true; target.click(); bypass.current = false; }); } };
    addEventListener('hashchange', sync); addEventListener('beforeunload', guard); document.addEventListener('click', click, true);
    return () => { removeEventListener('hashchange', sync); removeEventListener('beforeunload', guard); document.removeEventListener('click', click, true); };
  }, []);
  const go = (patch, options = {}) => {
    const navigate = () => {
      const next = new URLSearchParams(options.reset ? undefined : params);
      Object.entries(patch).forEach(([key, value]) => value == null ? next.delete(key) : next.set(key, value));
      const hash = `#/admin-2/${options.base || base}${next.size ? '?' + next : ''}`;
      accepted.current = hash;
      setError('');
      setDirty(false);
      dirtyRef.current = false;
      if (!options.replace) {
        location.hash = hash;
        if (!options.preserveScroll) window.scrollTo(0, 0);
      } else if (location.hash !== hash) {
        const oldURL = location.href;
        history.replaceState(null, '', hash);
        // Replacing the address does not notify the shared admin navigation.
        window.dispatchEvent(new HashChangeEvent('hashchange', { oldURL, newURL: location.href }));
      }
      setParams(next);
    };
    if (options.saved) navigate(); else proceed(navigate);
  };
  const isCurrent = () => { if(state.cloudOperations)return !conflict && canMutate(state.currentRole,{type:'modelOperations'}); try { const fresh = readLinkedState(); const account = activeAdmin(fresh); return fresh.revision === state.revision && account.id === state.adminSession?.accountId && canMutate(account.role, { type: 'modelOperations' }); } catch { return false; } };
  const can = !conflict && !state.storageError && isCurrent();
  const run = async (operation, data = {}, modelId, legacy = false, { silent = false } = {}) => { if(running.current)return null;running.current=true;try { if (!can) throw new Error(conflict ? '请先载入最新数据，再保存配置；当前输入保留' : '当前无法保存，请检查角色权限和数据状态'); const next = await transact({ type: legacy ? 'modelOperation' : 'modelOperations', operation, modelId, data }); setError(''); setDirty(false); dirtyRef.current = false; if (!silent) notify(next.audits[0].action + '成功'); return next; } catch (issue) {
    if (approvalSubmissionHandled(issue)) {
      if (issue.approval) { setDirty(false); dirtyRef.current = false; }
      return null;
    }
    let message = issue instanceof Error ? issue.message : String(issue);
    const target = modelOperationTarget(state, modelId, data);
    if (can && isCurrent() && target && operation !== 'recordFailedOperation') {
      try { await transact({ type: 'modelOperations', operation: 'recordFailedOperation', modelId: target, data: { operation, reason: message.slice(0, 500) } }); }
      catch { message += '；失败记录未能保存，当前输入保留。'; }
    }
    setError(message); return null;
  } finally { running.current=false; } };
  const cancelLeave = () => setLeave(null);
  const discardLeave = () => { const next = leave; setLeave(null); setDirty(false); dirtyRef.current = false; next(); };
  const leaveDialog = leave && (renderLeaveDialog ? renderLeaveDialog({ cancel: cancelLeave, discard: discardLeave }) : null);

  return { params, go, proceed, dirty: setDirty, hasUnsaved: () => dirtyRef.current, can, isCurrent, run, error, setError, leaveDialog, conflict, reload };
}
