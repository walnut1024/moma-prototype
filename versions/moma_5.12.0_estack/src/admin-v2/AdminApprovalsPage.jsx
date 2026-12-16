import { useDisplayLabel } from './channel-language';
import { useRef, useState } from 'react';
import { IconPlus, IconSearch } from './xa24/HaloIcons.jsx';
import {
  Banner, Button, Card, Checkbox, DatePicker, Empty, Form, Input, Select,
  Space, Spin, Switch, Tabs, TextArea, Timeline, Toast, Typography,
} from './xa24/HaloUI.jsx';
import AdminPageHeading from './AdminPageHeading.jsx';
import AdminStatus from './AdminStatus.jsx';
import Table from './AdminTable.jsx';
import { AdminModal, AdminSideSheet } from './AdminOverlay.jsx';
import { ApprovalDiff, writeAdminApproval } from './AdminApprovalEntry.jsx';
import { cloudAdminRequest } from './admin-client.mjs';
import { cacheLicense } from '../deployment-license.mjs';
import { adminApprovalPoints } from './approval-points.mjs';
import { ADMIN_ROLE_LABELS } from './admin-accounts.js';
import { DEFAULT_PAGE_SIZE, PAGE_SIZES } from '../components/FilterControls.jsx';

const approvalStatuses = { pending: '待审批', approved: '已通过', rejected: '已驳回', withdrawn: '已撤回', terminated: '已终止' };
const executionStatuses = { none: '未执行', ready: '待生效', running: '生效中', applied: '已生效', failed: '生效失败', conflict: '版本冲突', cancelled: '执行已取消' };
const approvalColors = { pending: 'orange', approved: 'green', rejected: 'red' };
const executionColors = { ready: 'orange', running: 'blue', applied: 'green', failed: 'red', conflict: 'red' };
const nodeStatuses = { pending: '待审批', approved: '已通过', rejected: '已驳回', cancelled: '已取消' };
const eventLabels = {
  submit: '提交审批', submitted: '提交审批', approve: '通过审批', approved: '通过审批',
  reject: '驳回审批', rejected: '驳回审批', withdraw: '撤回申请', withdrawn: '撤回申请',
  terminate: '终止办理', terminated: '终止办理', apply: '确认生效', applied: '变更已生效',
  failed: '生效失败', conflict: '版本冲突', cancelled: '取消执行',
};
const decisionButtons = {
  approve: '通过', reject: '驳回', apply: '确认生效', withdraw: '撤回', terminate: '终止办理',
};
const decisionPrompts = {
  apply: '确认应用此单中已审批的变更？',
  withdraw: '确认撤回这条申请？',
  terminate: '终止后，此申请结束办理。',
};
const sourceName = record => record.scope === 'cross' ? '租户申请' : '平台内部';
const dateFormat = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Shanghai' });
const dayFormat = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' });
const displayDate = date => Number.isFinite(Date.parse(date)) ? dateFormat.format(new Date(date)) : '—';
const asDate = date => Number.isFinite(Date.parse(date)) ? dayFormat.format(new Date(date)) : '';
const labelOptions = entries => entries.map(([value, label]) => ({ value, label }));
const all = label => ({ value: '', label });

function approvalState(record) {
  if (record.approvalStatus === 'pending' && record.scope === 'cross') {
    return record.stage === 'tenant' ? '待租户预审' : '待平台审批';
  }
  return approvalStatuses[record.approvalStatus] ?? '—';
}

function filterRecords(records, filters) {
  const { query, ruleId, source, approval, execution, dates } = filters;
  const term = query.trim().toLowerCase();
  const days = dates.map(value => typeof value === 'string' ? value.slice(0, 10) : asDate(value));
  return records.filter(record => {
    const day = asDate(record.createdAt);
    return (!term || [record.number, record.title, record.target, record.tenantName].join(' ').toLowerCase().includes(term))
      && (!ruleId || record.ruleId === ruleId)
      && (!source || record.scope === source)
      && (!approval || record.approvalStatus === approval)
      && (!execution || record.executionStatus === execution)
      && (!days[0] || day >= days[0]) && (!days[1] || day <= days[1]);
  });
}

