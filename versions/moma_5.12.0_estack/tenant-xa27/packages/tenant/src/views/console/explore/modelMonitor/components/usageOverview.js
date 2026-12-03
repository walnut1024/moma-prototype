import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

export function useUsageOverview(metrics, summary) {
  const { t, locale } = useI18n()
  return computed(() => {
    const number = new Intl.NumberFormat(locale.value, { maximumFractionDigits: 1, style: 'percent' })
    const changePercent = new Intl.NumberFormat(locale.value, { maximumFractionDigits: 1, style: 'percent', signDisplay: 'exceptZero' })
    const changePoints = new Intl.NumberFormat(locale.value, { maximumFractionDigits: 1, signDisplay: 'exceptZero' })
    const currency = new Intl.NumberFormat(locale.value, {
      style: 'currency', currency: 'CNY', minimumFractionDigits: 2, maximumFractionDigits: 6
    })
    const current = summary.value
    const previous = current?.previous
    const added = [
      { key: 'cost', label: t('xaActivity.cost'), format: currency.format },
      { key: 'successRate', label: t('xaActivity.successRate'), format: number.format, rate: true },
      { key: 'cacheHitRate', label: t('xaActivity.cacheHitRate'), format: number.format, rate: true }
    ].map(({ key, label, format, rate }) => ({
      key, label, rate, value: Number.isFinite(current?.[key]) ? format(current[key]) : '—'
    }))

    return [...metrics.value, ...added].map(metric => {
      const value = current?.[metric.key]
      const baseline = previous?.[metric.key]
      let comparison = '—'
      if (Number.isFinite(value) && Number.isFinite(baseline)) {
        if (metric.rate) {
          comparison = t('xaActivity.points', { delta: changePoints.format((value - baseline) * 100) })
        } else if (baseline > 0) {
          comparison = changePercent.format((value - baseline) / baseline)
        }
      }
      return { ...metric, comparison }
    })
  })
}
