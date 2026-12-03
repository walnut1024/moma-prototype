import { clientMix as clients, demoTenants, flash, glm, idb, liveCustomers, requestStates as states, usageRanks } from './customer-analysis-demo.js';

// Fixed, synthetic observations for tenant analysis. Nothing here is stored as an actual request.
export const customerDetailWindow = { start: '2026-11-13', end: '2026-11-19' };
const dates = Array.from({ length: 7 }, (_, index) => `2026-11-${index + 13}`);
const historicalTokens = new Map(usageRanks.map(([name, , volume]) => [name, Math.round(Number(volume) * 1e8)]));
const historicalCutoff = Math.min(...historicalTokens.values());
const liveCutoff = Math.min(...liveCustomers.map(([, , volume]) => Math.round(Number(volume) * 1e8)));
const sampleModels = [idb, flash, glm].map(callId => ({ callId }));
const modelShares = [.56, .29, .15];
const clientBands = [61, 83, 95, 99, 100];
const formatCount = new Intl.NumberFormat('zh-CN');
const percent = (value, total) => (value / total * 100).toFixed(2) + '%';
const sampleMinutes = tokens => Math.min(1440, Math.max(24, Math.ceil(tokens / 180_000_000)));

export function splitObservationVolume(total, weights) {
  const sum = weights.reduce((accumulator, weight) => accumulator + weight, 0);
  let cumulative = 0;
  let allocated = 0;
  return weights.map(weight => {
    cumulative += weight;
    const next = Math.round(total * cumulative / sum);
    const portion = next - allocated;
    allocated = next;
    return portion;
  });
}

function dailyVolume(tenant, index) {
  const live = tenant.liveTokens == null ? undefined : Math.round(Number(tenant.liveTokens) * 1e8);
  const historical = historicalTokens.get(tenant.name);
  const typical = live ?? historical ?? (35 + (index * 67 % 430) / 4) * 1e8;
  return dates.map((date, day) => {
    const dailyShape = [.72, .54, .82, 1.02, .93, 1.12, .98][day];
    const varied = Math.round(typical * (dailyShape + ((index * 5 + day * 7) % 17 - 8) / 100));
    const belowRanking = .85 + (index % 11) / 100;
    const tokens = day === 5 ? historical ?? Math.min(varied, Math.round(historicalCutoff * belowRanking))
      : day === 6 ? live ?? Math.min(varied, Math.round(liveCutoff * belowRanking)) : varied;
    return { date, tokens };
  });
}

function modelProfile(index, modelIndex, peakTokens) {
  const share = modelShares[(modelIndex + index) % modelShares.length];
  const inputPerCall = 23_000 + (index * 17_713 + modelIndex * 29_347) % 88_000;
  const outputRatio = .014 + ((index + modelIndex * 3) % 13) * .005;
  const p50 = [910, 1280, 1760][modelIndex % modelShares.length] + (index * 101 % 370);
  const p90 = Math.round(p50 * (2.2 + (index + modelIndex) % 5 * .18));
  const p99 = Math.round(p90 * (1.9 + modelIndex % modelShares.length * .33));
  const firstBand = 24 + (index + modelIndex * 5) % 13;
  const secondBand = 15 + (index * 3 + modelIndex) % 9;
  const thirdBand = 10 + (index + modelIndex * 3) % 8;
  const tpm = Math.ceil(peakTokens / sampleMinutes(peakTokens) * 1.85 / 1e6) * 1e6;
  const rpm = Math.ceil(tpm / inputPerCall / 100) * 100;
  return { share, inputPerCall, outputRatio, p50, p90, p99, tpm, rpm,
    distribution: [firstBand, secondBand, thirdBand, 100 - firstBand - secondBand - thirdBand] };
}

