import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { AdminSideSheet } from './AdminOverlay';
import { modelTypeLabel } from '../model-types.mjs';
import { tierLabels, weightLabels } from './ComplexityTrial';
import { useChannelText } from './channel-language';
import { COMPLEXITY_TIERS, HEURISTIC_DIMENSION_WEIGHTS, HEURISTIC_TIER_BOUNDARIES, HEURISTIC_TOKEN_THRESHOLDS,
  acceptsRoutingService, CLASSIFIER_TIMEOUT_MS, classifierServiceIssue, complexityRoutingIssue, parseHeuristicKeywords,
  rebalanceHeuristicWeights } from './complexity-routing-config.mjs';
import { IconDelete, IconPlus } from './xa24/HaloIcons.jsx';
import { Button, Input, InputNumber, RadioGroup, Select, Slider, Switch, TagInput } from './xa24/HaloUI.jsx';

const thresholdGroups = [
  {
    key: 'tierBoundaries', title: ['复杂度分级阈值', 'Complexity tier boundaries'],
    defaults: HEURISTIC_TIER_BOUNDARIES, min: -1, max: 1, step: 0.01,
    labels: [['simpleMedium', '简单 → 普通', 'Simple → Medium'],
      ['mediumComplex', '普通 → 复杂', 'Medium → Complex'],
      ['complexReasoning', '复杂 → 深度推理', 'Complex → Reasoning']],
  },
  {
    key: 'tokenThresholds', title: ['预估 Token 数量阈值', 'Estimated token thresholds'],
    defaults: HEURISTIC_TOKEN_THRESHOLDS, min: 0, step: 1, precision: 0,
    labels: [['simple', '短文本阈值', 'Short prompt threshold'], ['complex', '长文本阈值', 'Long prompt threshold']],
  },
];

function NumberField({ id, label, unit, ...props }) {
  return <div className="complexity-parameter-number">
    <label htmlFor={id}>{label}</label>
    <InputNumber id={id} aria-label={label} hideButtons suffix={unit} {...props}/>
  </div>;
}

function KeywordTags({ onChange, ...props }) {
  return <TagInput className="complexity-keyword-tags" parseTags={parseHeuristicKeywords} addOnBlur
    onChange={tags => onChange(parseHeuristicKeywords(tags.join('\n')))} {...props}/>;
}

function weightPercent(text) {
  const value = text.trim();
  return /^\d{1,3}$/.test(value) && Number(value) <= 100 ? Number(value) : null;
}

function WeightField({ id, label, name, weights, entry, disabled, onEdit, onChange }) {
  const t = useChannelText();
  const dragStart = useRef(null);
  const typingStart = useRef(null);
  const percent = Number((weights[name] * 100).toFixed(6));
  const invalid = entry !== undefined && weightPercent(entry) === null;
  const errorId = `${id}-error`;

  function edit(raw) {
    typingStart.current ??= weights;
    onEdit(name, raw);
    const next = weightPercent(raw);
    if (next !== null && next !== percent) onChange(name, next, typingStart.current);
  }
  function finishTyping() {
    typingStart.current = null;
    if (entry !== undefined && !invalid) onEdit(name, undefined);
  }
  function endDrag() { dragStart.current = null; }

  return <div className="complexity-weight-row">
    <label htmlFor={id}>{label}</label>
    <Slider id={id} min={0} max={100} step={1} value={Math.round(percent)} disabled={disabled} aria-valuetext={`${percent}%`}
      onPointerDown={() => { dragStart.current = weights; }} onPointerCancel={endDrag} onBlur={endDrag}
      onChange={next => {
        onEdit(name, undefined);
        onChange(name, next, dragStart.current ?? weights);
      }} onAfterChange={endDrag}/>
    <Input aria-label={t(`${label}百分比`, `${label} percentage`)} inputMode="numeric" disabled={disabled}
      aria-invalid={invalid || undefined} aria-describedby={invalid ? errorId : undefined}
      suffix="%" value={entry ?? String(percent)}
      onChange={edit} onBlur={finishTyping} onEnterPress={finishTyping}/>
    {invalid && <p id={errorId} className="complexity-parameters-error" style={{ gridColumn: '2 / -1' }}>
      {t('请输入 0–100 的整数', 'Enter a whole number from 0 to 100')}
    </p>}
  </div>;
}

