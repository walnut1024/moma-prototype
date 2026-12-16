import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { resourceId } from '../resource-id.mjs';
import AdminStatus from './AdminStatus';
import Table from './AdminTable';
import { approvalSubmissionHandled, cloudAdminRequest } from './admin-client.mjs';
import { useChannelText, useDisplayLabel } from './channel-language';
import { displayTime } from './model-management';
import { createVersionAliasSimulation, simulatedVersionAliasRow } from './model-version-alias-simulation.mjs';
import { CopyId, Field, Modal } from './ServiceUI';
import { Banner, Button, Input, Select, Space, Toast, Typography } from './xa24/HaloUI.jsx';
import { IconPlus, IconSearch } from './xa24/HaloIcons.jsx';

const endpoint = '/model-version-aliases';
const pagination = { pageSize: 20, showSizeChanger: true, pageSizeOpts: [10, 20, 50, 100] };
const aliasPattern = /^(?:[a-z0-9][a-z0-9._-]*\/)*[a-z0-9][a-z0-9._-]*-latest$/;
const { Text } = Typography;

export default function ModelVersionAliases({ dirtyRef, writable, fixedActions }) {
  const t = useChannelText();
  const labelWithDetail = useDisplayLabel();
  const [data, setData] = useState({ rows: [], targets: [], loading: true, error: '' });
  const [samples, setSamples] = useState(createVersionAliasSimulation);
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState('');
  const [dialog, setDialog] = useState(null);
  const [saving, setSaving] = useState(false);
  const pending = useRef(false);
  const opener = useRef(null);
  const createButton = useRef(null);
  const feedback = useRef(null);
  const formId = useId();
  const { row, alias = '', targetServiceId = '', removing, error, field } = dialog || {};
  const originalAlias = row?.alias || '';
  const dirty = Boolean(dialog && !removing && (alias !== originalAlias || targetServiceId));
  const canEdit = writable && !data.loading && !data.error;
  const showSamples = !data.loading && !data.error && !data.rows.length && !data.targets.length;
  const { rows, targets: availableTargets } = showSamples ? samples : data;

  useLayoutEffect(() => {
    dirtyRef.current = dirty;
    return () => { dirtyRef.current = false; };
  }, [dirty, dirtyRef]);

  useEffect(() => {
    const request = new AbortController();
    cloudAdminRequest(endpoint, { signal: request.signal })
      .then(result => {
        if (!request.signal.aborted) setData({ ...result, loading: false, error: '' });
      })
      .catch(issue => {
        if (!request.signal.aborted) setData(previous => ({ ...previous, loading: false, error: issue.message }));
      });
    return () => request.abort();
  }, [attempt]);

  const targets = availableTargets.filter(target => !row || (target.id !== row.targetServiceId &&
    target.familyKey === row.familyKey && target.type === row.type));
  const selected = targets.find(target => target.id === targetServiceId);
  const reload = () => {
    setData(previous => ({ ...previous, loading: true, error: '' }));
    setAttempt(previous => previous + 1);
  };
  const open = (event, existing, removing = false) => {
    opener.current = event.currentTarget;
    setDialog({ row: existing, id: existing?.id || resourceId('model-version-alias'),
      alias: existing?.alias || '', targetServiceId: '', removing });
  };
  const close = () => {
    setDialog(null);
    const previous = opener.current;
    requestAnimationFrame(() => {
      if (document.activeElement === document.body) (previous?.isConnected ? previous : createButton.current)?.focus();
    });
  };
  const dismiss = () => {
    if (pending.current) return;
    if (dirty) setDialog(current => ({ ...current, discard: true }));
    else close();
  };
  const change = patch => setDialog(current => ({ ...current, ...patch, error: '', field: '' }));
  const indicate = (message, field = '', conflict = false) => {
    setDialog(current => ({ ...current, error: message, field, conflict }));
    requestAnimationFrame(() => {
      const control = field === 'alias' ? document.getElementById(formId + '-alias')
        : field === 'target' ? document.getElementById(formId)?.querySelector('[role="combobox"]') : null;
      (control || feedback.current)?.focus();
    });
  };
  const reread = async () => {
    if (pending.current) return;
    pending.current = true;
    setSaving(true);
    try {
      const latest = await cloudAdminRequest(endpoint);
      setData({ ...latest, loading: false, error: '' });
      const saved = latest.rows.find(item => item.id === dialog.id);
      if (row && !saved) {
        setDialog(current => ({ ...current, removed: true }));
        indicate(t('模型别名已删除。请关闭后重新新建。', 'The alias was deleted. Close this form to create it again.'));
      } else {
        change({ row: saved, conflict: false, targetServiceId: saved?.targetServiceId === targetServiceId ? '' : targetServiceId });
      }
    } catch (issue) {
      indicate(issue.message, '', true);
    } finally {
      pending.current = false;
      setSaving(false);
    }
  };
  const save = async event => {
    event.preventDefault();
    if (pending.current || !canEdit || dialog.discard || dialog.conflict || dialog.removed) return;
    const name = alias.trim();
    if (!removing) {
      if (!aliasPattern.test(name)) return indicate(t('请输入以 -latest 结尾的小写别名。', 'Enter a lowercase alias ending in -latest.'), 'alias');
      if (rows.some(item => item.alias === name && item.id !== dialog.id)) {
        return indicate(t('模型别名已存在。', 'This model alias already exists.'), 'alias');
      }
      if (!selected) return indicate(t('请选择可用的目标模型服务。', 'Select an available target model service.'), 'target');
    }
    pending.current = true;
    setSaving(true);
    const id = dialog.id, revision = row?.revision ?? 0;
    try {
      let result;
      if (showSamples) {
        result = { id, row: removing ? null : simulatedVersionAliasRow({
          id, alias: name, target: selected, revision: revision + 1, updatedAt: new Date().toISOString(),
        }) };
      } else {
        const operationId = resourceId('operation');
        const body = {
          action: removing ? 'delete' : 'save', id, revision, operationId,
          ...(!removing && { row: { id, alias: name, targetServiceId } }),
        };
        try {
          result = await cloudAdminRequest(endpoint, { method: 'POST', body, operationId });
        } catch (issue) {
          if (issue.status && issue.status < 500) throw issue;
          result = await cloudAdminRequest('/operations/' + operationId).catch(() => { throw issue; });
        }
      }
      const updateRows = showSamples ? setSamples : setData;
      updateRows(current => {
        const rows = current.rows.filter(item => item.id !== result.id);
        if (result.row) rows.push(result.row);
        return { ...current, rows };
      });
      close();
      Toast.success(removing ? t('模型别名已删除', 'Model alias deleted')
        : row ? t('推荐版本已切换', 'Recommended version switched') : t('模型别名已创建', 'Model alias created'));
    } catch (issue) {
      if (issue.approval) close();
      else if (!approvalSubmissionHandled(issue)) indicate(issue.message, '', issue.code === 'REVISION_CONFLICT');
    } finally {
      pending.current = false;
      setSaving(false);
    }
  };

  const ordered = rows.filter(record => [record.alias, record.targetServiceName, record.targetCallId, record.familyName]
    .join(' ').toLowerCase().includes(query.trim().toLowerCase()))
    .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt) || left.alias.localeCompare(right.alias));
  const columns = [
    { title: t('模型别名', 'Model Alias'), width: 288, render: (_, record) =>
      <CopyId label={t('模型别名', 'model alias')} value={record.alias} ellipsis/> },
    { title: t('模型系列', 'Model Family'), width: 156, render: (_, record) => record.familyName || '—' },
    { title: t('当前指向', 'Current Target'), width: 255, render: (_, record) => <div className="new-service-cell">
      <Text ellipsis title={record.targetServiceName}>{record.targetServiceName}</Text>
      <span className="new-service-cell-meta"><CopyId value={record.targetCallId} ellipsis/></span>
    </div> },
    { title: t('状态', 'Status'), width: 112, render: (_, record) => <span className="new-service-status-chip">
      {record.targetAvailable === false ? <AdminStatus value="目标不可用" label={t('目标不可用', 'Target unavailable')} color="orange"/>
        : <AdminStatus value="已配置" label={t('已配置', 'Configured')}/>}
    </span> },
    { title: t('更新时间', 'Updated'), width: 166, render: (_, record) => <span className="new-service-time">{displayTime(record.updatedAt)}</span> },
    { title: t('操作', 'Actions'), width: 176, align: 'center', fixed: fixedActions ? 'right' : undefined, className: 'admin-table-actions', render: (_, record) => <Space className="new-service-list-row-actions" spacing={[12, 4]} wrap>
      <Button theme="borderless" disabled={!canEdit} onClick={event => open(event, record)}>{t('切换版本', 'Switch Version')}</Button>
      <Button theme="borderless" disabled={!canEdit} onClick={event => open(event, record, true)}>{t('删除', 'Delete')}</Button>
    </Space> },
  ];
  return <>
    {data.error && <Banner className="new-service-list-error" type="danger" closeIcon={null}
      description={<Space wrap>{data.error}<Button onClick={reload}>{t('重新加载', 'Reload')}</Button></Space>}/>}
    <div className="new-service-list-toolbar xa24-toolbar">
      <Space className="new-service-list-create">
        <Button ref={createButton} theme="solid" icon={<IconPlus size={12}/>}
          disabled={!canEdit || !availableTargets.length} onClick={event => open(event)}>{t('新建模型别名', 'Create Model Alias')}</Button>
      </Space>
      <div className="new-service-list-filters">
        <div className="new-service-list-search">
          <Input id={formId + '-search'} className="new-service-list-search-input" showClear aria-label={t('搜索模型别名', 'Search Model Aliases')}
            placeholder={t('搜索别名、系列或目标模型', 'Search alias, family or target model')} value={query} onChange={setQuery}/>
          <label htmlFor={formId + '-search'} className="new-service-list-search-icon" aria-hidden="true"><IconSearch size={16}/></label>
        </div>
      </div>
    </div>
    {!data.error && <Table className="new-service-list" columns={columns} dataSource={ordered} rowKey="id" loading={data.loading}
          scroll={{ x: columns.reduce((width, column) => width + column.width, 0) }} pagination={pagination}
          empty={availableTargets.length || rows.length || query.trim()
            ? t('暂无模型别名', 'No model aliases')
            : t('暂无可用的目标模型服务，请先启动已完成上游验证的模型服务。', 'Start a model service with a verified upstream before creating an alias.')}/>}
    {dialog && <Modal drawer={!removing} title={removing ? t('删除模型别名', 'Delete Model Alias')
      : row ? t('切换推荐版本', 'Switch Recommended Version') : t('新建模型别名', 'Create Model Alias')}
      onClose={dismiss} maskClosable={false} footer={<>
        <Button onClick={dismiss} disabled={saving}>{t('取消', 'Cancel')}</Button>
        <Button theme="solid" type={removing ? 'danger' : 'primary'} htmlType="submit" form={formId} loading={saving}
          disabled={!canEdit || saving || dialog.conflict || dialog.removed}>
          {removing ? t('确认删除', 'Delete Alias') : row ? t('保存并切换', 'Save and Switch') : t('创建别名', 'Create Alias')}
        </Button>
      </>}>
      <form className="new-service-form" id={formId} onSubmit={save}>
        {removing ? <Text>{(showSamples ? t('确认删除「{alias}」？', 'Delete {alias}?')
          : t('删除后，新请求将无法通过「{alias}」调用模型。', 'New requests will no longer resolve through {alias}.')).replace('{alias}', alias)}</Text> : <>
          <Field label={t('模型别名', 'Model Alias')} required error={field === 'alias' ? error : undefined}
            hint={row ? undefined : t('别名须以 -latest 结尾，创建后不可修改。', 'The alias must end in -latest and stays fixed after creation.')}>
            <Input id={formId + '-alias'} name="alias" aria-label={t('模型别名', 'Model Alias')}
              readOnly={Boolean(row)} value={alias} placeholder="moma/text-latest"
              maxLength={128} disabled={saving} onChange={value => change({ alias: value })}/>
          </Field>
          {row && <Field label={t('当前推荐版本', 'Current Recommended Version')}>
            <Text>{labelWithDetail(row.targetServiceName, row.targetCallId)}</Text>
          </Field>}
          <Field label={row ? t('切换至', 'Switch to') : t('目标模型服务', 'Target Model Service')} required error={field === 'target' ? error : undefined}>
            <Select value={selected?.id} disabled={saving || !targets.length} filter onChange={id => change({ targetServiceId: id })}
              optionList={targets.map(target => ({ value: target.id, label: labelWithDetail(target.name, [target.callId, row ? '' : target.familyName].filter(Boolean).join(' / ')) }))}
              placeholder={targets.length ? t('选择目标模型服务', 'Select Target Model Service') : t('暂无可切换的同系列模型', 'No eligible version in this family')}
              style={{ width: '100%' }}/>
          </Field>
          <Text type="tertiary">{showSamples ? t('修改仅在本次预览内保留。', 'Changes last for this preview only.')
            : t('请求使用目标模型服务的授权和计费规则。', 'Requests use the target model service’s authorization and pricing.')}</Text>
        </>}
        {error && !field && <div ref={feedback} role="alert" tabIndex={-1}><Text type="danger">{error}</Text></div>}
        {dialog.conflict && <Button htmlType="button" onClick={reread} disabled={saving}>{t('载入最新配置', 'Load Latest Configuration')}</Button>}
      </form>
    </Modal>}
    {dialog?.discard && <Modal title={t('有未保存的修改', 'Unsaved Changes')} onClose={() => change({ discard: false })} footer={<>
      <Button onClick={() => change({ discard: false })}>{t('继续编辑', 'Keep Editing')}</Button>
      <Button theme="solid" type="danger" onClick={close}>{t('放弃修改', 'Discard Changes')}</Button>
    </>}>
      <Text>{t('放弃本次修改后，当前配置继续生效。', 'The current configuration stays in effect after discarding these changes.')}</Text>
    </Modal>}
  </>;
}
