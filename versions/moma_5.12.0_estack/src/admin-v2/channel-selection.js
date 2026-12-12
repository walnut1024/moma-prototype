import { channelCheckCurrent, channelFingerprint, channelInterfaceIssue } from './provider-channels.js';
import { connectionCredentialsReady, connectionRecoveryRequired, connectionTestCurrent, connectionTestPassed } from './connection-state.js';

export function channelSelectionSnapshot(row) {
  if (!row.association?.endpointId) return null;
  return {
    providerId: row.provider.id, endpointId: row.association.endpointId, associationId: row.association.id,
    modelId: row.modelId, expectedFingerprint: channelFingerprint(row.association),
  };
}

export function channelStatus(provider, association) {
  if (!association) return '未配置连接';
  if (provider.status !== '已启用') return '服务商已停用';
  if (association.endpoint?.frozen) return '已冻结';
  if (association.unlinked) return '未关联模型';
  if (!connectionCredentialsReady(association.endpoint, provider)) return '上游 API 密钥待配置';
  if (channelInterfaceIssue(provider, association)) return '接口不匹配';
  if (connectionTestCurrent(association.endpoint) && association.endpoint.connectionTest.result !== '通过') return '测试失败';
  if (association.managed && channelCheckCurrent(association) && association.health?.result !== '通过') return '测试失败';
  if (!channelCheckCurrent(association) || association.endpoint.supplierChannel && !connectionTestPassed(association.endpoint)) return association.health || association.endpoint.connectionTest ? '待复测' : '未测试';
  if (connectionRecoveryRequired(association.endpoint)) return '待复测';
  if (!association.enabled || !['运行中', '需关注'].includes(association.endpoint.status)) return '未启用';
  return '可用';
}

export function redactDiagnostic(value) {
  const seen = new WeakSet();
  const redact = input => {
    if (typeof input === 'string') return input
      .replace(/\bBearer\s+[^\s"',;]+/gi, 'Bearer [已隐藏]')
      .replace(/\bsk-[a-z0-9_-]{6,}/gi, '[已隐藏]')
      .replace(/https?:\/\/[^\s"'<>]+/gi, text => {
        try {
          const url = new URL(text);
          url.username = ''; url.password = '';
          for (const key of url.searchParams.keys()) url.searchParams.set(key, '[已隐藏]');
          if (url.hash) url.hash = '[已隐藏]';
          return url.toString();
        } catch { return '[链接已隐藏]'; }
      });
    if (!input || typeof input !== 'object') return input;
    if (seen.has(input)) return '[循环引用]';
    seen.add(input);
    if (Array.isArray(input)) return input.map(redact);
    return Object.fromEntries(Object.entries(input).map(([key, item]) => [key, /^(?:api[_-]?key|key|authorization|password|secret|token|access[_-]?token|refresh[_-]?token|credentialValue|requestBody|responseBody)$/i.test(key) ? '[已隐藏]' : redact(item)]));
  };
  return redact(value);
}
