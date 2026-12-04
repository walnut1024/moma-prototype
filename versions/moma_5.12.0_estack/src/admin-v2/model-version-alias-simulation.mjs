const families = [
  {
    familyKey: 'glm-5', familyName: 'GLM-5', type: 'text', updatedAt: '2026-12-03T08:40:00.000Z',
    versions: [['glm-5.3', 'GLM-5.3'], ['glm-5.2', 'GLM-5.2']],
  },
  {
    familyKey: 'qwen-plus', familyName: '千问 Plus', type: 'text', updatedAt: '2026-12-02T03:20:00.000Z',
    versions: [['qwen-plus-2025-12-01', 'Qwen Plus 2025-12-01'], ['qwen-plus-2025-07-28', 'Qwen Plus 2025-07-28']],
  },
  {
    familyKey: 'deepseek-v4-flash', familyName: 'DeepSeek V4 Flash', type: 'multimodal', updatedAt: '2026-12-01T07:15:00.000Z',
    versions: [['deepseek-v4.1-flash', 'DeepSeek V4.1 Flash', false], ['deepseek-v4.1-flash-1017', 'DeepSeek V4.1 Flash 1017']],
  },
];

export function simulatedVersionAliasRow({ id, alias, target, revision, updatedAt, targetAvailable = true }) {
  const { id: targetServiceId, name: targetServiceName, callId: targetCallId, type, familyKey, familyName } = target;
  return { id, alias, revision, updatedAt, targetServiceId, targetServiceName, targetCallId,
    targetAvailable, type, familyKey, familyName };
}

export function createVersionAliasSimulation() {
  const rows = [];
  const targets = [];
  for (const { familyKey, familyName, type, updatedAt, versions } of families) {
    const choices = versions.map(([slug, name, available = true]) => ({ available,
      target: { id: 'simulation-service:' + slug, name, callId: 'moma/' + slug, type, familyKey, familyName } }));
    const [current] = choices;
    rows.push(simulatedVersionAliasRow({ id: 'simulation-alias:' + familyKey, alias: 'moma/' + familyKey + '-latest',
      target: current.target, targetAvailable: current.available, revision: 1, updatedAt }));
    targets.push(...choices.filter(choice => choice.available).map(choice => choice.target));
  }
  return { rows, targets, loading: false, error: '' };
}