const blankFilters = { query: '', ruleId: '', source: '', approval: '', execution: '', dates: [] };
function ApprovalList({ records, rules, showResults, handled, onOpen }) {
  const [draft, setDraft] = useState(blankFilters);
  const [filters, setFilters] = useState(blankFilters);
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(DEFAULT_PAGE_SIZE);
  const labels = new Map(rules.map(rule => [rule.id, rule.title]));
  for (const record of records) if (record.ruleTitle) labels.set(record.ruleId, record.ruleTitle);
  const ruleOptions = labelOptions([...labels]);
  const update = (key, value) => setDraft(current => ({ ...current, [key]: value }));
  const rows = filterRecords(records, filters).sort((a, b) => showResults || handled
    ? Date.parse(b.updatedAt || b.createdAt) - Date.parse(a.updatedAt || a.createdAt)
    : Date.parse(a.createdAt) - Date.parse(b.createdAt));
  const resultsPage = Math.min(page, Math.max(1, Math.ceil(rows.length / size)));
  const columns = [
    { title: '申请单号', dataIndex: 'number', render: (number, record) =>
      <Button size="small" theme="borderless" onClick={() => onOpen(record.id)}>{number || record.id}</Button> },
    { title: '申请事项', dataIndex: 'title', render: (title, record) => <div className="v2-approval-subject">
      <Typography.Text strong>{title}</Typography.Text>
      {record.target && <Typography.Text size="small" type="tertiary">{record.target}</Typography.Text>}
    </div> },
    { title: '申请类型', dataIndex: 'ruleId', render: value => labels.get(value) || '—' },
    { title: '申请人', dataIndex: 'applicantName' },
    { title: '来源', key: 'source', render: (_, record) => sourceName(record) },
    { title: '审批状态', dataIndex: 'approvalStatus', render: (value, record) => <AdminStatus value={approvalState(record)} color={approvalColors[value]}/> },
    { title: '生效状态', dataIndex: 'executionStatus', render: value => <AdminStatus value={executionStatuses[value]} color={executionColors[value]}/> },
    { title: showResults || handled ? '更新时间' : '提交时间', dataIndex: showResults || handled ? 'updatedAt' : 'createdAt',
      render: (value, record) => <span className="v2-approval-date">{displayDate(value || record.createdAt)}</span> },
    { title: '操作', key: 'actions', render: (_, record) => <Button size="small" theme="borderless"
      onClick={() => onOpen(record.id)}>{record.canApprove || record.canApply ? '处理' : '详情'}</Button> },
  ];
  const apply = () => { setFilters(draft); setPage(1); };
  const reset = () => { setDraft(blankFilters); setFilters(blankFilters); setPage(1); };
  return <>
    <div className="admin-list-toolbar v2-approval-toolbar" role="group" aria-label="申请筛选">
      <Input prefix={<IconSearch aria-hidden="true"/>} showClear value={draft.query} onChange={value => update('query', value)}
        onEnterPress={apply} aria-label="搜索申请" placeholder="搜索单号、申请标题或对象"/>
      <Select aria-label="申请类型" value={draft.ruleId} onChange={value => update('ruleId', value)}
        optionList={[all('全部类型'), ...ruleOptions]}/>
      <Select aria-label="申请来源" value={draft.source} onChange={value => update('source', value)}
        optionList={[all('全部来源'), { value: 'admin', label: '平台内部' }, { value: 'cross', label: '租户申请' }]}/>
      {showResults && <>
        <Select aria-label="审批状态" value={draft.approval} onChange={value => update('approval', value)}
          optionList={[all('审批状态'), ...labelOptions(Object.entries(approvalStatuses))]}/>
        <Select aria-label="生效状态" value={draft.execution} onChange={value => update('execution', value)}
          optionList={[all('生效状态'), ...labelOptions(Object.entries(executionStatuses))]}/>
      </>}
      <DatePicker aria-label="提交时间" type="dateRange" format="yyyy-MM-dd" value={draft.dates}
        onChangeWithDateFirst={false} onChange={value => update('dates', Array.isArray(value) ? value : [])}
        placeholder={['开始日期', '结束日期']}/>
      <Button theme="solid" onClick={apply}>查询</Button>
      <Button onClick={reset}>重置</Button>
    </div>
    <Table rowKey="id" aria-label="审批申请" columns={columns} dataSource={rows} empty="暂无符合条件的申请"
      scroll={{ x: 1050 }} pagination={{ currentPage: resultsPage, pageSize: size, showSizeChanger: true, pageSizeOpts: PAGE_SIZES,
        onPageChange: setPage, onPageSizeChange: next => { setSize(next); setPage(1); } }}/>
  </>;
}

