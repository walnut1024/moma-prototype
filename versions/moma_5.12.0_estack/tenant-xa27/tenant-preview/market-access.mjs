// A space owns subscriptions. A project grants access to individual services.
export function marketAccess(model, space, approvals) {
  if (model.sample) return {}
  if (model.preview) return { status: 'upcoming' }

  const services = model.providers || []
  const paused = services.length > 0 && services.every(row => row.paused)
  if (!space.identity) {
    return {
      status: paused ? 'paused' : null,
      login: !paused && services.some(row => row.publicSale && row.expSupported)
    }
  }

  const personal = space.identity.spaceId === 'personal'
  const manager = space.isTenantAdmin
  const granted = services.filter(row => space.internal ? row.authorized : row.isOrdered)
  const usable = granted.filter(row => row.apiEnable)
  const choices = services.filter(row => row.orderable && !row.isOrdered && !row.paused)
  const requestable = space.internal && manager && approvals?.canRequestModel &&
    approvals.requestableModels?.some(row => row.cardId === model.approvalCardId)

  if (!granted.length) {
    if (space.internal) return { status: 'unauthorized', request: requestable,
      notice: requestable ? null : manager ? 'contactPlatform' : 'contactAdmin' }
    if (paused) return { status: 'paused' }
    if (!choices.length) return { status: 'unavailable' }
    if (!personal && !manager) return { status: 'notOrdered', notice: 'contactAdmin' }
    return { status: 'notOrdered', order: choices.length === 1 ? choices[0] : null, select: choices.length > 1 }
  }

  const status = space.internal ? 'authorized' : granted.length === services.length ? 'ordered' : 'partial'
  if (usable.length) return { status, paused, api: true, experience: usable.some(row => row.expSupported) }
  const needsProject = granted.some(row => row.callable)
  if (!needsProject || personal) return { status, paused, notice: 'notReady' }
  const projects = space.projects.filter(row => row.status === '正常' && (manager || row.role === 'admin'))
  return { status, paused, projects, notice: projects.length ? null : manager ? 'noProject' : 'contactProject' }
}
