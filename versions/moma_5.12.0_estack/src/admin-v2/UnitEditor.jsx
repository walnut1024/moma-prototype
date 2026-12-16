import { useEffect, useId, useState } from 'react';
import { Banner, Button, Input, Select, TextArea, Typography } from './xa24/HaloUI.jsx';
import { EnterpriseDialog } from './EnterpriseUI';
import { enterpriseAdminCandidates } from './enterprise';
import { Field, serviceOperationsUi } from './ServiceUI';
import { resourceId } from '../resource-id.mjs';
import { useChannelText, useDisplayLabel } from './channel-language';
import { approvalSubmissionHandled } from './admin-client.mjs';

export default function UnitEditor({ state, target, member, kind, grantCount, archiveIssue, allowed, dirtyRef, transact, close, complete }) {
  const labelWithDetail = useDisplayLabel();
  const t = useChannelText();
  const creating = kind === 'create', editing = kind === 'edit', adding = kind === 'admins';
  const deleting = kind === 'delete-unit';
  const formId = useId();
  const [name, setName] = useState(target?.name || '');
  const [notes, setNotes] = useState(target?.notes || '');
  const [selected, setSelected] = useState([]);
  const [busy, setBusy] = useState(false);
  const [discard, setDiscard] = useState(false);
  const [error, setError] = useState('');
  const [dropdown, setDropdown] = useState(false);
  const dirty = (creating || editing) && (name !== (target?.name || '') || notes !== (target?.notes || '')) || selected.length > 0;
  useEffect(() => {
    if (!dirtyRef || !dirty) return;
    dirtyRef.current = true;
    return () => { dirtyRef.current = false; };
  }, [dirtyRef, dirty]);
  const options = (adding ? enterpriseAdminCandidates(state, target) : creating ? state.users.filter(user => user.status === '正常') : [])
    .map(({id, name, login}) => ({ value:id, label:labelWithDetail(name, login) }));
  const ready = allowed && !busy && (!(creating || editing) || Boolean(name.trim()))
    && (!adding || selected.length > 0) && (!deleting || (grantCount === 0 && !archiveIssue));
  const requestClose = () => {
    if (busy) return;
    if (dirty) setDiscard(true);
    else close();
  };
  const submit = async event => {
    event.preventDefault();
    if (!ready) return;
    setBusy(true);
    setError('');
    const accounts = selected.map(userId => ({ userId, memberId:resourceId('member') }));
    const operation = creating ? 'create-unit' : editing ? 'edit-unit' : adding ? 'add-admins' : kind;
    try {
      await transact({
        type:'enterprise', operation,
        ...(target && { tenantId:target.id }), ...(member && { memberId:member.id }),
        ...(creating && { ids:{ tenant:resourceId('tenant'), organization:resourceId('organization') }, data:{ name, accounts } }),
        ...(editing && { data:{ name, notes } }),
        ...(adding && { data:{ accounts } }),
      });
      complete(t(({ 'create-unit':'单位已创建', 'edit-unit':'基本资料已保存', 'add-admins':'单位管理员已添加',
        'remove-admin':'单位管理员已移除', 'delete-unit':'单位已删除' })[operation]));
    } catch (issue) {
      if (issue.approval) close();
      else if (!approvalSubmissionHandled(issue)) setError(issue.message);
      setBusy(false);
    }
  };
  const [title, action, englishTitle] = ({
    create:['新增单位', '创建', 'Add Unit'], edit:['编辑基本资料', '保存', 'Edit Basic Information'],
    admins:['添加单位管理员', '添加', 'Add Unit Administrators'],
    'remove-admin':['移除单位管理员', '确认移除', 'Remove Unit Administrator'],
    'delete-unit':['删除单位', '确认删除', 'Delete Unit'],
  })[kind];
  const dangerous = deleting || kind === 'remove-admin';
  return <>
    <EnterpriseDialog title={t(title, englishTitle)} width={540} close={requestClose}
      closeOnEsc={!discard && !busy && !dropdown} footer={<>
        <Button disabled={busy} onClick={requestClose}>{t('取消')}</Button>
        <Button form={formId} htmlType="submit" theme="solid" type={dangerous ? 'danger' : 'primary'}
          loading={busy} disabled={!ready}>{t(action)}</Button>
      </>}>
      <form id={formId} className="unit-edit-form" onSubmit={submit}>
        {(creating || editing) && <Field label="单位名称" required>
          <Input placeholder={t('输入单位名称', 'Enter unit name')} required maxLength={120} value={name}
            disabled={!allowed || busy} onChange={value => { setName(value); setError(''); }}/>
        </Field>}
        {editing && <Field label="备注"><TextArea placeholder={t('输入备注', 'Enter remarks')}
          maxLength={500} rows={3} disabled={!allowed || busy} value={notes}
          onChange={value => { setNotes(value); setError(''); }}/></Field>}
        {adding && <Typography.Paragraph>
          {t('添加为单位管理员后，新加入的成员归到一级部门', 'New unit administrators join the root department')}{'「' + target.name + '」。'}
        </Typography.Paragraph>}
        {(adding || creating) && <Field label="选择单位管理员" required={adding}>
          <Select multiple filter showClear maxTagCount={3} showRestTagsPopover disabled={!allowed || busy}
            value={selected} optionList={options} placeholder={t('搜索姓名或登录账号')}
            inputProps={{ 'aria-label':t('搜索姓名或登录账号') }} onDropdownVisibleChange={setDropdown}
            onChange={value => { setSelected(value || []); setError(''); }}/>
        </Field>}
        {deleting && <>
          <Typography.Paragraph>{'确定删除「' + target.name + '」？该单位的管理员、成员和部门关系将一并解除。'}</Typography.Paragraph>
          {grantCount > 0 ? <Typography.Paragraph>{'请先移除该单位的 ' + grantCount + ' 项模型授权。'}</Typography.Paragraph>
            : archiveIssue && <Typography.Paragraph>{archiveIssue}</Typography.Paragraph>}
        </>}
        {kind === 'remove-admin' && <Typography.Paragraph>
          {'确定移除「' + (state.users.find(user => user.id === member.userId)?.login || member.id) + '」的单位管理员权限？'}
        </Typography.Paragraph>}
        {error && <Banner type="danger" closeIcon={null} description={error}/>}
      </form>
    </EnterpriseDialog>
    {discard && serviceOperationsUi.renderLeaveDialog({ cancel:() => setDiscard(false), discard:close })}
  </>;
}
