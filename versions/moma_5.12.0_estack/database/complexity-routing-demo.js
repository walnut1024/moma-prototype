import models from './complexity-routing-demo-models.json' with { type: 'json' };
import { COMPLEXITY_TIERS, complexityRoutingIssue } from '../src/admin-v2/complexity-routing-config.mjs';
import { resourceId } from '../src/resource-id.mjs';

// Model names and IDs come from the local reference catalogs and https://openrouter.ai/api/v1/models.
export async function initializeComplexityRoutingDemo(db, now = Date.now()) {
  const workspace = await db.prepare(`SELECT application_revision,
    json_type(reference_json,'$.complexityRouting') AS saved FROM model_workspace WHERE id=1`).first();
  if (!workspace?.application_revision || workspace.saved) throw Error('复杂度路由示例需要未配置的本地预览工作区');

  const services = [];
  const tiers = Object.fromEntries(COMPLEXITY_TIERS.map(tier => [tier, []]));
  for (const [group, entries] of Object.entries(models)) {
    for (const [callId, name, type] of entries) {
      const id = resourceId('model-service');
      services.push({ id, callId, name, type, listed: true, channels: [], routingCustom: false, failoverCustom: false,
        ...(['text', 'multimodal'].includes(type) && { protocols: ['openai'] }),
        note: '复杂度路由测试服务', createdBy: '系统预置', createdAt: new Date(now - services.length).toISOString() });
      tiers[group]?.push(id);
    }
  }
  const configuration = { tiers, classifier: { type: 'heuristic_v2', successThreshold: 0.75 } };
  const issue = complexityRoutingIssue(configuration);
  if (issue) throw Error(issue);

  // Simulation fixtures only provide service status for the configuration UI.
  await db.batch([
    db.prepare(`INSERT INTO new_model_services(id,call_id,revision,record_json,created_at,imported)
      SELECT json_extract(value,'$.id'),json_extract(value,'$.callId'),1,value,?-CAST(key AS INTEGER),0 FROM json_each(?)`)
      .bind(now, JSON.stringify(services)),
    db.prepare(`UPDATE model_workspace SET reference_json=json_set(reference_json,'$.complexityRouting',json(?)),
      application_revision=application_revision+1 WHERE id=1`).bind(JSON.stringify(configuration)),
    db.prepare('UPDATE db_state SET commit_seq=commit_seq+1 WHERE id=1'),
  ]);
}
