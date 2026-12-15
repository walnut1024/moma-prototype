import { currentWorkspace, isEnterprise } from '@workspace/workspaceNavigation'
import { tenantHref } from '@preview/live.js'

export const modelToOrder = (model, openMode = '_self') => {
  const id = model?.chaGroupId || model?.providers?.find(row => row.orderable)?.chaGroupId
  const query = new URLSearchParams(id ? { chaGroupId: id } : {})
  if (isEnterprise.value && currentWorkspace.value) query.set('workspaceId', currentWorkspace.value.id)
  const href = tenantHref('/order/serviceOrder' + (query.size ? '?' + query : ''))
  if (openMode === '_self') window.location.assign(href)
  else window.open(href, '_blank', 'noopener,noreferrer')
}
