import { displayLabel } from '../display-label.mjs';
import { useEffect, useId, useRef, useState } from 'react';
import { ExampleIcon, FormatIcon, LanguageIcon } from './CallExampleIcons';
import { cloudAdminRequest } from './admin-client.mjs';
import { exampleGatewayBase, callExampleTemplateNameMaxLength, normalizeCallExampleTemplateName, validateChatCompletionTemplate } from './call-example-snippets.mjs';
import { callExampleFormats, findExampleFormat, isUpstreamExample } from './call-example-formats.mjs';
import { channelEnglish, useChannelText } from './channel-language';
import { Modal, Notice } from './ServiceUI';
import { Button, Input, Modal as CreateModal, Select, Toast, Typography } from './xa24/HaloUI.jsx';
import './model-call-examples.css';

const templatesPath = '/call-example-templates';
const sampleBaseUrl = 'https://api.example.com/v1';
const defaultTemplateId = 'openai-chat';
const validationMessages = {
  'invalid-language': '不支持此模板语言',
  'invalid-length': '代码须为 1 至 24,000 个字符',
  'missing-parameters': '请保留两个通用模板参数和 API Key 占位符',
  'contains-key': '请使用 YOUR_API_KEY 占位符',
  'unknown-parameter': '代码中含有未定义的模板参数',
};

async function copyText(value, t, success) {
  try {
    await navigator.clipboard.writeText(value);
    Toast.success(t(success));
  } catch {
    Toast.error(t('复制失败，请选择文本复制'));
  }
}

function SharedParameters({ t, baseUrl }) {
  return <section aria-labelledby="call-example-parameters">
    <h2 className="call-example-heading" id="call-example-parameters">{t('通用模板参数')}</h2>
    <dl className="call-example-parameters">
      <div>
        <dt><ExampleIcon name="link"/>{t('服务地址')}<code>{'{{BASE_URL}}'}</code></dt>
        <dd>{baseUrl ? <>
          <code>{baseUrl}</code>
          <Button size="small" theme="borderless" className="call-example-copy" aria-label={t('复制服务地址')}
            icon={<ExampleIcon name="copy" size={14}/>} onClick={() => copyText(baseUrl, t, '服务地址已复制')}/>
        </> : '—'}</dd>
      </div>
      <div>
        <dt><ExampleIcon name="model"/>{t('模型调用名')}<code>{'{{MODEL_ID}}'}</code></dt>
        <dd>{t('由租户控制台按所选服务带入')}</dd>
      </div>
    </dl>
  </section>;
}

function TemplateGroup({ format, selectedId, disabled, onSelect, t }) {
  const { name, scenarios } = format;
  const selected = scenarios.some(({ id }) => id === selectedId);
  const [expanded, setExpanded] = useState(selected);
  const id = useId();

  useEffect(() => {
    if (selected) setExpanded(true);
  }, [selected, selectedId]);

  return <li className="call-example-template-group">
    <h3>
      <button className="call-example-format" type="button" aria-expanded={expanded} aria-controls={id}
        data-selected={selected} onClick={() => setExpanded(!expanded)}>
        <FormatIcon name={name}/><span>{name}</span>
        <span className="call-example-count">{scenarios.length}</span>
        <ExampleIcon name="chevron" className="call-example-chevron"/>
      </button>
    </h3>
    <ul id={id} className="call-example-template-scenarios" role="list" aria-label={name} hidden={!expanded}>
      {scenarios.map(({ id, mode, custom }) => <li key={id}>
        <button className="call-example-template-row" type="button" aria-current={selectedId === id || undefined}
          disabled={disabled} onClick={() => onSelect(id)}>
          <span>{custom ? mode : t(mode)}</span>
          {selectedId === id && !custom && <span className="call-example-source">{t('内置')}</span>}
        </button>
      </li>)}
    </ul>
  </li>;
}

