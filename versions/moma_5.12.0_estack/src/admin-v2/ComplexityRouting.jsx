import { useEffect, useMemo, useRef, useState } from 'react';
import AdminPageHeading from './AdminPageHeading';
import ComplexityRouteTiers from './ComplexityRouteTiers';
import ComplexityClassifier from './ComplexityClassifier';
import ComplexityTrial from './ComplexityTrial';
import { approvalSubmissionHandled, cloudAdminRequest } from './admin-client.mjs';
import { useChannelText } from './channel-language';
import { COMPLEXITY_TIERS, complexityRoutingIssue, defaultComplexityRouting, routingServiceEndpoints } from './complexity-routing-config.mjs';
import { IconHelpCircle } from './xa24/HaloIcons.jsx';
import { Banner, Button, Card, Tabs, Toast, Tooltip } from './xa24/HaloUI.jsx';
import routingArtwork from './xa27-artwork/xaGlobalRoute.png';
import './complexity-routing.css';

const initialConfig = defaultComplexityRouting();
const sameValue = (left, right) => JSON.stringify(left) === JSON.stringify(right);

function changeStatus(draft, savedValue) {
  const dirty = Boolean(draft) && !sameValue(draft.value, savedValue);
  return { dirty, stale: dirty && !sameValue(draft.baseline, savedValue) };
}

