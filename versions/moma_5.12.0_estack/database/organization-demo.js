import { organizationDemoRecords, organizationDemoRoot } from './organization-demo-fixture.mjs';

function appendMissing(records, additions) {
  const ids = new Set(records.map(row=>row.id));
  const missing = additions.filter(row=>!ids.has(row.id));
  records.push(...missing);
  return missing.length;
}

// Invoked only by the loopback preview launcher, after it creates a fresh in-memory D1.
export async function initializeOrganizationDemo(db) {
  const row = await db.prepare(`SELECT reference_json,application_revision,
    (SELECT commit_seq FROM db_state WHERE id=1) AS commit_seq FROM model_workspace WHERE id=1`).first();
  const state = row?.application_revision ? JSON.parse(row.reference_json) : null;
  const tenant = state?.tenants.find(item => item.id === 'zqzh');
  const root = tenant && organizationDemoRoot(state, tenant);
  if (!root) throw Error('单位演示需要已初始化的本地预览工作区');

  const { organizations, users, memberships } = organizationDemoRecords(tenant, root);
  const added = appendMissing(state.organizations,organizations) + appendMissing(state.users,users)
    + appendMissing(state.memberships,memberships);
  if (!added) return;
  const [updated] = await db.batch([
    db.prepare(`UPDATE model_workspace SET reference_json=?,application_revision=application_revision+1
      WHERE id=1 AND application_revision=? AND (SELECT commit_seq FROM db_state WHERE id=1)=?`)
      .bind(JSON.stringify(state),row.application_revision,row.commit_seq),
    db.prepare('UPDATE db_state SET commit_seq=commit_seq+1 WHERE id=1 AND changes()=1'),
  ]);
  if (!updated.meta.changes) throw Error('本地预览工作区已变化，请重新启动');
}
