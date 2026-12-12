import { LICENSE_NAMES } from '../src/deployment-license.mjs';

const encoder = new TextEncoder();
const problem = (status, code, message) => Object.assign(Error(message), { status, code });
const dateTime = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
});
const showTime = value => value ? dateTime.format(new Date(value)) : '—';

async function verificationContext(env) {
  const { MOMA_LICENSE_DEPLOYMENT_ID: deploymentId, MOMA_LICENSE_PUBLIC_KEY: publicKey } = env;
  if (!deploymentId || !publicKey) {
    throw problem(503, 'LICENSE_INSTALL_UNAVAILABLE', '当前部署尚未配置 License 校验，请联系部署管理员。');
  }
  const hash = await crypto.subtle.digest('SHA-256', encoder.encode(JSON.stringify([deploymentId, publicKey])));
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
}

function licenseSnapshot(license, grant) {
  return {
    运营模式: LICENSE_NAMES[license.edition],
    授权对象: grant?.licensedTo ?? '—',
    授权编号: grant?.licenseId ?? '—',
    生效时间: showTime(grant?.startsAt),
    有效期至: showTime(license.expiresAt),
  };
}

export async function describeSoftwareLicenseApproval({ license, installedLicense, verified, expectedRevision, confirmReduction, env }) {
  const { edition, licenseId, licensedTo, startsAt, expiresAt } = verified;
  const verifiedGrant = { edition, licenseId, licensedTo, startsAt, expiresAt };
  return {
    ruleId: 'software-license',
    title: license.managed ? '替换软件授权' : '启用软件授权',
    target: '当前部署',
    before: licenseSnapshot(license, installedLicense),
    after: licenseSnapshot(verifiedGrant, verifiedGrant),
    payload: {
      expectedRevision, confirmReduction: Boolean(confirmReduction), verifiedGrant,
      verificationContext: await verificationContext(env),
    },
  };
}

export async function restoreApprovedSoftwareLicense(body, env, now = Date.now()) {
  // Only called by internal execution of a stored approval. The submitted token was already verified.
  const grant = body.verifiedGrant;
  const starts = Date.parse(grant?.startsAt);
  const expires = Date.parse(grant?.expiresAt);
  if (!grant || !Object.hasOwn(LICENSE_NAMES, grant.edition) || typeof grant.licenseId !== 'string' ||
      !/^[A-Za-z0-9._-]{1,128}$/.test(grant.licenseId) || typeof grant.licensedTo !== 'string' ||
      !grant.licensedTo.trim() || grant.licensedTo.length > 120 ||
      !Number.isFinite(starts) || !Number.isFinite(expires) || expires <= starts) {
    throw problem(400, 'INVALID_INPUT', '软件授权审批数据无效，请重新提交。');
  }
  if (body.verificationContext !== await verificationContext(env)) {
    throw problem(409, 'REVISION_CONFLICT', 'License 校验配置已变更，请重新提交。');
  }
  if (starts > now || expires <= now) {
    throw problem(422, 'LICENSE_OUTSIDE_VALIDITY', expires <= now ? '此 License 已到期。' : '此 License 尚未生效。');
  }
  const { edition, licenseId, licensedTo, startsAt, expiresAt } = grant;
  return { edition, licenseId, licensedTo, startsAt, expiresAt };
}
