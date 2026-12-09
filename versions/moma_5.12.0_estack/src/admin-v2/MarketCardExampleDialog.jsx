import { useEffect, useState } from 'react';
import { cloudAdminRequest } from './admin-client.mjs';
import { useChannelText } from './channel-language';
import { Choice, Field, Modal, Notice } from './ServiceUI';
import { Button } from './xa24/HaloUI.jsx';

export default function MarketCardExampleDialog({ row, revision, ops, close }) {
  const t = useChannelText();
  const savedId = row.callExampleTemplateId ?? '';
  const [templateId, setTemplateId] = useState(savedId);
  const [expectedRevision] = useState(revision);
  const [templates, setTemplates] = useState(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const changed = expectedRevision !== revision;
  const disabled = !ops.can || saving || changed;

  useEffect(() => {
    const controller = new AbortController();
    cloudAdminRequest('/call-example-templates', { signal: controller.signal }).then(({ templates }) => {
      if (!controller.signal.aborted) setTemplates(templates);
    }).catch(() => {
      if (!controller.signal.aborted) setLoadFailed(true);
    });
    return () => controller.abort();
  }, [loadAttempt]);

  const cancel = () => { if (!saving) ops.proceed(close); };
  const save = async () => {
    setSaving(true);
    try {
      const next = await ops.run('marketCardLinkExample', {
        card_id: row.cardId, templateId: templateId || null, expectedRevision,
      }, row.modelId);
      if (next) close();
    } finally {
      setSaving(false);
    }
  };
  const options = [['', t('使用默认示例（OpenAI Chat · 普通对话）', 'Use default example (OpenAI Chat · Standard Chat)')],
    ...(templates || []).map(({ id, protocol, mode, custom }) => [id, protocol + ' · ' + (custom ? mode : t(mode))])];

  return <Modal title={t('关联API 调用示例', 'Link API Call Example')} description={row.name} centered onClose={cancel}
    footer={<>
      <Button disabled={saving} onClick={cancel}>{t('取消')}</Button>
      <Button theme="solid" disabled={disabled || !templates || templateId === savedId} loading={saving} onClick={save}>{t('保存关联')}</Button>
    </>}>
    {loadFailed ? <>
      <Notice error>{t('无法加载调用模板')}</Notice>
      <Button onClick={() => { setLoadFailed(false); setLoadAttempt(attempt => attempt + 1); }}>{t('重试')}</Button>
    </> : templates ? <Field label="调用模板">
      <Choice label="调用模板" value={templateId} options={options} disabled={disabled} filter style={{ width: '100%' }}
        inputProps={{ 'aria-label': t('搜索调用模板', 'Search call templates') }}
        onChange={value => { setTemplateId(value); ops.dirty(value !== savedId); }}/>
    </Field> : <p role="status">{t('正在加载调用模板')}</p>}
    {changed && <Notice error>{t('工作区已更新，请重新打开后核对。', 'The workspace has changed. Reopen the dialog to review it.')}</Notice>}
    {ops.error && <Notice error>{ops.error}</Notice>}
  </Modal>;
}
