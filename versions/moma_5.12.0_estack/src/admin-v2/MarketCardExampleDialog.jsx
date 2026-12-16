import { useEffect, useState } from 'react';
import { cloudAdminRequest } from './admin-client.mjs';
import { useChannelText, useDisplayLabel } from './channel-language';
import { Modal, Notice } from './ServiceUI';
import Table from './AdminTable';
import { Button, Checkbox, Input, Typography } from './xa24/HaloUI.jsx';
import { exampleCheckState, examplePayload, exampleView, sameExamples, savedExamples, toggleExamples } from './market-example-selection.mjs';

function ParentCheckbox({ items, name, label, disabled, onToggle, children }) {
  const { checked, indeterminate, empty } = exampleCheckState(items);
  return <div className="market-example-parent">
    <Checkbox checked={checked} indeterminate={indeterminate} aria-label={label}
      disabled={disabled || empty} onChange={() => onToggle(items, !checked)}>
      <span title={name}>{name}</span>
    </Checkbox>
    {children}
  </div>;
}

export default function MarketCardExampleDialog({ row, revision, ops, close }) {
  const t = useChannelText();
  const labelWithDetail = useDisplayLabel();
  const [saved] = useState(() => savedExamples(row));
  const [selection, setSelection] = useState(saved);
  const [search, setSearch] = useState('');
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
  const { rows, valid, invalid, total } = exampleView(templates ?? [], selection, search, t);
  const defaultId = valid.keys().next().value;
  const select = next => {
    setSelection(next);
    ops.dirty(!sameExamples(next, saved));
  };
  const toggle = (items, checked) => select(toggleExamples(selection, items, checked));
  const setDefault = id => select(new Map([[id, selection.get(id)], ...selection]));
  const save = async () => {
    setSaving(true);
    try {
      const next = await ops.run('marketCardLinkExample', {
        card_id: row.cardId, ...examplePayload(valid), expectedRevision,
      }, row.modelId);
      if (next) close();
    } finally {
      setSaving(false);
    }
  };
  const placeholder = t('搜索接口格式、调用场景或语言', 'Search API formats, scenarios or languages');

  return <Modal title={t('关联 API 调用示例', 'Link API Examples')} description={row.name} wide centered onClose={cancel}
    footer={<>
      <Button disabled={saving} onClick={cancel}>{t('取消')}</Button>
      <Button theme="solid" disabled={disabled || !templates || invalid || sameExamples(selection, saved)} loading={saving} onClick={save}>{t('保存关联', 'Save links')}</Button>
    </>}>
    {loadFailed ? <>
      <Notice error>{t('无法加载调用模板')}</Notice>
      <Button onClick={() => { setLoadFailed(false); setLoadAttempt(attempt => attempt + 1); }}>{t('重试')}</Button>
    </> : templates ? <>
      <div className="market-example-toolbar">
        <Input showClear icon="search" aria-label={placeholder} placeholder={placeholder}
          className="market-example-search" value={search} onChange={setSearch}/>
        {search.trim() && <Typography.Text type="tertiary">{t('批量勾选仅影响搜索结果', 'Bulk selection applies to matches only.')}</Typography.Text>}
        <Typography.Text type="tertiary" role="status">{valid.size
          ? t('已选 {count} 个场景，共 {total} 个示例', '{count} scenarios · {total} examples selected')
            .replace('{count}', valid.size).replace('{total}', total)
          : t('未选择时沿用服务的默认示例', 'When none are selected, the service default applies.')}</Typography.Text>
      </div>
      <Table className="market-example-table" rowKey="id" dataSource={rows} pagination={false}
        scroll={{ x: 'max(100%, 888px)', y: 'min(52vh, 520px)' }}
        empty={t('没有匹配的调用示例', 'No matching API examples')} columns={[
          { title: t('接口格式', 'API format'), width: 206, render: (_, { group, protocol }) => ({
            props: { rowSpan: group?.length ?? 0 },
            children: group && <ParentCheckbox name={protocol} label={protocol} items={group} disabled={disabled} onToggle={toggle}>
              {group.length > 1 && <span className="market-example-meta">{t('已选 {selected}/{count} 个场景', '{selected}/{count} scenarios selected')
                .replace('{selected}', group.filter(item => item.selected.length).length).replace('{count}', group.length)}</span>}
            </ParentCheckbox>,
          }) },
          { title: t('调用场景', 'Scenario'), width: 158, render: (_, item) =>
            <ParentCheckbox name={item.mode} label={labelWithDetail(item.protocol, item.mode)} items={[item]} disabled={disabled} onToggle={toggle}>
              <span className="market-example-meta">
                {labelWithDetail(item.custom ? t('自定义', 'Custom') : t('内置', 'Built-in'),
                  item.languages.length ? item.selected.length + '/' + item.languages.length : '')}
              </span>
            </ParentCheckbox> },
          { title: t('示例语言', 'Languages'), width: 418, render: (_, item) => item.visible.length
            ? <div className="market-example-languages">{item.visible.map(language => {
              const checked = item.selected.includes(language);
              return <Checkbox key={language} aria-label={labelWithDetail(item.protocol, item.mode) + ' / ' + t(language)}
                checked={checked} disabled={disabled} onChange={() => toggle([{ ...item, visible: [language] }], !checked)}>
                {t(language)}
              </Checkbox>;
            })}</div>
            : <Typography.Text type="tertiary">{t('待补充', 'No code yet')}</Typography.Text> },
          { title: t('默认示例', 'Default'), width: 106, align: 'center', render: (_, { id, protocol, mode }) => {
            if (!valid.has(id)) return null;
            if (id === defaultId) return <span className="market-example-default">{t('默认', 'Default')}</span>;
            return <Button theme="borderless" size="small" disabled={disabled}
              aria-label={t('设为默认', 'Set default') + ' ' + labelWithDetail(protocol, mode)}
              onClick={() => setDefault(id)}>{t('设为默认', 'Set default')}</Button>;
          } },
        ]}/>
      {invalid && <Notice error>
        {t('部分关联的模板已删除、缺少代码或仅供上游调用。', 'Some linked templates are missing, have no code or are for upstream use only.')}
        <Button theme="borderless" size="small" disabled={disabled} onClick={() => select(valid)}>
          {t('移除失效关联', 'Remove broken links')}
        </Button>
      </Notice>}
    </> : <p role="status">{t('正在加载调用模板')}</p>}
    {changed && <Notice error>{t('工作区已更新，请重新打开后核对。', 'The workspace has changed. Reopen the dialog to review it.')}</Notice>}
    {ops.error && <Notice error>{ops.error}</Notice>}
  </Modal>;
}