function RuleEditor({ rule, people, inProgress, save, close }) {
  const [enabled, setEnabled] = useState(rule.enabled);
  const [approverIds, setApproverIds] = useState(rule.approverIds ?? []);
  const [executorId, setExecutorId] = useState(rule.executorId ?? '');
  const [query, setQuery] = useState('');
  const cross = rule.id === 'cross-model';
  const term = query.trim().toLowerCase();
  const eligible = people.filter(person => !rule.eligibleApproverIds || rule.eligibleApproverIds.includes(person.id));
  const executors = people.filter(person => rule.eligibleExecutorIds?.includes(person.id)
    ?? ['平台管理员', '系统管理员'].includes(person.role));
  const candidates = eligible.filter(person => !term || [person.name, person.account, ADMIN_ROLE_LABELS[person.role] || person.role].join(' ').toLowerCase().includes(term));
  const add = (id, checked) => setApproverIds(current => checked ? [...new Set([...current, id])] : current.filter(value => value !== id));
  const unavailable = approverIds.filter(id => !eligible.some(person => person.id === id));
  const valid = !enabled || (approverIds.length > 0 && !unavailable.length && (!cross || executors.some(person => person.id === executorId)));
  const submit = () => save({ action: 'saveRule', ruleId: rule.id, enabled, approverIds,
    ...(cross ? { executorId } : {}), expectedRevision: rule.revision });
  return <AdminSideSheet visible width="min(520px, 100vw)" title={cross ? '配置跨面受理' : '编辑审批规则'}
    maskClosable={false} closeOnEsc={!inProgress} onCancel={close} footer={<Space>
      <Button disabled={inProgress} onClick={close}>取消</Button>
      <Button theme="solid" loading={inProgress} disabled={!valid || inProgress} onClick={submit}>保存设置</Button>
    </Space>}>
    <div className="v2-approval-dialog">
      <div>
        <Typography.Title heading={4}>{rule.title}</Typography.Title>
        {rule.description && <Typography.Paragraph type="secondary">{rule.description}</Typography.Paragraph>}
      </div>
      <Space><Switch checked={enabled} onChange={setEnabled} aria-label="启用审批规则"/>{enabled ? '已开启' : '已关闭'}</Space>
      {(rule.savedEnabled ?? rule.enabled) && !enabled && <Banner type="warning" closeIcon={null}
        description="关闭后仅影响新申请。已有申请继续按提交时的规则办理。"/>}
      <Form.Slot label={{ text: '审批人', name: 'v2-rule-approvers', required: enabled }}>
        <Input id="v2-rule-approvers" prefix={<IconSearch aria-hidden="true"/>} showClear
          value={query} onChange={setQuery} placeholder="搜索姓名、账号或角色"/>
        <div className="v2-approval-people">
          {candidates.map(person => <div className="v2-approval-person" key={person.id}>
            <Checkbox checked={approverIds.includes(person.id)} onChange={event => add(person.id, event.target.checked)}>
              {person.name || person.id}
            </Checkbox>
            <Typography.Text type="tertiary" size="small">{ADMIN_ROLE_LABELS[person.role] || person.role}</Typography.Text>
          </div>)}
          {!candidates.length && <Empty description="暂无符合条件的后台账号"/>}
        </div>
        {unavailable.length > 0 && <Space wrap>
          <Typography.Text type="secondary">{unavailable.length} 名原审批人已停用或失去审批权限</Typography.Text>
          <Button size="small" theme="borderless" onClick={() => setApproverIds(ids => ids.filter(id => !unavailable.includes(id)))}>
            移除失效审批人
          </Button>
        </Space>}
        <Typography.Text size="small" type="secondary">
          {approverIds.length === 1 ? '仅配置一人时，该审批人发起的申请需要其他审批人。' : '任一审批人可办理。申请人须回避。'}
        </Typography.Text>
      </Form.Slot>
      {cross && <Form.Slot label={{ text: '授权执行人', id: 'v2-rule-executor', required: enabled }}>
        <Select aria-labelledby="v2-rule-executor" optionList={executors.map(person => ({ value: person.id, label: person.name || person.id }))}
          placeholder="选择具备单位授权权限的人员" value={executorId} onChange={setExecutorId}/>
      </Form.Slot>}
    </div>
  </AdminSideSheet>;
}

