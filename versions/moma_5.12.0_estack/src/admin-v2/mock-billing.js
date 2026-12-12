export function billingPeriod(at=Date.now()) {
  return new Date(new Date(at).getTime()+8*3600000).toISOString().slice(0,7);
}
