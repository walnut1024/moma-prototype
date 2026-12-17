import { useId, useRef, useState } from 'react';
import { AdminModal } from './AdminOverlay';
import { useChannelText } from './channel-language';
import ComplexityParameters, { ModelPicker } from './ComplexityParameters';
import { classifierServiceIssue, switchClassifier } from './complexity-routing-config.mjs';
import { IconHelpCircle } from './xa24/HaloIcons.jsx';
import { Button, Select, Tooltip } from './xa24/HaloUI.jsx';

const comparisonRows = [
  [['判断依据', 'What it evaluates'], ['任务有多难', 'How difficult the task is'], ['模型能否完成任务', 'Whether the model can complete the task']],
  [['选择策略', 'Selection strategy'], ['根据复杂度匹配模型档位', 'Match the model tier to the task difficulty'],
    ['选择满足成功率要求的最低档位', 'Choose the lowest tier that meets the required success rate']],
  [['核心参数', 'Main setting'], ['复杂度分级阈值', 'Complexity tier boundaries'],
    ['预测成功率阈值', 'Predicted success threshold']],
];

function HelpLabel({ id, label, content }) {
  return <Tooltip content={content} position="bottomLeft" transferClassName="xa24-table-tooltip complexity-classifier-tooltip">
    <span className="complexity-classifier-label" tabIndex={0}>
      {id ? <label id={`${id}-label`} htmlFor={id}>{label}</label> : <span>{label}</span>}
      <IconHelpCircle aria-hidden="true"/>
    </span>
  </Tooltip>;
}

function focusComparison(node) {
  if (!node) return;
  const frame = requestAnimationFrame(() => node.focus({ preventScroll: true }));
  return () => cancelAnimationFrame(frame);
}

