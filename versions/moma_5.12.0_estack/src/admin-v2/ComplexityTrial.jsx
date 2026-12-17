import { displayLabel } from '../display-label.mjs';
import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { channelEnglish, useChannelText } from './channel-language';
import { CLASSIFIER_TIMEOUT_MS, classifierServiceIssue, COMPLEXITY_TIERS, HEURISTIC_TIER_BOUNDARIES } from './complexity-routing-config.mjs';
import { previewClassification, previewSelection, selectTrialService, trialExample, TRIAL_EXAMPLE_PROMPT } from './complexity-trial.mjs';
import { projectTrialAccess, trialKeys, trialProjects } from './complexity-trial-access.mjs';
import { MODEL_SERVICE_PROTOCOLS, serviceEndpointOption } from './model-service-protocols.js';
import { Button, Empty, Progress, Select, TextArea } from './xa24/HaloUI.jsx';

export const weightLabels = [
  ['codePresence', '代码特征', 'Code signals'],
  ['reasoningMarkers', '推理特征', 'Reasoning signals'],
  ['technicalTerms', '技术术语', 'Technical terms'],
  ['tokenCount', 'Token 数量', 'Token count'],
  ['simpleIndicators', '简单任务特征', 'Simple task signals'],
  ['multiStepPatterns', '多步骤特征', 'Multistep signals'],
  ['questionComplexity', '问题复杂度', 'Question complexity'],
];
export const tierLabels = {
  SIMPLE: ['简单任务', 'Simple Tasks'], MEDIUM: ['普通任务', 'Medium Tasks'],
  COMPLEX: ['复杂任务', 'Complex Tasks'], REASONING: ['深度推理', 'Deep Reasoning'],
};

const examples = [
  ['简单问答', 'Simple question', '中国的首都是哪里？', 'What is the capital of China?'],
  ['问题分析', 'Analysis', '请分析数据库与缓存之间的数据一致性问题，并列出常见的解决方案。',
    'Analyze the consistency of a Redis cache and an HTTP cache and list common solutions.'],
  ['代码生成', 'Write code', TRIAL_EXAMPLE_PROMPT,
    'Write a Python function to first read the Redis cache and then cache missing data.'],
  ['数学推理', 'Math reasoning', '请用数学归纳法证明前 n 个奇数之和为 n²，并验证 n = 5 的情况。',
    'Prove by induction that the first n odd numbers sum to n², then verify the result for n = 5.'],
];

const percent = value => Number((value * 100).toFixed(2)) + '%';

function SignalBar({ label, value, display, highlighted }) {
  return <div className="complexity-trial-bar" data-highlighted={highlighted}>
    <span>{label}</span>
    <Progress percent={Math.abs(value) * 100} showInfo={false} aria-hidden="true" strokeWidth={8}
      stroke={value < 0 ? 'var(--xa24-warning)' : highlighted === false ? '#a8c7fb' : 'var(--xa24-primary)'}/>
    <strong>{display}</strong>
  </div>;
}