export function ModelPicker({ label, services, value, onChange, disabled, forClassification = false }) {
  const t = useChannelText();
  const options = services.filter(row => acceptsRoutingService(row, forClassification));
  const groups = ['text', 'multimodal'].map(type => ({
    label: t(modelTypeLabel(type)),
    children: options.filter(row => row.type === type).map(({ id, name, callId }) => ({
      value: id, label: !callId || name === callId ? name : t(`${name}（${callId}）`, `${name} (${callId})`),
    })),
  })).filter(group => group.children.length);
  const missing = value && !options.some(item => item.id === value);
  const unavailable = missing && services.find(row => row.id === value);
  return <div className="complexity-parameter-number">
    <Select className="complexity-model-picker" aria-label={label} aria-required="true" filter value={missing ? '' : value}
      placeholder={options.length ? t('搜索服务名称或模型 ID', 'Search by service name or model ID') : t('暂无符合条件的模型服务', 'No eligible services')}
      disabled={disabled || !options.length} optionList={groups} onChange={onChange}/>
    {missing && <p className="complexity-parameters-error" role="alert">
      {unavailable?.name} {t('原服务已不可用，请重新选择。', 'The saved service is unavailable. Select another service.')}</p>}
    {!options.length && <p className="complexity-parameters-hint">{forClassification
      ? t('请先在「模型服务」中为对话模型配置 /v1/chat/completions 端点并启动服务。',
        'Configure /v1/chat/completions for a conversation model and start the service in Model Services.')
      : t('请先启动支持对话生成的模型服务。', 'Start a conversation service first.')}</p>}
  </div>;
}

function LlmFields({ id, draft, services, editable, update }) {
  const t = useChannelText();
  const modelLabel = t('分类模型', 'Classifier model');
  const defaultLabel = t('默认模型', 'Default model');
  return <>
    <fieldset>
      <legend>{modelLabel}</legend>
      <ModelPicker label={modelLabel} services={services} forClassification disabled={!editable}
        value={draft.modelServiceId} onChange={modelServiceId => update({ modelServiceId })}/>
      <p className="complexity-parameters-hint">{t(
        '仅列出服务中且支持 OpenAI Chat Completions 的语言模型和多模态理解模型。请确认服务支持非流式调用和 JSON Schema 结构化输出。',
        'Only active language and multimodal services with OpenAI Chat Completions are listed. Choose a service that supports non-streaming requests and JSON Schema output.')}</p>
      <NumberField id={id + '-timeout'} label={t('分类超时时间', 'Classification timeout')} unit={t('毫秒', 'ms')}
        min={1} step={1} precision={0} value={draft.timeoutMs ?? CLASSIFIER_TIMEOUT_MS} disabled={!editable}
        onChange={next => update({ timeoutMs: next === '' ? '' : Number(next) })}/>
      {draft.timeoutMs === '' && <p role="alert" className="complexity-parameters-error">
        {t('请输入分类超时时间。', 'Enter a classification timeout.')}</p>}
      <p className="complexity-parameters-hint">{t('调用分类模型会增加响应时间，并可能产生额外费用。',
        'Calling the classifier adds latency and may incur charges.')}</p>
    </fieldset>
    <fieldset>
      <legend>{t('分类失败处理', 'On classification failure')}</legend>
      <RadioGroup value={draft.fallback ?? 'heuristic'} disabled={!editable}
        options={[{ value: 'heuristic', label: t('回退至启发式规则', 'Use heuristic scoring') },
          { value: 'default_model', label: t('使用默认模型', 'Use default model') }]}
        onChange={event => update({ fallback: event.target.value, defaultServiceId: undefined })}/>
      {draft.fallback === 'default_model' && <div className="complexity-llm-default">
        <span>{defaultLabel}</span>
        <ModelPicker label={defaultLabel} services={services} disabled={!editable} value={draft.defaultServiceId}
          onChange={defaultServiceId => update({ defaultServiceId })}/>
        <p className="complexity-parameters-hint">{t('分类失败时跳过档位选择，直接使用默认模型。', 'If classification fails, skip tier selection and use this model directly.')}</p>
      </div>}
    </fieldset>
  </>;
}