export default function ComplexityClassifier({ value, draft, change, onChange, onDiscard, services, tiers, revision,
  disabled, saving, onSave, onParametersDirtyChange, feedback, onTrial, previewing }) {
  const t = useChannelText();
  const id = useId();
  const [parametersOpen, setParametersOpen] = useState(false);
  const [comparisonOpen, setComparisonOpen] = useState(false);
  const settingsButton = useRef(null);
  const otherFamily = useRef(null);
  const title = t('分类方式', 'Classification method');
  const algorithm = t('分类算法', 'Classification algorithm');
  const complexityName = t('任务复杂度路由', 'Task Complexity Routing');
  const ruleName = t('基于规则', 'Rule-based');
  const llmName = t('基于 LLM', 'LLM-based');
  const { type } = draft;
  const usesRules = type === 'heuristic' || type === 'heuristic_v2';
  const modelLabel = t('分类模型', 'Classifier model');
  const serviceError = type === 'llm' && services && classifierServiceIssue(draft, new Map(services.map(row => [row.id, row])));
  const family = usesRules ? 'heuristic' : type;
  const successName = t('任务成功率路由', 'Task Success Routing');
  const parametersLabel = t('高级参数', 'Advanced settings');
  const comparisonLabel = t('分类算法对照', 'Compare classification algorithms');
  const classifierHelp = <span className="complexity-classifier-help">
    <span><b>{ruleName}</b>　{t('按关键词和文本特征判断任务档位。', 'Use keywords and text features to determine the tier.')}</span>
    <span><b>{llmName}</b>　{t('由所选模型判断任务档位。', 'Use the selected model to determine the tier.')}</span>
  </span>;
  const algorithmHelp = <div className="complexity-classifier-comparison" ref={focusComparison} tabIndex={0}>
    <table className="complexity-classifier-comparison-table">
      <thead><tr>
        <th scope="col">{t('对比维度', 'Dimension')}</th>
        <th scope="col">{complexityName}</th>
        <th scope="col">{successName}</th>
      </tr></thead>
      <tbody>
        {comparisonRows.map(([dimension, complexity, success]) => <tr key={dimension[0]}>
          <th scope="row">{t(...dimension)}</th>
          <td>{t(...complexity)}</td>
          <td>{t(...success)}</td>
        </tr>)}
      </tbody>
    </table>
  </div>;

  function selectFamily(next) {
    if (next === family) return;
    // Only the visible family is submitted. Keep the other selection for this editing session.
    const previous = otherFamily.current;
    const baseline = JSON.stringify(value);
    otherFamily.current = { baseline, draft };
    onChange(previous?.baseline === baseline ? previous.draft : switchClassifier(value, next));
  }

  function closeParameters() {
    setParametersOpen(false);
    onParametersDirtyChange(false);
    requestAnimationFrame(() => settingsButton.current?.focus({ preventScroll: true }));
  }

  return <section className="complexity-classifier" aria-label={title}>
    <div className="complexity-classifier-row complexity-classifier-controls">
      <div className="complexity-classifier-field complexity-classifier-family">
        <HelpLabel id={`${id}-family`} label={title} content={classifierHelp}/>
        <Select id={`${id}-family`} aria-labelledby={`${id}-family-label`} value={family}
          disabled={disabled || saving}
          optionList={[
            { value: 'heuristic', label: ruleName },
            { value: 'llm', label: llmName },
          ]}
          onChange={selectFamily}/>
      </div>
      {type === 'llm' && services && <div className="complexity-classifier-field complexity-classifier-llm">
        <HelpLabel label={modelLabel} content={t(
          '请选择支持 OpenAI Chat Completions、非流式调用和 JSON Schema 结构化输出的模型。调用分类模型会增加响应时间，并可能产生额外费用。',
          'Choose a model that supports OpenAI Chat Completions, non-streaming requests and JSON Schema output. Classification adds latency and may incur charges.',
        )}/>
        <ModelPicker label={modelLabel} services={services} forClassification disabled={disabled || saving}
          value={draft.modelServiceId} onChange={modelServiceId => onChange({ ...draft, modelServiceId })}/>
      </div>}
      {usesRules && <div className="complexity-classifier-field complexity-classifier-algorithm">
        <div className="complexity-classifier-algorithm-label">
          <label id={`${id}-heuristic-label`} htmlFor={`${id}-heuristic`}>{algorithm}</label>
          <Button aria-label={comparisonLabel} aria-haspopup="dialog" theme="borderless" size="small"
            className="complexity-classifier-comparison-trigger" icon={<IconHelpCircle aria-hidden="true"/>}
            onClick={() => setComparisonOpen(true)}/>
        </div>
        <Select id={`${id}-heuristic`} aria-labelledby={`${id}-heuristic-label`} value={type}
          disabled={disabled || saving}
          optionList={[
            { value: 'heuristic', label: complexityName },
            { value: 'heuristic_v2', label: successName },
          ]}
          onChange={next => onChange({ ...draft, type: next })}/>
      </div>}
      <div className="complexity-classifier-actions">
        {(usesRules || (type === 'llm' && services)) && <Button ref={settingsButton} aria-haspopup="dialog"
          disabled={saving || (type === 'llm' && !draft.modelServiceId)}
          onClick={() => setParametersOpen(true)}>{parametersLabel}</Button>}
        {change.dirty && <>
          <Button disabled={saving} onClick={() => { otherFamily.current = null; onDiscard(); }}>{t('取消', 'Cancel')}</Button>
          <Button theme="solid" loading={saving} disabled={disabled || saving || Boolean(serviceError)}
            onClick={async () => { if (await onSave(draft)) otherFamily.current = null; }}>{t('保存配置', 'Save Configuration')}</Button>
        </>}
      </div>
    </div>
    {change.stale && <p className="complexity-parameters-error" role="alert">
      {t('分类配置已更新，请取消后重新配置。', 'The classification settings have changed. Cancel and edit again.')}
    </p>}
    {serviceError && draft.modelServiceId && !disabled && <p className="complexity-parameters-error" role="alert">{t(serviceError)}</p>}
    {feedback}
    {usesRules && comparisonOpen && <AdminModal visible title={comparisonLabel} width="min(660px, calc(100% - 32px))"
      className="complexity-classifier-comparison-dialog" onCancel={() => setComparisonOpen(false)} footer={null}>
      {algorithmHelp}
    </AdminModal>}
    {parametersOpen && <ComplexityParameters title={parametersLabel} services={services ?? []} value={value} initialValue={draft}
      onTrial={onTrial} previewing={previewing} tiers={tiers} revision={revision} disabled={disabled}
      onDirtyChange={onParametersDirtyChange} onCancel={closeParameters}
      onConfirm={next => { onChange(next); closeParameters(); }}/>}
  </section>;
}