function ClassificationDetails({ result, classifier }) {
  const t = useChannelText();
  const index = COMPLEXITY_TIERS.indexOf(result.tier);
  if (result.cause === 'llm_classifier') return <div className="complexity-trial-breakdown">
    <h4>{t('LLM 分类', 'LLM classification')}</h4>
    <p>{t('模拟返回档位', 'Simulated tier')}　{result.tier}</p>
  </div>;
  if (result.keywords) return <div className="complexity-trial-breakdown">
    <h4>{t('关键词直达', 'Keyword match')}</h4>
    <p>{t('命中关键词', 'Matched keywords')}　{result.keywords.join(t('、', ', '))}</p>
    {classifier.type === 'llm' && <p>{t('已跳过 LLM 分类。', 'LLM classification skipped.')}</p>}
  </div>;
  if (result.probabilities) return <div className="complexity-trial-breakdown">
    <div className="complexity-trial-row">
      <h4>{t('各档预测成功率', 'Predicted success by tier')}</h4>
      <span>{t('成功率阈值', 'Success threshold')}　{percent(result.threshold)}</span>
    </div>
    {COMPLEXITY_TIERS.map((tier, i) => <SignalBar key={tier} label={t(...tierLabels[tier])}
      value={result.probabilities[i]} display={percent(result.probabilities[i])} highlighted={i === index}/>)}
    <p>{displayLabel('UltraFeedback', t('请求类型', 'Request type') + ' ' + result.requestType, t === channelEnglish)}</p>
    <p>{result.unmet ? t('各档均未达标，选择深度推理。', 'No tier met the threshold. Using Deep Reasoning.')
      : t('选择达到成功率阈值的最低档位。', 'The lowest tier that meets the success threshold is selected.')}</p>
  </div>;

  const { simpleMedium, mediumComplex, complexReasoning } = { ...HEURISTIC_TIER_BOUNDARIES, ...classifier.tierBoundaries };
  const range = [`< ${simpleMedium}`, `[${simpleMedium}, ${mediumComplex})`, `[${mediumComplex}, ${complexReasoning})`, `≥ ${complexReasoning}`][index];
  return <div className="complexity-trial-breakdown">
    <div className="complexity-trial-row">
      <h4>{t('评分明细', 'Score breakdown')}</h4>
      {!result.reasoningOverride && <span>{t('档位区间', 'Tier range')}　{range}</span>}
    </div>
    {result.dimensions.map(({ key, score, weight, contribution }, i) => {
      const [, cn, en] = weightLabels[i];
      const value = Number(contribution.toFixed(6));
      return <SignalBar key={key} value={value} display={value > 0 ? '+' + value : value}
        label={<>{t(cn, en)}<small>{score} × {percent(weight)}</small></>}/>;
    })}
    {result.reasoningOverride && <p>{t('命中多项推理特征，进入深度推理。', 'Multiple reasoning signals triggered Deep Reasoning.')}</p>}
    <p>{t(`预估 ${result.tokenCount} Tokens`, `Estimated ${result.tokenCount} tokens`)}
      {!!result.matched.length && <>　{t('匹配的技术词', 'Matched terms')}　{result.matched.join(t('、', ', '))}</>}</p>
  </div>;
}

const reasons = {
  empty: ['该档位尚未关联模型服务', 'No services configured in this tier'],
  offline: ['服务不可用', 'Service unavailable'],
  missing: ['未找到关联服务', 'Linked service not found'],
  denied: ['项目或密钥无调用权限', 'Project or key cannot use this service'],
  endpoint: ['未配置所选端点', 'Selected endpoint not configured'],
  budget: ['预算或额度不足', 'Insufficient budget or quota'],
};