function Rules({ rules, people, open }) {
  const names = new Map(people.map(person => [person.id, person.name || person.id]));
  const columns = [
    { title: '审批事项', dataIndex: 'title', render: (value, rule) => <div className="v2-approval-subject">
      <Typography.Text strong>{value}</Typography.Text>
      {rule.description && <Typography.Text size="small" type="tertiary">{rule.description}</Typography.Text>}
    </div> },
    { title: '启用审批', dataIndex: 'enabled', render: (value, rule) =>
      <Switch size="small" checked={value} aria-label={`启用${rule.title}`}
        onChange={() => open({ rule, enabled: !value })}/> },
    { title: '审批人', dataIndex: 'approverIds', render: ids => ids?.map(id => names.get(id) || id).join('、') || '—' },
    { title: '操作', key: 'actions', render: (_, rule) => <Button theme="borderless" size="small"
      onClick={() => open({ rule })}>{rule.approverIds?.length ? '编辑' : '设置审批人'}</Button> },
  ];
  return <Table rowKey="id" aria-label="审批规则" columns={columns} dataSource={rules} pagination={false}/>;
}

function ApplicationPicker({ items, routes, close, onNavigate }) {
  const [query, setQuery] = useState('');
  const term = query.trim().toLowerCase();
  const available = items.filter(item => !term || item.title.toLowerCase().includes(term));
  return <AdminSideSheet visible width="min(520px, 100vw)" title="发起申请" closeOnEsc maskClosable={false}
    onCancel={close} footer={<Button onClick={close}>关闭</Button>}>
    <div className="v2-approval-dialog">
      <Input prefix={<IconSearch aria-hidden="true"/>} placeholder="搜索审批事项" aria-label="搜索审批事项" showClear
        value={query} onChange={setQuery}/>
      <div className="v2-approval-choices">{available.map(item => <section key={item.id}>
        <Typography.Title heading={4}>{item.title}</Typography.Title>
        <Space wrap>{routes(item).map(([name, destination]) => <Button key={destination} theme="borderless"
          onClick={() => { close(); onNavigate(destination); }}>{name}</Button>)}</Space>
      </section>)}</div>
      {!available.length && <Empty description="暂无可发起的审批事项"/>}
    </div>
  </AdminSideSheet>;
}

