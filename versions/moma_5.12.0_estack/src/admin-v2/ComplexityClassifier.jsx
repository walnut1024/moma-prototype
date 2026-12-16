import { useId, useRef, useState } from 'react';
import { AdminModal } from './AdminOverlay';
import { useChannelText } from './channel-language';
import ComplexityParameters, { ModelPicker } from './ComplexityParameters';
import { classifierServiceIssue, switchClassifier } from './complexity-routing-config.mjs';
import { IconHelpCircle, IconSetting } from './xa24/HaloIcons.jsx';
import { Button, Select, Tooltip } from './xa24/HaloUI.jsx';

const comparisonRows = [
  [['判断对象', 'What it evaluates'], ['任务本身', 'The task itself'],
    ['任务与模型档位的匹配程度', 'How well a model tier fits the task']],
  [['核心指标', 'Main metric'], ['复杂度评分', 'Complexity score'], ['预测成功率', 'Predicted success rate']],
  [['决策逻辑', 'Decision rule'], ['难度匹配', 'Match task difficulty'], ['能力达标', 'Meet the required capability']],
  [['核心参数', 'Main setting'], ['复杂度分级阈值', 'Complexity tier boundaries'],
    ['预测成功率阈值', 'Predicted success threshold']],
  [['优化目标', 'Goal'], ['合理分配模型能力', 'Allocate model capability to match each task'],
    ['在满足预测质量门槛的前提下降低成本', 'Reduce cost while meeting the predicted quality threshold']],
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
  const title = t('分类方式', 'Classification method');
  const algorithm = t('分类算法', 'Classification algorithm');
  const complexityName = t('任务复杂度路由', 'Task Complexity Routing');
  const ruleName = t('基于规则的分类', 'Rule-based classification');
  const scoringHelp = t('根据请求的文本特征及预设评分规则计算任务复杂度，并确定对应模型档位。',
    'Scores task complexity from the request’s text features and configured rules, then selects the corresponding model tier.');

  const { type } = draft;
  const usesRules = type === 'heuristic' || type === 'heuristic_v2';
  const modelLabel = t('分类模型', 'Classifier model');
  const serviceError = type === 'llm' && services && classifierServiceIssue(draft, new Map(services.map(row => [row.id, row])));
  const family = usesRules ? 'heuristic' : type;
  const successName = t('任务成功率路由', 'Task Success Routing');
  const parametersLabel = t('分类参数', 'Classification parameters');
  const comparisonLabel = t('分类算法对照', 'Compare classification algorithms');
  const ruleHelp = t('根据关键词、文本特征、Token 数量、评分权重及阈值判断复杂度',
    'Uses keywords, text features, token counts, scoring weights, and thresholds to determine complexity.');
  const scoringSummary = t('这个任务有多难？应该使用什么档位的模型？',
    'How difficult is this task, and which model tier should handle it?');
  const helpRows = [
    [t('启发式规则分类器（Heuristic）', 'Heuristic'), ruleHelp],
    [t('大模型分类器（LLM Classifier）', 'LLM Classifier'),
      t('通过通用大模型和分类 Prompt 判断复杂度',
        'Uses a general-purpose LLM and a classification prompt to determine complexity.')],
  ];
  const classifierHelp = <span className="complexity-classifier-help">
    <strong>{t('分类器（Classifier）', 'Classifier')}</strong>
    {helpRows.map(([name, description]) => <span key={name}>
      <b>{name}</b>{t('：', ': ')}{description}
    </span>)}
  </span>;
  const algorithmHelp = <div className="complexity-classifier-comparison" ref={focusComparison} tabIndex={0}>
    <div className="complexity-classifier-help">
      <div><strong>{complexityName}</strong>{t('：', ': ')}{scoringSummary}</div>
      <div><strong>{successName}</strong>{t('：', ': ')}{t(
        '低档位模型能不能完成这个任务？如果能，就没必要使用更高档位的模型。',
        'Can a lower-tier model complete this task? If it can, there’s no need to use a higher tier.',
      )}</div>
    </div>
    <table className="complexity-classifier-comparison-table">
      <caption>{t('两种路由的本质区别', 'How the two routing methods differ')}</caption>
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
    <div className="complexity-classifier-help">
      <div><b>{t('基于复杂度评分的分类', 'Complexity score classification')}</b>{t('：', ': ')}{scoringHelp}</div>
      <div><b>{t('基于成功率预测的分类', 'Predicted success classification')}</b>{t('：', ': ')}{t(
        '预测不同模型档位完成当前任务的成功概率，优先选择满足预设成功率阈值的最低模型档位，兼顾任务质量与调用成本。',
        'Predicts the probability of success at each model tier and prefers the lowest tier that meets the configured threshold, balancing quality and cost.',
      )}</div>
    </div>
  </div>;

  function selectType(next) {
    if (next !== type) onChange(next === value.type ? value : switchClassifier(value, next));
  }

  function closeParameters() {
    setParametersOpen(false);
    onParametersDirtyChange(false);
    requestAnimationFrame(() => settingsButton.current?.focus({ preventScroll: true }));
  }

  const settings = <Tooltip content={parametersLabel} position="bottom" transferClassName="xa24-table-tooltip">
    <Button ref={settingsButton} aria-label={parametersLabel} aria-haspopup="dialog" icon={<IconSetting aria-hidden="true"/>}
      disabled={saving} onClick={() => setParametersOpen(true)}/>
  </Tooltip>;

  return <section className="complexity-classifier" aria-label={title}>
    <div className="complexity-classifier-row complexity-classifier-controls">
      <div className="complexity-classifier-field complexity-classifier-family">
        <HelpLabel id={`${id}-family`} label={title} content={classifierHelp}/>
        <Select id={`${id}-family`} aria-labelledby={`${id}-family-label`} value={family}
          disabled={disabled || saving}
          optionList={[
            { value: 'heuristic', label: ruleName },
            { value: 'llm', label: t('基于 LLM 的分类', 'LLM classification') },
          ]}
          onChange={next => {
            if (next !== family) selectType(next === 'heuristic' && value.type === 'heuristic_v2' ? value.type : next);
          }}/>
      </div>
      {type === 'llm' && services && <div className="complexity-classifier-field complexity-classifier-llm">
        <HelpLabel label={modelLabel} content={t(
          '请选择支持非流式调用和 JSON Schema 结构化输出的模型。调用分类模型会增加响应时间，并可能产生额外费用。',
          'Choose a model that supports non-streaming requests and JSON Schema output. Classification adds latency and may incur charges.',
        )}/>
        <div className="complexity-classifier-algorithm-controls">
          <ModelPicker label={modelLabel} services={services} forClassification disabled={disabled || saving}
            value={draft.modelServiceId} onChange={modelServiceId => onChange({ ...draft, modelServiceId })}/>
          {settings}
        </div>
      </div>}
      {usesRules && <div className="complexity-classifier-field complexity-classifier-algorithm">
        <div className="complexity-classifier-algorithm-label">
          <label id={`${id}-heuristic-label`} htmlFor={`${id}-heuristic`}>{algorithm}</label>
          <Button aria-label={comparisonLabel} aria-haspopup="dialog" theme="borderless" size="small"
            className="complexity-classifier-comparison-trigger" icon={<IconHelpCircle aria-hidden="true"/>}
            onClick={() => setComparisonOpen(true)}/>
        </div>
        <div className="complexity-classifier-algorithm-controls">
          <Select id={`${id}-heuristic`} aria-labelledby={`${id}-heuristic-label`} value={type}
            disabled={disabled || saving}
            optionList={[
              { value: 'heuristic', label: complexityName },
              { value: 'heuristic_v2', label: successName },
            ]}
            onChange={selectType}/>
          {settings}
        </div>
      </div>}
      {change.dirty && <div className="complexity-classifier-actions">
        <Button disabled={saving} onClick={onDiscard}>{t('取消', 'Cancel')}</Button>
        <Button theme="solid" loading={saving} disabled={disabled || saving || Boolean(serviceError)}
          onClick={() => onSave(draft)}>{t('保存配置', 'Save Configuration')}</Button>
      </div>}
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
      onTrial={onTrial} previewing={previewing} tiers={tiers} revision={revision} disabled={disabled} saving={saving}
      onDirtyChange={onParametersDirtyChange} onCancel={closeParameters} onSave={onSave}/>}
  </section>;
}
