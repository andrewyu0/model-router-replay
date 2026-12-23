// Costs stay in simulated integer cents until the final division.
function traceRequest(request, policy, maxRetries) {
  const attempts = [];
  const calls = { lite: 0, pro: 0 };
  let cost = 0;

  for (let index = 0; index <= maxRetries; index++) {
    const model = policy === 'tiered' ? (index === 0 ? 'lite' : 'pro') : policy;
    const offer = request[model];
    // The first Pro call has the same outcome even if Lite ran first.
    calls[model]++;
    const passed = calls[model] === offer.passOn;
    cost += offer.cost;
    attempts.push({ model, cost: offer.cost, passed });
    if (passed) break;
  }

  return { id: request.id, attempts, passed: attempts.at(-1).passed, cost };
}

export function replay(requests, policy, maxRetries) {
  if (!Number.isSafeInteger(maxRetries) || maxRetries < 0) {
    throw new RangeError('The retry limit must be a non-negative integer.');
  }
  const traces = requests.map(request => traceRequest(request, policy, maxRetries));
  let passes = 0;
  let retries = 0;
  let totalCost = 0;
  for (const trace of traces) {
    if (trace.passed) passes++;
    retries += trace.attempts.length - 1;
    totalCost += trace.cost;
  }

  return {
    traces, passes, retries, totalCost,
    quality: traces.length ? passes / traces.length : null,
    costPerPass: passes ? totalCost / passes : null,
  };
}