const codeTokenPattern = /(^[ \t]*(?:#|\/\/).*|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|\$\w+|\b(?:import|from|public|class|static|void|throws|package|func|return|case|exit|printf|if|then|fi|while|try|except|with|raise|const|new|await|async|false|true|False|True)\b)/gm;

function highlightCode(code) {
  return code.split(codeTokenPattern).map((part, index) => {
    if (index % 2 === 0 || part.startsWith('#!')) return part;
    const type = /^\s*(?:#|\/\/)/.test(part) ? 'comment'
      : /^["']/.test(part) ? 'string' : part.startsWith('$') ? 'variable' : 'keyword';
    const content = part.startsWith('"') ? part.split(/(\$\w+)/g).map((text, i) =>
      i % 2 ? <span key={i} className="call-example-variable">{text}</span> : text) : part;
    return <span key={index} className={'call-example-' + type}>{content}</span>;
  });
}

function ExampleCode({ language, code, canEdit, editingBlocked, draft, busy, onEdit, onChange, onSave, onCancel, t }) {
  const editing = draft?.language === language;
  const displayLanguage = t(language);
  const [open, setOpen] = useState(language === 'cURL');
  const editor = useRef(null);
  const gutter = useRef(null);
  const editButton = useRef(null);
  const wasEditing = useRef(false);
  const panelId = useId();
  const errorId = useId();
  const editLabel = code ? t('编辑') : t('补充代码', 'Add code');
  const lineNumbers = (editing ? draft.code : code).split('\n').map((_, index) => index + 1).join('\n');

  useEffect(() => {
    if (editing) editor.current?.focus();
    else if (wasEditing.current) editButton.current?.focus();
    wasEditing.current = editing;
  }, [editing]);

  return <div className="call-example-snippet">
    <div className="call-example-language-header" data-open={open}>
      <button className="call-example-language" type="button" aria-controls={panelId} aria-expanded={open}
        disabled={editing} onClick={() => setOpen(!open)}>
        <ExampleIcon name="chevron" className="call-example-chevron"/>
        <LanguageIcon language={language}/>{displayLanguage}
        {!code && !editing && <span className="call-example-language-status">{t('待补充')}</span>}
      </button>
      <div className="call-example-language-actions">
        {editing ? <>
          <Button size="small" theme="borderless" aria-label={t('取消') + ' ' + displayLanguage} disabled={busy}
            onClick={onCancel}>{t('取消')}</Button>
          <Button size="small" theme="solid" aria-label={t('保存') + ' ' + displayLanguage} loading={busy}
            disabled={busy || !canEdit || editingBlocked || draft.conflict || draft.code === draft.originalCode}
            onClick={onSave}>{t('保存')}</Button>
        </> : <>
          {canEdit && <Button ref={editButton} size="small" theme="borderless" className="call-example-copy"
            icon={<ExampleIcon name={code ? 'edit' : 'add'}/>} aria-label={editLabel + ' ' + displayLanguage}
            disabled={editingBlocked || Boolean(draft)} onClick={() => {
              setOpen(true);
              onEdit();
            }}>{editLabel}</Button>}
          {code && <Button size="small" theme="borderless" aria-label={t('复制代码') + ' ' + displayLanguage}
            icon={<ExampleIcon name="copy"/>} onClick={() => copyText(code, t, '代码已复制')}>{t('复制代码')}</Button>}
        </>}
      </div>
    </div>
    <div id={panelId} hidden={!open}>
      {editing ? <>
        <div className="call-example-editor">
          <span ref={gutter} className="call-example-line-number" aria-hidden="true">{lineNumbers}</span>
          <textarea ref={editor} value={draft.code} onChange={event => onChange(event.target.value)} readOnly={busy}
            onScroll={event => { gutter.current.scrollTop = event.currentTarget.scrollTop; }}
            aria-label={t('编辑') + ' ' + displayLanguage + ' ' + t('代码示例')} aria-describedby={draft.error ? errorId : undefined}
            aria-invalid={draft.error ? true : undefined} spellCheck={false} autoCapitalize="off" autoComplete="off" wrap="off"/>
        </div>
        {draft.error && <p id={errorId} className="call-example-error" role="alert">{draft.error}</p>}
      </> : code ? <pre tabIndex={0} aria-label={displayLanguage + ' ' + t('代码示例')}>
        <span className="call-example-line-number" aria-hidden="true">{lineNumbers}</span>
        <code>{open && highlightCode(code)}</code>
      </pre> : <p className="call-example-empty">{t('暂无代码')}</p>}
    </div>
  </div>;
}

export default function ModelCallExamples({ dirtyRef, sampleCards }) {
  const t = useChannelText();
  const [library, setLibrary] = useState(null);
  const [loadState, setLoadState] = useState('loading');
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [selectedId, setSelectedId] = useState(defaultTemplateId);
  const [draft, setDraft] = useState(null);
  const [creation, setCreation] = useState(null);
  const [discardCreation, setDiscardCreation] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const addButton = useRef(null);
  const wasCreating = useRef(false);
  const createFormId = useId();
  const selected = library?.templates.find(template => template.id === selectedId);
  const formats = callExampleFormats(library?.templates ?? []);
  const availableFormats = formats.filter(format => !isUpstreamExample(format.protocol));
  const selectedFormat = formats.find(format => format.scenarios.includes(selected));
  const templateLabel = selected && displayLabel(selectedFormat.name, selected.custom ? selected.mode : t(selected.mode), t === channelEnglish);
  const referenceCount = selected?.custom
    ? selected.referenceCount + sampleCards.filter(card => card.callExampleTemplateIds?.includes(selectedId)).length
    : null;
  const canDelete = library?.canEdit && referenceCount === 0 &&
    loadState === 'ready' && !draft && !creation && !busy;
  const groups = formats.filter(format => format.scenarios.length);
  const languageCount = selected?.snippets.filter(row => row.code.trim()).length;
  const dirtyCreation = creation && (creation.protocol || creation.mode || creation.format !== creation.initialFormat);
  const dirty = busy || Boolean(dirtyCreation) || Boolean(draft && draft.code !== draft.originalCode);
  const creating = creation !== null;

  useEffect(() => {
    const controller = new AbortController();
    cloudAdminRequest(templatesPath, { signal: controller.signal }).then(next => {
      if (controller.signal.aborted) return;
      setLibrary(next);
      setSelectedId(id => next.templates.some(template => template.id === id) ? id : defaultTemplateId);
      setLoadState('ready');
    }).catch(() => {
      if (!controller.signal.aborted) setLoadState('error');
    });
    return () => controller.abort();
  }, [loadAttempt]);

  useEffect(() => {
    if (!dirtyRef) return;
    dirtyRef.current = dirty;
    return () => { dirtyRef.current = false; };
  }, [dirty, dirtyRef]);

  useEffect(() => {
    const closed = wasCreating.current && !creating;
    wasCreating.current = creating;
    if (!closed) return;
    const frame = requestAnimationFrame(() => addButton.current?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(frame);
  }, [creating]);

  const retryLoad = () => {
    setLoadState('loading');
    setLoadAttempt(attempt => attempt + 1);
  };
  const updateDraft = code => setDraft(current => ({ ...current, code, error: current.conflict ? current.error : '' }));
  const updateCreation = (field, value) => setCreation(current => ({ ...current, [field]: value, error: '' }));

  async function saveCode() {
    if (submitting.current || !draft || draft.conflict || draft.code === draft.originalCode) return;
    const issue = validateChatCompletionTemplate(draft.language, draft.code, { custom: selected?.custom });
    if (issue) {
      setDraft(current => ({ ...current, error: t(validationMessages[issue] || '无法保存模板代码') }));
      return;
    }
    submitting.current = true;
    setBusy(true);
    try {
      const { template: snippet } = await cloudAdminRequest(templatesPath, {
        method: 'POST', body: { templateId: selectedId, language: draft.language,
          code: draft.code, expectedRevision: draft.revision },
      });
      setLibrary(current => ({ ...current, templates: current.templates.map(template => template.id === selectedId
        ? { ...template, snippets: template.snippets.map(row => row.language === snippet.language ? snippet : row) }
        : template) }));
      setDraft(null);
      Toast.success(t('模板代码已保存'));
    } catch (error) {
      const conflict = error.code === 'REVISION_CONFLICT';
      setDraft(current => ({ ...current, conflict, error: t(conflict
        ? '模板已被更新。当前草稿已保留，请取消后重新编辑最新版本。'
        : error.message || '无法保存模板代码') }));
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  async function createTemplate() {
    if (submitting.current || !creation || !library?.canEdit || loadState !== 'ready') return;
    const input = (creation.format || creation.protocol).trim();
    const format = findExampleFormat(formats, input);
    const protocol = format?.protocol ?? input;
    const mode = creation.mode.trim();
    if (!protocol || !mode) {
      setCreation(current => ({ ...current, error: t('请填写接口格式和场景名称') }));
      return;
    }
    if (isUpstreamExample(protocol)) {
      setCreation(current => ({ ...current, error: t('请选择对外接口格式', 'Select a client API format') }));
      return;
    }
    if (format?.scenarios.some(item => normalizeCallExampleTemplateName(item.mode) === normalizeCallExampleTemplateName(mode))) {
      setCreation(current => ({ ...current, error: t('该接口格式和场景已有模板') }));
      return;
    }
    submitting.current = true;
    setBusy(true);
    try {
      const { template } = await cloudAdminRequest(templatesPath, {
        method: 'POST', body: { action: 'create', protocol, mode },
      });
      setLibrary(current => ({ ...current, templates: [...current.templates, template] }));
      setSelectedId(template.id);
      setCreation(null);
      Toast.success(t('模板已新增'));
    } catch (error) {
      const duplicate = error.code === 'TEMPLATE_EXISTS';
      setCreation(current => ({ ...current, error: t(duplicate
        ? '该接口格式和场景已有模板' : error.message || '无法新增模板') }));
      if (duplicate) retryLoad();
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  function cancelCreation() {
    if (submitting.current) return;
    if (dirtyCreation) setDiscardCreation(true);
    else setCreation(null);
  }

  function cancelDelete() {
    if (submitting.current) return;
    setConfirmingDelete(false);
    setDeleteError('');
  }

  async function deleteTemplate() {
    if (!confirmingDelete || !canDelete || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setDeleteError('');
    try {
      const expectedRevisions = Object.fromEntries(selected.snippets.map(row => [row.language, row.revision]));
      await cloudAdminRequest(templatesPath, {
        method: 'POST', body: { action: 'delete', templateId: selectedId, confirmed: true, expectedRevisions },
      });
      const templates = library.templates.filter(template => template.id !== selectedId);
      setLibrary({ ...library, templates });
      setSelectedId(selectedFormat.scenarios.find(template => template.id !== selectedId)?.id ?? defaultTemplateId);
      setConfirmingDelete(false);
      Toast.success(t('模板已删除', 'Template deleted'));
    } catch (error) {
      const issue = {
        TEMPLATE_IN_USE: t('已有模型卡片引用此模板，请先解除关联。', 'Unlink this template from all model cards first.'),
        TEMPLATE_NOT_FOUND: t('此模板已被删除。', 'This template has already been deleted.'),
        REVISION_CONFLICT: t('模板内容已更新，请核对后再删除。', 'Review the updated template before deleting it.'),
      }[error.code];
      if (issue) {
        setConfirmingDelete(false);
        Toast.error(issue);
        retryLoad();
      } else {
        setDeleteError(t('无法删除模板，请稍后重试。', 'Could not delete the template. Try again later.'));
      }
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return <div className="call-example-library">
    <SharedParameters t={t} baseUrl={library && exampleGatewayBase(library.baseUrl || sampleBaseUrl, selected?.protocol)}/>
    <div className="call-example-body">
      <section className="call-example-templates" aria-labelledby="call-example-template-list">
        <div className="call-example-template-heading">
          <h2 className="call-example-heading" id="call-example-template-list">{t('调用模板')}</h2>
          {library?.canEdit && <Button ref={addButton} size="small" theme="borderless"
            disabled={loadState !== 'ready' || creating || Boolean(draft) || confirmingDelete}
            icon={<i className="haloe-icon haloe-icon-add" aria-hidden="true"/>} onClick={() => {
              const format = availableFormats.includes(selectedFormat) ? selectedFormat.protocol : '';
              setCreation({ format, initialFormat: format, protocol: '', mode: '', error: '' });
            }}>
            {t('新增模板')}
          </Button>}
        </div>
        <ul role="list">{groups.map(format => <TemplateGroup key={format.name} format={format} t={t}
          selectedId={selectedId} onSelect={setSelectedId} disabled={Boolean(draft) || creating || confirmingDelete}/>)}</ul>
      </section>
      <section className="call-example-snippets" aria-label={t('代码示例')}>
        {loadState === 'error' && <div className="call-example-load-error" role="alert">
          {t('无法加载调用模板')} <Button size="small" theme="borderless" onClick={retryLoad}>{t('重新加载')}</Button>
        </div>}
        {loadState === 'loading' && !library && <p className="call-example-empty" role="status">{t('正在加载调用模板')}</p>}
        {selected && <div className="call-example-current">
          <div className="call-example-identity">
            <h2>{templateLabel}</h2>
            <span className="call-example-language-status">{t(selected.custom ? '自定义' : '内置')}</span>
          </div>
          {isUpstreamExample(selected.protocol) && <span className="call-example-language-status">
            {t('仅供上游调用，模型广场不展示', 'Upstream only. Hidden from the model marketplace.')}
          </span>}
          {selected.custom && library.canEdit && <div className="call-example-delete">
            {referenceCount > 0 && <span className="call-example-language-status" role="status">
              {t('已有 {count} 张模型卡片引用，请先解除关联。', 'Unlink this template from all {count} model cards before deleting.')
                .replace('{count}', referenceCount)}
            </span>}
            <Button size="small" theme="borderless" type="danger" disabled={!canDelete}
              onClick={() => setConfirmingDelete(true)}>{t('删除模板', 'Delete Template')}</Button>
          </div>}
          <span className="call-example-language-status call-example-total">
            {t('已有 {count} 种语言示例', languageCount === 1 ? '1 language with examples' : '{count} languages with examples')
              .replace('{count}', languageCount)}
          </span>
        </div>}
        {selected && <div className="call-example-language-list">
          {selected.snippets.map(snippet => <ExampleCode key={selectedId + '-' + snippet.language} {...snippet}
            t={t} canEdit={library.canEdit} editingBlocked={loadState !== 'ready' || confirmingDelete} busy={busy} draft={draft}
            onEdit={() => setDraft({ ...snippet, originalCode: snippet.code, error: '', conflict: false })}
            onChange={updateDraft} onSave={saveCode} onCancel={() => {
              if (draft.conflict) retryLoad();
              setDraft(null);
            }}/>)}
        </div>}
      </section>
    </div>
    {creating && <CreateModal title={t('新增模板')} visible centered width="min(480px, calc(100vw - 32px))"
      className="call-example-create-dialog" maskClosable={!dirtyCreation && !busy} onCancel={cancelCreation} footer={<>
        <Button disabled={busy} onClick={cancelCreation}>{t('取消')}</Button>
        <Button theme="solid" htmlType="submit" form={createFormId} loading={busy}
          disabled={busy || loadState !== 'ready'}>{t('新增', 'Add')}</Button>
      </>}>
      <form className="call-example-create" id={createFormId} onSubmit={event => {
        event.preventDefault();
        createTemplate();
      }}>
        <div className="call-example-create-field">
          <span id={createFormId + '-format'}>{t('接口格式')}</span>
          <Select aria-labelledby={createFormId + '-format'} value={creation.format} disabled={busy}
            prefix={<FormatIcon name={availableFormats.find(item => item.protocol === creation.format)?.name ?? ''}/>}
            renderItem={({ label }) => <span className="call-example-format-option"><FormatIcon name={label}/>{label}</span>}
            optionList={[...availableFormats.map(({ protocol, name }) => ({ value: protocol, label: name })),
              { value: '', label: t('自定义接口格式') }]} onChange={value => updateCreation('format', value ?? '')}/>
        </div>
        {!creation.format && <div className="call-example-create-field">
          <label htmlFor={createFormId + '-protocol'}><span aria-hidden="true">*</span>{t('接口格式名称')}</label>
          <Input id={createFormId + '-protocol'} name="protocol" required maxLength={callExampleTemplateNameMaxLength}
            placeholder={t('请输入接口格式名称', 'Enter an API format name')} value={creation.protocol} readOnly={busy}
            onChange={value => updateCreation('protocol', value)}/>
        </div>}
        <div className="call-example-create-field">
          <label htmlFor={createFormId + '-mode'}><span aria-hidden="true">*</span>{t('场景名称')}</label>
          <Input autoFocus id={createFormId + '-mode'} name="mode" required maxLength={callExampleTemplateNameMaxLength}
            placeholder={t('请输入场景名称', 'Enter a scenario name')} value={creation.mode} readOnly={busy}
            onChange={value => updateCreation('mode', value)}/>
        </div>
        {creation.error && <p className="call-example-error" role="alert">{creation.error}</p>}
      </form>
    </CreateModal>}
    {discardCreation && <Modal title={t('放弃新增模板？', 'Discard new template?')} centered
      onClose={() => setDiscardCreation(false)} footer={<>
        <Button onClick={() => setDiscardCreation(false)}>{t('继续编辑')}</Button>
        <Button theme="solid" type="danger" onClick={() => {
          setDiscardCreation(false);
          setCreation(null);
        }}>{t('放弃本次修改')}</Button>
      </>}>
      {t('已填写的接口格式和场景名称将不会保存。', 'The API format and scenario name will not be saved.')}
    </Modal>}
    {confirmingDelete && <Modal title={t('删除模板', 'Delete Template')} description={templateLabel} centered
      onClose={cancelDelete} footer={<>
        <Button disabled={busy} onClick={cancelDelete}>{t('取消')}</Button>
        <Button theme="solid" type="danger" loading={busy} disabled={!canDelete} onClick={deleteTemplate}>{t('确认删除')}</Button>
      </>}>
      <Typography.Paragraph>{t('当前没有模型卡片引用此模板。删除后，模板及所有语言的示例代码都无法恢复。',
        'No model cards use this template. Deleting it permanently removes the template and all its code examples.')}</Typography.Paragraph>
      {deleteError && <Notice error>{deleteError}</Notice>}
    </Modal>}
  </div>;
}