function ApprovalDetail({ record, title, editable, open, back, sourceRoute }) {
  const labelWithDetail = useDisplayLabel();
  const stages = { admin: '平台主管审批', platform: '平台审批', tenant: '租户预审' };
  const canResubmit = record.mine && (['rejected', 'withdrawn', 'terminated'].includes(record.approvalStatus)
    || ['conflict', 'cancelled'].includes(record.executionStatus));
  return <>
    <AdminPageHeading title={record.title} description={labelWithDetail(record.number || record.id, sourceName(record))}>
      <Space wrap>
        <Button onClick={back}>返回列表</Button>
        {canResubmit && sourceRoute && <Button theme="solid" onClick={sourceRoute}>返回业务页重新发起</Button>}
        {editable && record.canWithdraw && <Button onClick={() => open('withdraw')}>{record.approvalStatus === 'approved' ? '撤回执行' : '撤回申请'}</Button>}
        {editable && record.canTerminate && <Button type="danger" onClick={() => open('terminate')}>终止办理</Button>}
        {editable && record.canApprove && <>
          <Button type="danger" onClick={() => open('reject')}>驳回</Button>
          <Button theme="solid" onClick={() => open('approve')}>通过</Button>
        </>}
        {editable && record.canApply && <Button theme="solid" onClick={() => open('apply')}>
          {record.executionStatus === 'failed' ? '重试生效' : '确认生效'}
        </Button>}
      </Space>
    </AdminPageHeading>
    {record.executionStatus === 'conflict' && <Banner type="warning" closeIcon={null}
      description={record.executionMessage || '业务数据已变化，请回到原业务页比对当前配置后再提交。'}/>}
    {record.executionStatus === 'failed' && <Banner type="danger" closeIcon={null}
      description={record.executionMessage || '本次变更未生效。'}/>}
    <div className="v2-approval-detail">
      <Card title="申请内容">
        <dl className="v2-approval-metadata">
          <div><dt>审批状态</dt><dd><AdminStatus value={approvalState(record)} color={approvalColors[record.approvalStatus]}/></dd></div>
          <div><dt>生效状态</dt><dd><AdminStatus value={executionStatuses[record.executionStatus]} color={executionColors[record.executionStatus]}/></dd></div>
          <div><dt>申请事项</dt><dd>{title}</dd></div>
          <div><dt>变更对象</dt><dd>{record.target || '—'}</dd></div>
          <div><dt>申请人</dt><dd>{record.applicantName || '—'}</dd></div>
          <div><dt>提交时间</dt><dd>{displayDate(record.createdAt)}</dd></div>
          {record.tenantName && <div><dt>申请单位</dt><dd>{record.tenantName}</dd></div>}
        </dl>
        <Typography.Title heading={4}>申请原因</Typography.Title>
        <Typography.Paragraph className="v2-approval-reason">{record.reason || '—'}</Typography.Paragraph>
        <Typography.Title heading={4}>变更对照</Typography.Title>
        <ApprovalDiff changes={record.changes} before={record.before} after={record.after}/>
        {sourceRoute && !canResubmit && <div className="v2-approval-source"><Button theme="borderless" onClick={sourceRoute}>打开业务页面</Button></div>}
      </Card>
      <Card title="办理进度">
        {!!record.nodes?.length && <ul className="v2-approval-stages" aria-label="审批环节">
          {record.nodes.map(node => <li key={node.side + ':' + node.ruleId}>
            <Space wrap><Typography.Text strong>{node.title}</Typography.Text>
              <AdminStatus value={nodeStatuses[node.status]} color={approvalColors[node.status]}/></Space>
            {!!node.approverNames?.length && <Typography.Paragraph type="tertiary" size="small">{node.approverNames.join('、')}</Typography.Paragraph>}
          </li>)}
        </ul>}
        <Timeline>
          {(record.history ?? []).map((event, index) => <Timeline.Item key={index} color={event.action === 'reject' ? 'red' : 'green'}>
            <Typography.Text strong>{eventLabels[event.action] || event.action}</Typography.Text>
            <Typography.Paragraph size="small" type="tertiary">{event.actorName}　{displayDate(event.at)}</Typography.Paragraph>
            {event.comment && <Typography.Paragraph>{event.comment}</Typography.Paragraph>}
            {event.internalComment && <Typography.Paragraph>平台内部备注　{event.internalComment}</Typography.Paragraph>}
          </Timeline.Item>)}
          {record.approvalStatus === 'pending' && <Timeline.Item color="blue">{stages[record.stage] || '待审批'}</Timeline.Item>}
          {record.executionStatus === 'ready' && <Timeline.Item color="blue">等待确认生效</Timeline.Item>}
          {record.executionStatus === 'running' && <Timeline.Item color="blue">等待执行回执</Timeline.Item>}
        </Timeline>
      </Card>
    </div>
  </>;
}