export default function ComplexityRouting({ workspace, saved = initialConfig, planningSettings, revision, transact, conflict, dirtyRef, readOnly }) {
  const t = useChannelText();
  const tabHelp = t(
    '根据用户请求的任务复杂程度，通过分类器自动识别任务所属的复杂度档位，并按照预设的档位与模型映射关系，将请求路由至相应的模型，在满足任务质量要求的同时，优化模型调用成本和响应效率。',
    'The classifier automatically identifies the complexity tier of each request and routes it to the mapped model. This helps meet the task’s quality requirements while optimizing model costs and response times.',
  );
  const [drafts, setDrafts] = useState({});
  const [parametersDirty, setParametersDirty] = useState(false);
  const [trial, setTrial] = useState(null);
  const [prompt, setPrompt] = useState('');
  const [saving, setSaving] = useState(null);
  const savePending = useRef(false);
  const [catalogue, setCatalogue] = useState(null);
  const services = useMemo(() => catalogue && routingServiceEndpoints(catalogue, workspace), [catalogue, workspace]);
  const [catalogueError, setCatalogueError] = useState('');
  const [catalogueAttempt, setCatalogueAttempt] = useState(0);
  const savedClassifier = {
    customTechnicalKeywords: [], keywordTierRules: [], ...saved.classifier, ...planningSettings,
  };
  const classifierChange = changeStatus(drafts.classifier, savedClassifier);
  const tiers = Object.fromEntries(COMPLEXITY_TIERS.map(tier => [tier, drafts[tier]?.value ?? saved.tiers[tier]]));
  const tierChanges = Object.fromEntries(COMPLEXITY_TIERS.map(tier => {
    const change = changeStatus(drafts[tier], saved.tiers[tier]);
    const clearsRuleTarget = change.dirty && tiers[tier].length === 0 &&
      savedClassifier.keywordTierRules?.some(rule => rule.tier === tier);
    const issue = clearsRuleTarget ? t(
      '此档位仍有已保存的关键词直达规则。请先修改并保存分类配置。',
      'A saved keyword rule targets this tier. Update and save the classification configuration first.',
    ) : '';
    return [tier, { ...change, issue }];
  }));
  const dirty = classifierChange.dirty || Object.values(tierChanges).some(change => change.dirty);
  const canEdit = !readOnly && !conflict && services !== null;
  const missingRuleTiers = COMPLEXITY_TIERS.filter(tier =>
    !saved.tiers[tier].length && savedClassifier.keywordTierRules?.some(rule => rule.tier === tier));

  useEffect(() => {
    const controller = new AbortController();
    cloudAdminRequest('/model-services-new', { signal: controller.signal }).then(({ rows }) => {
      if (!controller.signal.aborted) setCatalogue(rows.map(row => ({ ...row, active: row.listed === true })));
    }).catch(error => {
      if (!controller.signal.aborted) setCatalogueError(error.message);
    });
    return () => controller.abort();
  }, [catalogueAttempt]);

  useEffect(() => {
    dirtyRef.current = dirty || parametersDirty;
    return () => { dirtyRef.current = false; };
  }, [dirty, parametersDirty, dirtyRef]);

  function update(scope, value, savedValue) {
    setDrafts(current => {
      const next = { ...current };
      if (sameValue(value, savedValue)) {
        delete next[scope];
      } else {
        const previous = current[scope];
        const baseline = changeStatus(previous, savedValue).dirty ? previous.baseline : savedValue;
        next[scope] = { baseline, value };
      }
      return next;
    });
  }

  function discard(scope) {
    setDrafts(current => {
      const next = { ...current };
      delete next[scope];
      return next;
    });
  }

  async function saveConfiguration(scope, values) {
    const savesClassifier = scope === 'classifier';
    if (!canEdit || savePending.current) return false;
    const issue = complexityRoutingIssue(values);
    if (issue) {
      Toast.error(t(issue));
      return false;
    }
    savePending.current = true;
    setSaving(scope);
    try {
      await transact({ type: 'saveComplexityRouting', values }, revision);
      discard(scope);
      Toast.success(savesClassifier ? t('分类配置已保存', 'Classification configuration saved')
        : t('档位配置已保存', 'Tier configuration saved'));
      return true;
    } catch (error) {
      if (error.approval) discard(scope);
      else if (!approvalSubmissionHandled(error)) Toast.error(t(error.message));
      return false;
    } finally {
      savePending.current = false;
      setSaving(null);
    }
  }

  function saveTier(tier) {
    const change = tierChanges[tier];
    if (!change.dirty || change.stale || change.issue) return false;
    return saveConfiguration(tier, { ...saved, tiers: { ...saved.tiers, [tier]: tiers[tier] } });
  }

  const classifierFeedback = missingRuleTiers.length > 0 && <Banner type="warning" closeIcon={null} description={t(
    `请先为关键词直达规则的目标档位 ${missingRuleTiers.join('、')} 添加模型服务并保存该档位。`,
    `Add model services to the keyword routing target tiers ${missingRuleTiers.join(', ')} and save those tiers first.`,
  )}/>;

  const catalogueNotice = catalogueError ? <Banner type="danger" closeIcon={null} description={<>
    {catalogueError} <Button onClick={() => {
      setCatalogueError('');
      setCatalogueAttempt(attempt => attempt + 1);
    }}>{t('重新加载', 'Reload')}</Button>
  </>}/> : services === null ? <p role="status">{t('正在加载模型服务', 'Loading model services')}</p> : null;
  const trialStale = conflict || (trial?.classifier && trial.revision !== revision);

  return <div className="admin-page-stack complexity-routing">
    <AdminPageHeading className="xa24-entry-header" title={t('智能路由')} artwork={routingArtwork}
      description={t('为用户控制台的「智能路由」配置各任务复杂度档位的候选模型服务。',
        'Configure which model services Smart Routing in the user console can choose for each task complexity tier.')}/>
    <Card className="xa24-page-card complexity-routing-content" padding={20}>
      <Tabs keepDOM activeKey={trial ? 'trial' : 'complexity'} aria-label={t('智能路由')}
        onChange={key => setTrial(key === 'trial' ? {} : null)}>
        <Tabs.TabPane itemKey="complexity" tab={
          <Tooltip content={tabHelp} position="bottomLeft" transferClassName="xa24-table-tooltip complexity-routing-tooltip">
            <span className="complexity-routing-tab-label" tabIndex={0}>
              {t('任务复杂度路由')}<IconHelpCircle aria-hidden="true"/>
            </span>
          </Tooltip>
        }>
          <ComplexityClassifier value={savedClassifier} draft={drafts.classifier?.value ?? savedClassifier}
            change={classifierChange} onChange={next => update('classifier', next, savedClassifier)} onDiscard={() => discard('classifier')}
            services={services} tiers={saved.tiers} revision={revision} feedback={classifierFeedback}
            onTrial={readOnly ? undefined : setTrial} previewing={Boolean(trial?.classifier)}
            disabled={!canEdit || classifierChange.stale || Boolean(saving && saving !== 'classifier')} saving={saving === 'classifier'}
            onParametersDirtyChange={setParametersDirty}
            onSave={classifier => saveConfiguration('classifier', { ...saved, classifier })}/>
          {catalogueNotice ??
            <ComplexityRouteTiers tiers={tiers} services={services} canEdit={canEdit} readOnly={readOnly}
              tierChanges={tierChanges} saving={saving} onSave={saveTier} onDiscard={discard}
              onChange={(tier, ids) => update(tier, ids, saved.tiers[tier])}/>}
        </Tabs.TabPane>
        {!readOnly && <Tabs.TabPane itemKey="trial" tab={t('路由试算', 'Test routing')}>
          {trial && (catalogueNotice ?? (trialStale ? <Banner type="warning" closeIcon={null} description={<>
            {t('配置已更新，请重新加载后再试算。', 'Reload the updated configuration before running a preview.')}
            <Button onClick={() => setTrial(null)}>{t('返回配置', 'Back to configuration')}</Button>
          </>}/> : <ComplexityTrial workspace={workspace} key={revision} classifier={trial.classifier ?? savedClassifier} draft={trial.dirty}
            tiers={saved.tiers} services={services} prompt={prompt} setPrompt={setPrompt}
            onBack={trial.classifier ? () => setTrial(null) : undefined}/>))}
        </Tabs.TabPane>}
      </Tabs>
    </Card>
  </div>;
}
