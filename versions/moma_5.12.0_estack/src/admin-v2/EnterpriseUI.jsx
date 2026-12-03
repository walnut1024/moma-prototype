import AdminStatus from './AdminStatus';
import Table from './AdminTable';
import Descriptions from './AdminDescriptions';
import { Typography } from './xa24/HaloUI.jsx';
import { AdminModal as Modal } from './AdminOverlay';
import './semi-enterprise.css';

export function EnterpriseStatus({ value, enterprise = false }) {
  const label = value === '正常' ? '已启用' : value === '停用' ? enterprise ? '已冻结' : '已停用' : value;
  return <AdminStatus value={label}/>;
}

export function EnterpriseFacts({ rows }) {
  return <Descriptions align="left" data={rows.map(([key, value]) => ({ key, value: value ?? '—' }))}/>;
}

export function EnterpriseTable({ columns, rows, empty, pagination = false, minWidth = 680 }) {
  return <Table size="small" rowKey="id" columns={columns.map((column, index) =>
    ({ ...(typeof column === 'string' ? { title: column } : column), key: index, render: (_, row) => row.cells[index] }))}
    dataSource={rows} scroll={{ x: `max(100%, ${minWidth}px)` }} pagination={pagination} empty={empty}/>;
}

export function EnterpriseDialog({ title, description, close, children, wide = false, width = wide ? 840 : 620, closeOnEsc = true, footer = null }) {
  return <Modal visible title={title} width={`min(${width}px, calc(100vw - 32px))`}
    onCancel={close} maskClosable={false} footer={footer} closeOnEsc={closeOnEsc}>
    <div className="admin-analytics-fields admin-enterprise-dialog">
      {description && <Typography.Paragraph type="secondary">{description}</Typography.Paragraph>}
      {children}
    </div>
  </Modal>;
}