function DecisionDialog({ record, action, busy, save, close }) {
  const [comment, setComment] = useState('');
  const [internalComment, setInternalComment] = useState('');
  const required = ['reject', 'terminate'].includes(action);
  const cross = record.scope === 'cross' && ['approve', 'reject'].includes(action);
  const hasComment = !['apply', 'withdraw'].includes(action);
  const label = action === 'terminate' ? '终止原因' : action === 'reject'
    ? (cross ? '给申请方的驳回原因' : '驳回原因') : (cross ? '给申请方的意见' : '审批意见');
  return <AdminModal visible title={decisionButtons[action]} width="min(480px, calc(100vw - 32px))"
    maskClosable={false} closeOnEsc={!busy} onCancel={close}
    footer={<Space><Button disabled={busy} onClick={close}>取消</Button>
      <Button theme="solid" type={['reject', 'terminate'].includes(action) ? 'danger' : undefined}
        disabled={busy || (required && !comment.trim())} loading={busy} onClick={() => save({ action, id: record.id,
          comment: comment.trim(), ...(cross ? { internalComment: internalComment.trim() } : {}) })}>{decisionButtons[action]}</Button>
    </Space>}>
    <div className="v2-approval-dialog">
      {decisionPrompts[action] && <Typography.Paragraph>{decisionPrompts[action]}</Typography.Paragraph>}
      <Typography.Text>{record.title}　{record.number || record.id}</Typography.Text>
      {hasComment && <Form.Slot label={{ text: label, name: 'v2-approval-comment', required }}>
        <TextArea id="v2-approval-comment" maxLength={500} rows={3} value={comment} onChange={setComment}/>
      </Form.Slot>}
      {cross && <Form.Slot label={{ text: '平台内部备注（仅平台可见）', name: 'v2-approval-internal-comment' }}>
        <TextArea id="v2-approval-internal-comment" maxLength={500} rows={2} value={internalComment} onChange={setInternalComment}/>
      </Form.Slot>}
    </div>
  </AdminModal>;
}