function TrialResult({ result, classifier, example = false }) {
  const t = useChannelText();
  const { candidates, selected, probabilities, tier, rows, reason, fallback } = result;
  const direct = result.cause === 'default_model_fallback';
  const selectedLabel = example ? t('样例选中', 'Example selection') : t('本次选中', 'Selected');
  return <>
    <dl className="complexity-trial-summary">
      {tier && <div>
        <dt>{t('命中档位', 'Matched tier')}</dt>
        <dd>{t(...tierLabels[tier])}</dd>
      </div>}
      {(probabilities || result.score != null) && <div>
        <dt>{probabilities ? t('预测成功率', 'Predicted success') : t('复杂度评分', 'Complexity score')}</dt>
        <dd>{probabilities ? percent(probabilities[COMPLEXITY_TIERS.indexOf(tier)]) : Number(result.score.toFixed(6))}</dd>
      </div>}
      <div>
        <dt>{t('模拟选中服务', 'Simulated selection')}</dt>
        <dd>{selected ? <>{selected.name}<small>{selected.callId}</small></> : t(...reasons[reason])}</dd>
      </div>
    </dl>
    {fallback && <p>{t(...reasons[reason])}。{fallback.reason
      ? displayLabel(t('备用服务不可用', 'Fallback unavailable'), t(...reasons[fallback.reason]), t === channelEnglish)
      : t('已选用试算指定的备用服务。', 'Using the fallback specified for this preview.')}</p>}
    {result.failure && <p role="status">
      {result.failure === 'timeout' ? t('分类超时', 'Classification timed out') : t('分类结果无效', 'Invalid classifier response')}
      {t('，', ', ')}{direct ? t('跳过档位选择，使用默认模型', 'Skip tiers and use the default model')
        : t('已回退至启发式规则', 'Fell back to heuristic scoring')}
    </p>}
    {!direct && <ClassificationDetails result={result} classifier={classifier}/>}
    {!direct && !!rows.length && <details className="complexity-trial-candidates" open={example}>
      <summary>{t(`候选模型服务（${candidates.length} / ${rows.length}）`, `Candidate services (${candidates.length} / ${rows.length})`)}</summary>
      {!example && candidates.length > 1 && <p>{t('同档有多个符合条件的服务，本次等概率选取一个。', 'Each eligible service in this tier has an equal chance of selection.')}</p>}
      <ul>{rows.map(row => <li className="complexity-trial-row" key={row.id}>
        <span>{row.service?.name ?? t('关联已失效', 'Broken link')}<small>{row.service?.callId}</small></span>
        <span>{row.reason ? t(...reasons[row.reason]) : selected?.id === row.id ? selectedLabel : t('候选', 'Eligible')}</span>
      </li>)}</ul>
    </details>}
  </>;
}

function TrialExample({ type }) {
  const t = useChannelText();
  const example = useMemo(() => trialExample({ type }, t('示例服务', 'Example service')), [type, t]);
  return <>
    <div className="complexity-trial-example">
      <div className="complexity-trial-row">
        <h4>{t('结果样例', 'Example result')}</h4>
        <small>{type === 'llm' ? t('模拟分类（虚拟服务）', 'Simulated classification (fictional services)')
          : t('默认参数（虚拟服务）', 'Default parameters (fictional services)')}</small>
      </div>
      <p lang="zh-CN">{TRIAL_EXAMPLE_PROMPT}</p>
    </div>
    <TrialResult {...example} example/>
  </>;
}

const textEndpoints = MODEL_SERVICE_PROTOCOLS.filter(item => item.types.includes('text'));

function TrialConditions({ scope, update, workspace, services, llm }) {
  const t = useChannelText();
  const endpointOptions = textEndpoints.map(item => ({ value: item.id, label: serviceEndpointOption(item, t === channelEnglish) }));
  const { projectId, keyId, fallbackId, protocol } = scope;
  const keys = trialKeys(workspace, projectId);
  return <fieldset className="complexity-trial-conditions">
    <legend>{t('试算条件', 'Preview conditions')}</legend>
    <div className="complexity-trial-field">
      <span>{t('请求端点', 'Request endpoint')}</span>
      <Select aria-label={t('请求端点', 'Request endpoint')} value={protocol}
        optionList={[{ value: '', label: t('不限端点', 'Any endpoint') }, ...endpointOptions]}
        onChange={value => update({ ...scope, protocol: value })}/>
    </div>
    <div className="complexity-trial-field">
      <span>{t('项目', 'Project')}</span>
      <Select aria-label={t('项目', 'Project')} value={projectId} filter disabled={!workspace}
        optionList={[{ value: '', label: t('平台范围', 'Platform scope') }, ...trialProjects(workspace)]}
        onChange={value => update({ projectId: value, keyId: '', fallbackId: '', protocol })}/>
    </div>
    {projectId && <>
      <div className="complexity-trial-field">
        <span>{t('API 密钥范围', 'API key scope')}</span>
        <Select aria-label={t('API 密钥范围', 'API key scope')} value={keyId} filter
          optionList={[{ value: '', label: t('仅校验项目权限', 'Project permissions only') },
            ...keys.map(key => ({ value: key.id, label: key.name }))]}
          onChange={value => update({ ...scope, keyId: value })}/>
      </div>
      {!llm && <div className="complexity-trial-field">
        <span>{t('备用服务（仅本次试算）', 'Fallback for this preview')}</span>
        <Select aria-label={t('备用服务', 'Fallback')} value={fallbackId} filter
          optionList={[{ value: '', label: t('不使用备用服务', 'No fallback') },
            ...services.filter(item => item.active).map(item => ({ value: item.id, label: displayLabel(item.name, item.callId, t === channelEnglish) }))]}
          onChange={value => update({ ...scope, fallbackId: value })}/>
      </div>}
    </>}
  </fieldset>;
}

