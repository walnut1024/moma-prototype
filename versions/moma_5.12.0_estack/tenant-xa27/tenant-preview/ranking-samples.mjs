import { marketSamples } from './market-samples.mjs'

const models = marketSamples.filter(model => model.outputModalities.includes('文本'))
const hourlyVolume = [5, 4, 3, 3, 4, 5, 7, 12, 17, 18, 17, 16, 15, 17, 18, 20, 19, 17, 15, 16, 17, 15, 12, 8]
const dayMilliseconds = 24 * 60 * 60 * 1000

export function sampleRankingRows(dates, todayHours, hourly) {
  return dates.flatMap((day, dateIndex) => {
    const dayNumber = Date.parse(day + 'T00:00:00Z') / dayMilliseconds
    const hourCount = dateIndex === dates.length - 1 ? todayHours : hourlyVolume.length
    return models.flatMap((model, modelIndex) => {
      if (day < model.publishedAt) return []
      const base = { day, id: model.id, name: model.name, maker: model.provider, sampleLogo: model.logo }
      const hours = Array.from({ length: hourCount }, (_, hourIndex) => {
        const variation = (dayNumber * 19 + modelIndex * 31 + hourIndex * 7) % 17
        const calls = (180 + (modelIndex * 7 % 16) * 20 + variation * 16) * hourlyVolume[hourIndex]
        const successes = Math.floor(calls * (955 + (modelIndex * 11 + dayNumber * 7) % 42) / 1000)
        const tokens = successes * (560 + modelIndex * 89 + variation * 23)
        const duration = calls * (145 + modelIndex * 7 + variation * 4)
        return { ...base, hour: String(hourIndex).padStart(2, '0') + ':00', calls, successes, tokens, duration }
      })
      if (hourly) return hours
      const totals = hours.reduce((sum, row) => ({
        calls: sum.calls + row.calls, successes: sum.successes + row.successes,
        tokens: sum.tokens + row.tokens, duration: sum.duration + row.duration,
      }), { calls: 0, successes: 0, tokens: 0, duration: 0 })
      return [{ ...base, ...totals }]
    })
  })
}