export function customerDetailSample(tenant, { start, end }, matchesModel = () => true, models = sampleModels) {
  const index = demoTenants.findIndex(item => item.id === tenant?.id);
  const volumes = index < 0 ? [] : dailyVolume(demoTenants[index], index);
  const peakTokens = Math.max(0, ...volumes.map(day => day.tokens));
  const profiles = index < 0 ? [] : models.map((_, modelIndex) => modelProfile(index, modelIndex, peakTokens));
  const totals = models.map(({ id, callId }) => ({ model: callId, ...(id && { serviceId: id }), requests: 0, success: 0, tokens: 0 }));
  const modelSelection = totals.map(({ model, serviceId }) => matchesModel(model, serviceId));
  const shares = profiles.map(profile => profile.share);
  const shareTotal = shares.reduce((sum, share) => sum + share, 0);
  const profilesByCallId = new Map(models.map(({ callId }, index) => [callId, profiles[index]]));
  const days = [];
  const calls = [];
  const statusCounts = states.map(() => 0);
  const clientCounts = clients.map(() => 0);
  let totalOutput = 0;

  volumes.forEach(({ date, tokens: dayTokens }, dayIndex) => {
    if (date < start || date > end) return;
    const day = { date, requests: 0, success: 0, tokens: 0 };
    const modelTokens = splitObservationVolume(dayTokens, shares);
    totals.forEach((total, modelIndex) => {
      if (!modelSelection[modelIndex]) return;
      const profile = profiles[modelIndex];
      const count = Math.max(6, Math.round(sampleMinutes(dayTokens) * profile.share / shareTotal));
      const offset = ((index + 1) * 23 + dayIndex * 37 + modelIndex * 79) % 1440;
      const minutes = Array.from({ length: count }, (_, position) => (Math.floor(position * 1440 / count) + offset) % 1440);
      const tokensByMinute = splitObservationVolume(modelTokens[modelIndex], minutes.map((minute, position) => {
        const daytime = 1 - Math.cos(minute / 1440 * 2 * Math.PI);
        return .55 + daytime * .38 + ((index * 11 + dayIndex * 5 + position * 19) % 23) / 50;
      }));
      minutes.forEach((minute, position) => {
        const tokens = tokensByMinute[position];
        if (!tokens) return;
        const hour = String(Math.floor(minute / 60)).padStart(2, '0');
        const minuteOfHour = String(minute % 60).padStart(2, '0');
        const output = Math.round(tokens * profile.outputRatio);
        const requests = Math.max(1, Math.round((tokens - output) / profile.inputPerCall));
        const failed = Math.round(requests * (.006 + ((index + minute + modelIndex) % 17) * .0012));
        const success = requests - failed;
        const errors = splitObservationVolume(failed, [18, 34, 19, 4, 16, 9]);
        const ttft = profile.p50 * (1.1 + (minute + dayIndex * 3) % 15 * .023);
        const tpot = 7 + (index + minute + modelIndex) % 16;
        const averageInput = (tokens - output) / requests, averageOutput = output / requests;
        const e2e = ttft + tpot * averageOutput;
        const cacheHitRate = 44 + (index * 7 + modelIndex * 13 + minute) % 49;

        calls.push([`${date} ${hour}:${minuteOfHour}:00`, total.model, requests, tokens, errors[0],
          percent(success, requests), averageInput, averageOutput, ttft, profile.p50,
          profile.p90, profile.p99, tpot, e2e, cacheHitRate]);
        day.requests += requests;
        day.success += success;
        day.tokens += tokens;
        total.requests += requests;
        total.success += success;
        total.tokens += tokens;
        statusCounts[0] += success;
        errors.forEach((value, status) => { statusCounts[status + 1] += value; });
        const clientBucket = (index * 13 + dayIndex * 17 + modelIndex * 23 + minute * 19) % 100;
        const clientOffset = clientBands.findIndex(band => clientBucket < band);
        clientCounts[(index + clientOffset) % clients.length] += requests;
        totalOutput += output;
      });
    });
    if (day.requests) days.push(day);
  });

  const modelTotals = totals.filter(total => total.requests > 0);
  const requests = days.reduce((sum, day) => sum + day.requests, 0);
  const success = statusCounts[0];
  const tokens = days.reduce((sum, day) => sum + day.tokens, 0);
  const modelRows = modelTotals.map(total => {
    const { p50, p90, p99, distribution } = profilesByCallId.get(total.model);
    return [total.model, formatCount.format(total.requests), percent(total.requests, requests),
      (total.tokens / 1e8).toFixed(2), percent(total.tokens, tokens), p50.toFixed(2), p90.toFixed(2), p99.toFixed(2), distribution];
  });
  const requestStates = states.flatMap(([name, , , , color], status) => {
    const amount = statusCounts[status];
    return amount > 0 ? [[name, amount, `${formatCount.format(amount)} 次`, percent(amount, requests), color]] : [];
  });
  const tokenParts = [
    ['输入', tokens - totalOutput, '#0874f8'], ['输出', totalOutput, '#ff9f20'],
  ].flatMap(([name, amount, color]) => amount > 0
    ? [[name, amount / 1e8, (amount / 1e8).toFixed(2), percent(amount, tokens), color]] : []);
  const clientMix = clients.flatMap(([name, , color], client) => clientCounts[client] > 0
    ? [[name, clientCounts[client] / requests * 100, color]] : []).sort((first, second) => second[1] - first[1]);
  const limits = modelTotals.map(({ model }) => {
    const { tpm, rpm } = profilesByCallId.get(model);
    return { model, user: `demo-user-${index + 1}`, tpm: formatCount.format(tpm), rpm: formatCount.format(rpm) };
  });
  calls.sort((first, second) => second[0].localeCompare(first[0]));
  return { days, modelTotals, models: modelRows, calls, requestStates, tokenParts, clientMix, limits, requests, success, tokens, activeDays: days.length };
}