export default function ComplexityParameters({ title, services, value, initialValue = value, tiers, onTrial, previewing, revision, disabled, saving, onDirtyChange, onSave, onCancel }) {
  const t = useChannelText();
  const id = useId();
  const [openingRevision] = useState(revision);
  const [draft, setDraft] = useState(initialValue);
  const [autoBalance, setAutoBalance] = useState(false);
  const [weightEntries, setWeightEntries] = useState({});
  const [ruleRows, setRuleRows] = useState(null);
  const ruleId = useRef(0);
  const rulesSection = useRef(null);
  const nextRuleFocus = useRef(null);
  const savePending = useRef(false);
  const [error, setError] = useState('');
  const isWeighted = draft.type === 'heuristic';
  const isLlm = draft.type === 'llm';
  const baseRows = (draft.keywordTierRules ?? []).map(({ keywords, tier }, index) => ({
    id: `saved-${index}`, keywords, tier,
  }));
  const rows = ruleRows ?? baseRows;
  const classifier = {
    ...draft,
    ...(ruleRows === null ? {} : { keywordTierRules: ruleRows.map(({ keywords, tier }) => ({ keywords, tier })) }),
  };
  const dirty = JSON.stringify(classifier) !== JSON.stringify(value);
  const stale = revision !== openingRevision;
  const canEdit = !disabled && !stale;
  const editable = canEdit && !saving;
  const weights = { ...HEURISTIC_DIMENSION_WEIGHTS, ...draft.dimensionWeights };
  const savedWeights = { ...HEURISTIC_DIMENSION_WEIGHTS, ...value.dimensionWeights };
  const weightsChanged = Object.keys(savedWeights).some(name => weights[name] !== savedWeights[name]);
  const total = Number((Object.values(weights).reduce((sum, weight) => sum + weight, 0) * 100).toFixed(6));
  const difference = Number(Math.abs(100 - total).toFixed(6));
  const invalidWeightEntry = Object.values(weightEntries).some(entry => weightPercent(entry) === null);
  const weightIssue = isWeighted && (invalidWeightEntry || weightsChanged && total !== 100);
  const availableTiers = COMPLEXITY_TIERS.filter(tier => tiers[tier].length !== 0);
  const missingTierNames = COMPLEXITY_TIERS.filter(tier => !tiers[tier].length && rows.some(rule => rule.tier === tier))
    .map(tier => t(...tierLabels[tier])).join(t('、', ', '));
  const missingTierHintId = `${id}-missing-tiers`;
  const serviceIssue = classifierServiceIssue(classifier, new Map(services.map(row => [row.id, row])));
  const llmBlocked = isLlm && (Boolean(serviceIssue) || draft.timeoutMs === '');
  const tierOptions = COMPLEXITY_TIERS.map(tier => ({
    value: tier, label: `${t(...tierLabels[tier])} (${tier})`,
  }));

  useEffect(() => { onDirtyChange(dirty || invalidWeightEntry); }, [dirty, invalidWeightEntry, onDirtyChange]);
  useLayoutEffect(() => {
    const target = nextRuleFocus.current;
    if (!target) return;
    nextRuleFocus.current = null;
    rulesSection.current?.querySelector(`[data-rule-action="${target}"]`)?.focus();
  }, [ruleRows]);

  function updateNumber(group, name, next) {
    setError('');
    setDraft(current => {
      const parameters = { ...current[group] };
      if (next === '') delete parameters[name];
      else parameters[name] = Number(next);
      const result = { ...current };
      if (Object.keys(parameters).length) result[group] = parameters;
      else delete result[group];
      return result;
    });
  }

  function updateWeights(name, next, original) {
    setError('');
    setDraft(current => {
      const dimensionWeights = autoBalance ? rebalanceHeuristicWeights(original, name, next)
        : { ...HEURISTIC_DIMENSION_WEIGHTS, ...current.dimensionWeights, [name]: next / 100 };
      const result = { ...current, dimensionWeights };
      if (Object.keys(savedWeights).every(key => dimensionWeights[key] === savedWeights[key])) {
        if (value.dimensionWeights === undefined) delete result.dimensionWeights;
        else result.dimensionWeights = value.dimensionWeights;
      }
      return result;
    });
  }

  function editWeightEntry(name, entry) {
    setWeightEntries(current => {
      if (entry !== undefined) return { ...current, [name]: entry };
      if (!Object.hasOwn(current, name)) return current;
      const next = { ...current };
      delete next[name];
      return next;
    });
  }

  function updateRules(next) {
    setError('');
    setRuleRows(next);
  }

  function removeRule(index) {
    nextRuleFocus.current = (rows[index + 1] ?? rows[index - 1])?.id ?? 'add';
    updateRules(rows.filter((_, position) => position !== index));
  }

  function reset() {
    const result = { ...draft, keywordTierRules: [] };
    if (isLlm) {
      result.timeoutMs = CLASSIFIER_TIMEOUT_MS;
      result.fallback = 'heuristic';
      delete result.defaultServiceId;
    } else if (isWeighted) {
      delete result.dimensionWeights;
      delete result.tierBoundaries;
      delete result.tokenThresholds;
      result.customTechnicalKeywords = [];
    } else {
      delete result.successThreshold;
    }
    setDraft(result);
    setWeightEntries({});
    setRuleRows(null);
    setError('');
  }

  function cancel() {
    if (!saving && !savePending.current) onCancel();
  }

  function validate() {
    const problem = complexityRoutingIssue({ classifier, tiers }) || serviceIssue;
    setError(problem ? t(problem) : '');
    return !problem;
  }

  async function save() {
    if (!editable || !dirty || weightIssue || missingTierNames || savePending.current || !validate()) return;
    savePending.current = true;
    try {
      if (await onSave(classifier)) onCancel();
    } finally {
      savePending.current = false;
    }
  }

  if (previewing) return null;

  return <AdminSideSheet title={title} width={592} visible closable={!saving} closeOnEsc={!saving} onCancel={cancel} footer={<>
    {error && <p className="complexity-parameters-error complexity-parameters-apply-error" role="alert">{error}</p>}
    {onTrial && <Button disabled={!editable || llmBlocked || weightIssue || Boolean(missingTierNames)}
      onClick={() => { if (validate()) onTrial({ classifier, dirty, revision }); }}>{t('路由试算', 'Test routing')}</Button>}
    <Button disabled={saving} onClick={cancel}>{t('取消', 'Cancel')}</Button>
    {(canEdit || saving) && <Button theme="solid" loading={saving} disabled={!editable || !dirty || llmBlocked || weightIssue || Boolean(missingTierNames)}
      aria-describedby={missingTierNames ? missingTierHintId : undefined} onClick={save}>{t('保存配置', 'Save Configuration')}</Button>}
  </>}>
    <div className="complexity-parameters">
      {stale && !saving && <p className="complexity-parameters-error" role="alert">{t(
        '配置已更新，请关闭抽屉后重新打开。', 'The configuration changed. Close and reopen this drawer.')}</p>}
      {editable && <div className="complexity-parameters-reset">
        <Button onClick={reset}>{t('恢复默认', 'Restore defaults')}</Button>
      </div>}
      {isLlm ? <LlmFields id={id} draft={draft} services={services} editable={editable}
        update={patch => { setError(''); setDraft(current => ({ ...current, ...patch })); }}/> : isWeighted ? <>
        <fieldset>
          <legend>{t('评分权重', 'Scoring weights')}</legend>
          {editable && <div className="complexity-weight-settings">
            <p className="complexity-parameters-hint">{autoBalance
              ? t('调整一项，其余权重按比例配平。', 'Editing a weight rebalances the others proportionally.')
              : t('逐项调整，合计达到 100% 后保存。', 'Set each weight separately and save at 100%.')}</p>
            <div className="complexity-weight-balance-toggle">
              <Switch size="small" checked={autoBalance} onChange={setAutoBalance} aria-label={t('自动配平', 'Auto balance')}/>
              <span aria-hidden="true">{t('自动配平', 'Auto balance')}</span>
            </div>
          </div>}
          <div className="complexity-weight-list">
            {weightLabels.map(([name, chinese, english]) => <WeightField key={name} id={`${id}-${name}`}
              label={t(chinese, english)} name={name} weights={weights} entry={weightEntries[name]}
              onEdit={editWeightEntry} onChange={updateWeights} disabled={!editable}/>)}
          </div>
          <div className="complexity-weight-total">
            <span>{t('权重合计', 'Total weight')}</span>
            <output data-balanced={total === 100 && !invalidWeightEntry}>
              {total}%
              {!invalidWeightEntry && total < 100 && <small>{t(
                `还差 ${difference} 个百分点`, `${difference} percentage points remaining`)}</small>}
              {!invalidWeightEntry && total > 100 && <small>{t(
                `超出 ${difference} 个百分点`, `${difference} percentage points over`)}</small>}
            </output>
          </div>
        </fieldset>
        {thresholdGroups.map(({ key, title: name, defaults, labels, ...numeric }) => <fieldset key={key}>
          <legend>{t(...name)}</legend>
          <div className="complexity-parameter-thresholds">
            {labels.map(([field, chinese, english]) => <NumberField key={field} id={`${id}-${key}-${field}`}
              label={t(chinese, english)} unit={key === 'tokenThresholds' ? 'Token' : undefined}
              value={draft[key]?.[field] ?? defaults[field]} disabled={!editable}
              onChange={next => updateNumber(key, field, next)} {...numeric}/>)}
          </div>
        </fieldset>)}
        <fieldset>
          <legend id={`${id}-technical-label`}>{t('自定义技术关键词', 'Custom technical keywords')}</legend>
          <KeywordTags aria-labelledby={`${id}-technical-label`} aria-describedby={`${id}-technical-hint`}
            value={draft.customTechnicalKeywords ?? []} disabled={!editable}
            placeholder={t('输入关键词后按回车，例如 Kafka', 'Enter a keyword, e.g. Kafka')}
            onChange={customTechnicalKeywords => {
              setError('');
              setDraft(current => ({ ...current, customTechnicalKeywords }));
            }}/>
          <p className="complexity-parameters-hint" id={`${id}-technical-hint`}>{t(
            '补充内置词库。至少命中 2 个不同技术词才为「技术术语」加分，档位由总分决定。按字面匹配，忽略大小写，不支持正则表达式。',
            'Adds to the built-in list. Two or more distinct terms boost the technical terms score, and the total score determines the tier. Uses literal, case-insensitive matching. Regular expressions are unavailable.')}</p>
        </fieldset>
      </> : <fieldset>
        <legend>{t('成功率配置', 'Success rate')}</legend>
        <NumberField id={`${id}-success`} label={t('预测成功率阈值', 'Predicted success threshold')}
          value={draft.successThreshold ?? 0.75} min={0} max={1} step={0.01} disabled={!editable}
          onChange={next => {
            setError('');
            setDraft(current => {
              const result = { ...current };
              if (next === '') delete result.successThreshold;
              else result.successThreshold = Number(next);
              return result;
            });
          }}/>
      </fieldset>}
      <fieldset ref={rulesSection}>
        <legend>{t('关键词直达规则', 'Keyword routing rules')}</legend>
        <p className="complexity-parameters-hint" id={`${id}-rule-hint`}>{t(
          '命中任一关键词即按该条规则进入目标档位，多条命中时取最高档。忽略大小写。中文和含空格的短语按子串匹配，英文单词需完整匹配。',
          'A literal, case-insensitive match to any keyword selects the rule’s target tier. If multiple rules match, the highest tier wins.')}</p>
        <div className="complexity-keyword-rules">
          {rows.map((row, index) => <div key={row.id} className="complexity-keyword-rule">
            <KeywordTags value={row.keywords} aria-label={t(`规则 ${index + 1} 关键词`, `Rule ${index + 1} keywords`)}
              aria-describedby={`${id}-rule-hint`} disabled={!editable} autoFocus={row.id === `new-${ruleId.current}`}
              placeholder={t('输入关键词后按回车', 'Type a keyword and press Enter')} onChange={keywords =>
                updateRules(rows.map(item => item === row ? { ...item, keywords } : item))}/>
            <Select aria-label={t(`规则 ${index + 1} 目标档位`, `Rule ${index + 1} target tier`)}
              value={row.tier} optionList={tierOptions} placeholder={t('选择目标档位', 'Select target tier')}
              disabled={!editable} onChange={tier => updateRules(rows.map(item => item === row ? { ...item, tier } : item))}/>
            {editable && <Button theme="borderless" icon={<IconDelete aria-hidden="true"/>}
              data-rule-action={row.id}
              aria-label={t(`移除规则 ${index + 1}`, `Remove rule ${index + 1}`)}
              onClick={() => removeRule(index)}/>}
          </div>)}
        </div>
        {editable && <Button data-rule-action="add" icon={<IconPlus aria-hidden="true"/>} onClick={() => {
          ruleId.current += 1;
          updateRules([...rows, { id: `new-${ruleId.current}`, keywords: [], tier: availableTiers.length === 1 ? availableTiers[0] : '' }]);
        }}>{t('添加规则', 'Add rule')}</Button>}
        <div role="status">
          {missingTierNames ? <p id={missingTierHintId} className="complexity-parameters-error">{t(
            `请先为${missingTierNames}添加模型服务并保存档位配置。`,
            `Add model services to ${missingTierNames} and save those tiers first.`)}</p> : editable && <p className="complexity-parameters-hint">{t(
            '保存分类配置前，请为每个目标档位添加模型服务并保存该档位。',
            'Add a model service to each target tier and save that tier before saving the classifier.')}</p>}
        </div>
      </fieldset>
    </div>
  </AdminSideSheet>;
}