export const initialTrialInput = {
  prompt: '', reply: 'COMPLEX', scope: { projectId: '', keyId: '', protocol: '', fallbackId: '' },
};

export default function ComplexityTrial({ workspace, classifier, tiers, services, samples, input, setInput, draft, onBack }) {
  const t = useChannelText();
  const id = useId();
  const panel = useRef(null);
  const [result, setResult] = useState(null);
  const { prompt, scope, reply } = input;
  const llm = classifier.type === 'llm';
  const modified = Boolean(prompt || scope.projectId || scope.protocol || (llm && reply !== initialTrialInput.reply));

  function changeInput(patch) {
    setInput(current => ({ ...current, ...patch }));
    setResult(null);
  }

  useLayoutEffect(() => {
    if (result && panel.current.getBoundingClientRect().top > window.innerHeight / 2) {
      panel.current.scrollIntoView({ block: 'start' });
    }
  }, [result]);

  if (!['heuristic', 'heuristic_v2', 'llm'].includes(classifier.type)) {
    return <Empty description={t('当前分类方式暂不支持试算。', 'This classification method does not support previews.')}/>;
  }
  const catalogue = new Map(services.map(row => [row.id, row]));
  const serviceIssue = classifierServiceIssue(classifier, catalogue);
  const model = catalogue.get(classifier.modelServiceId);

  function runTrial() {
    const classification = previewClassification(prompt, classifier, reply);
    if (!classification) return;
    const access = projectTrialAccess(workspace, scope.projectId, scope.keyId);
    const options = { ...scope, access, fallbackId: llm ? '' : scope.fallbackId };
    // Mirror the visible directory examples only for unassigned tiers in a platform preview.
    // They never enter the saved mappings, project access check or fallback selection.
    if (classification.tier && !tiers[classification.tier].length && !access && !options.fallbackId) {
      const rows = samples[classification.tier];
      const selection = selectTrialService(rows.map(row => row.id), rows, options);
      setResult({ ...classification, ...selection });
    } else {
      setResult(previewSelection(classification, tiers, services, options));
    }
  }

  return <div className="complexity-trial">
    <section className="complexity-trial-form">
      <div className="complexity-trial-row">
        <h3>{t('试算配置', 'Preview settings')}
          <small>{draft ? t('本次草稿', 'Current draft') : t('当前生效配置', 'Active configuration')}</small>
        </h3>
        {onBack && <Button theme="borderless" onClick={onBack}>{t('返回高级参数', 'Back to settings')}</Button>}
      </div>
      <dl className="complexity-trial-settings">
        <div>
          <dt>{t('分类方式', 'Method')}</dt>
          <dd>{llm ? t('基于 LLM', 'LLM-based') : t('基于规则', 'Rule-based')}</dd>
        </div>
        <div>
          <dt>{llm ? t('分类模型', 'Classifier model') : t('分类算法', 'Algorithm')}</dt>
          <dd>{llm ? model?.name ?? '—' : classifier.type === 'heuristic' ? t('任务复杂度路由', 'Task Complexity Routing') : t('任务成功率路由', 'Task Success Routing')}</dd>
        </div>
        {llm && <>
          <div>
            <dt>{t('超时时间', 'Timeout')}</dt>
            <dd>{classifier.timeoutMs ?? CLASSIFIER_TIMEOUT_MS} {t('毫秒', 'ms')}</dd>
          </div>
          <div>
            <dt>{t('失败处理', 'On failure')}</dt>
            <dd>{classifier.fallback === 'default_model' ? displayLabel(t('默认模型', 'Default model'), catalogue.get(classifier.defaultServiceId)?.name ?? '—', t === channelEnglish)
              : t('回退至启发式规则', 'Use heuristic scoring')}</dd>
          </div>
        </>}
      </dl>
      <div className="complexity-trial-field">
        <label htmlFor={id}>{t('测试内容', 'Test prompt')}</label>
        <TextArea id={id} value={prompt} onChange={text => changeInput({ prompt: text })} rows={llm ? 3 : 4} resize="vertical"
          placeholder={t('请输入用户请求，或选择下方示例', 'Enter a request or choose an example below')}/>
        <div className="complexity-trial-examples">
          {examples.map(([cn, en, zhText, enText], index) => <Button key={cn} size="small"
            onClick={() => changeInput({ prompt: t(zhText, enText), reply: COMPLEXITY_TIERS[index] })}>{t(cn, en)}</Button>)}
        </div>
      </div>
      {llm && <div className="complexity-trial-field">
        <label htmlFor={id + '-reply'}>{t('模拟分类响应', 'Simulated classifier response')}</label>
        <Select id={id + '-reply'} aria-label={t('模拟分类响应', 'Simulated classifier response')} value={reply}
          onChange={next => changeInput({ reply: next })}
          optionList={[...COMPLEXITY_TIERS.map(value => ({ value, label: displayLabel(t(...tierLabels[value]), value, t === channelEnglish) })),
            { value: 'timeout', label: t('分类超时', 'Classification timeout') },
            { value: 'invalid_response', label: t('分类结果无效', 'Invalid classifier response') }]}/>
      </div>}
      <TrialConditions scope={scope} update={next => changeInput({ scope: next })} workspace={workspace} services={services} llm={llm}/>
      {serviceIssue && <p role="alert" className="complexity-parameters-error">{t(serviceIssue)}</p>}
      <p className="complexity-parameters-hint">{llm
        ? t('关键词优先于模拟响应。不调用模型，不扣费。', 'Keyword matches skip classification. Otherwise the simulated response is used. No calls or charges.')
        : t('离线试算，不调用模型，不扣费。', 'Offline preview. No model calls or charges.')}
        {scope.projectId ? t('仅检查当前授权和已用额度，实际调用时重新校验。', 'Permissions and usage are checked again at request time.')
          : t('平台范围不校验项目和密钥权限。', 'Platform scope skips project and key checks.')}</p>
      <div className="complexity-trial-actions">
        <Button disabled={!modified} onClick={() => changeInput(initialTrialInput)}>{t('重置', 'Reset')}</Button>
        <Button theme="solid" disabled={!prompt.trim() || Boolean(serviceIssue)} onClick={runTrial}>{t('开始试算', 'Run preview')}</Button>
      </div>
    </section>
    <section className="complexity-trial-result" aria-live="polite" ref={panel}>
      <div className="complexity-trial-row">
        <h3>{t('试算结果', 'Preview result')}</h3>
        <small>LiteLLM v1.113.4</small>
      </div>
      {result ? <TrialResult result={result} classifier={classifier}/> : modified
        ? <Empty description={prompt.trim() ? t('点击「开始试算」查看结果', 'Run the preview to see the result')
          : t('请输入测试内容或选择示例', 'Enter a prompt or choose an example')}/>
        : <TrialExample type={classifier.type}/>}
    </section>
  </div>;
}