export default function AdminApprovalsPage({ settings, approvals, params, onNavigate, onRefreshWorkspace, canOpen }) {
  const [tab, setTab] = useState('');
  const [subtab, setSubtab] = useState('');
  const [recordId, setRecordId] = useState('');
  const [dialog, setDialog] = useState(null);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const { data, error, refresh } = approvals;
  const title = settings ? '审批设置' : '审批管理';
  if (!data) return <div className="admin-page-stack v2-approvals">
    <AdminPageHeading title={title}/>
    {error ? <Banner type="danger" closeIcon={null} description={<Space>{error}<Button onClick={refresh}>重新加载</Button></Space>}/>
      : <Card><Spin/></Card>}
  </div>;
  if (settings && !data.canManage) return <div className="admin-page-stack v2-approvals">
    <AdminPageHeading title={title}/><Banner type="warning" closeIcon={null} description="当前账号无权配置审批规则。"/>
  </div>;

  const { rules = [], people = [], records = [], available = [] } = data;
  const review = records.filter(record => record.canApprove);
  const execute = records.filter(record => record.canApply);
  const handled = records.filter(record => record.handled);
  const own = records.filter(record => record.mine);
  const initial = review.length || execute.length || handled.length ? 'review' : 'requests';
  const selectedTab = tab || (settings ? 'rules' : initial);
  const selectedSubtab = subtab || (review.length ? 'review' : execute.length ? 'execute' : 'review');
  const record = records.find(item => item.id === (recordId || params.get('id')));
  const labels = new Map(rules.map(rule => [rule.id, rule.title]));
  const destinations = item => (adminApprovalPoints.find(([id]) => id === item.id)?.[3] ?? [])
    .filter(([, route]) => canOpen?.(route) !== false);
  const requestTypes = available.filter(item => destinations(item).length > 0);
  const recordRoute = record?.businessRoute && canOpen?.(record.businessRoute) !== false ? record.businessRoute : null;
  const close = () => { if (!pending.current) setDialog(null); };
  const open = id => setRecordId(id);
  const back = () => {
    setRecordId('');
    if (params.has('id')) onNavigate(settings ? 'approval-settings' : 'approvals');
  };
  const save = async body => {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      const result = await writeAdminApproval(body);
      setDialog(null);
      if (body.action === 'apply') {
        const state = result.approval?.executionStatus;
        if (state === 'applied') {
          Toast.success('变更已生效');
          onRefreshWorkspace?.().catch(() => {});
          if (['software-license', 'site-settings'].includes(result.approval.ruleId)) {
            cloudAdminRequest('/deployment/license').then(cacheLicense).catch(() => {});
          }
        } else if (state === 'failed' || state === 'conflict') Toast.error(executionStatuses[state]);
        else Toast.info(executionStatuses[state] || '已提交生效');
      } else Toast.success(body.action === 'saveRule' ? '审批规则已保存' : '处理结果已保存');
    } catch (issue) {
      Toast.error(issue.message);
    } finally {
      pending.current = false;
      setBusy(false);
      void refresh(true);
    }
  };
  const openRule = ({ rule, enabled }) => setDialog({ rule: enabled == null ? rule : { ...rule, savedEnabled: rule.enabled, enabled } });
  const reviewTabs = [
    { id: 'review', label: '待我审批', count: review.length },
    { id: 'execute', label: '待我生效', count: execute.length },
    { id: 'handled', label: '我已处理' },
  ];
  const list = selectedTab === 'requests' ? own : selectedTab === 'all' ? records
    : selectedSubtab === 'execute' ? execute : selectedSubtab === 'handled' ? handled : review;
  return <div className="admin-page-stack v2-approvals">
    {error && <Banner type="warning" closeIcon={null} description={<Space>{error}<Button onClick={refresh}>重新加载</Button></Space>}/>}
    {record && <ApprovalDetail key={record.id} record={record} title={labels.get(record.ruleId) || record.ruleTitle || record.title}
      editable={!error} open={action => setDialog({ action })} back={back}
      sourceRoute={recordRoute && (() => onNavigate(recordRoute))}/>}
    <div className="admin-page-stack v2-approval-list" hidden={Boolean(record)}>
        <AdminPageHeading title={title} description={settings ? '按事项开启审批并设置审批人。' : '处理审批待办，跟踪申请与变更生效结果。'}>
          {!settings && data.canManage && <Button onClick={() => onNavigate('approval-settings')}>审批设置</Button>}
          {settings && <Button onClick={() => onNavigate('approvals')}>审批管理</Button>}
        </AdminPageHeading>
        {params.has('id') && !record && <Banner closeIcon={null} type="warning" description="该申请已不可访问。"/>}
        <Card className="v2-approval-table-card">
          <Tabs className="v2-approval-tabs" activeKey={selectedTab} onChange={setTab}
            aria-label={title} tabBarExtraContent={!settings && selectedTab === 'requests' && requestTypes.length > 0
              ? <Button theme="solid" icon={<IconPlus aria-hidden="true"/>} onClick={() => setDialog({ picker: true })}>发起申请</Button> : undefined}>
            {(settings ? [['rules', '审批规则'], ['all', '全部记录']] : [['review', '我的审批'], ['requests', '我的申请']])
              .map(([id, label]) => <Tabs.TabPane key={id} itemKey={id} tab={id === 'review' && data.pendingCount > 0
                ? <span>{label} <span className="v2-approval-tab-count">{data.pendingCount}</span></span> : label}/>)}
          </Tabs>
          {selectedTab === 'rules' ? <Rules rules={rules} people={people} open={openRule}/> : <>
            {selectedTab === 'review' && <Space role="group" aria-label="我的审批筛选" className="v2-approval-segments">
              {reviewTabs.map(item => <Button key={item.id} theme={selectedSubtab === item.id ? 'light' : undefined}
                aria-pressed={selectedSubtab === item.id} onClick={() => setSubtab(item.id)}>
                {item.label}{item.count > 0 ? ` ${item.count}` : ''}
              </Button>)}
            </Space>}
            <ApprovalList key={selectedTab + (selectedTab === 'review' ? selectedSubtab : '')}
              rules={rules} records={list} handled={selectedSubtab === 'handled'} showResults={selectedTab !== 'review'} onOpen={open}/>
          </>}
        </Card>
    </div>
    {dialog?.rule && <RuleEditor key={dialog.rule.id} rule={dialog.rule} people={people} inProgress={busy} save={save} close={close}/>}
    {dialog?.picker && <ApplicationPicker items={requestTypes} routes={destinations} close={close} onNavigate={onNavigate}/>}
    {record && dialog?.action && <DecisionDialog key={dialog.action} record={record} action={dialog.action} busy={busy} save={save} close={close}/>}
  </div>;
}
