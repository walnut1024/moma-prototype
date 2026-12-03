import { tenantBase } from '@preview/live.js'

export const modelToOrder = (model, openMode = '_self') => {
  const id = model?.chaGroupId || model?.providers?.find(row => row.orderable)?.chaGroupId
  const query = new URLSearchParams(id ? { chaGroupId: id } : {})
  const href = tenantBase + '#/order/serviceOrder' + (query.size ? '?' + query : '')
  if (openMode === '_self') window.location.assign(href)
  else window.open(href, '_blank', 'noopener,noreferrer')
}
