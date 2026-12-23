import assert from 'node:assert/strict';
import test from 'node:test';
import { replay } from '../public/replay.mjs';
import { requests } from '../public/requests.mjs';

// All prices and outcomes are simulated. Costs are in cents.
function request(id, litePass, proPass) {
  return {
    id,
    task: 'Extract a date',
    lite: { cost: 3, passOn: litePass },
    pro: { cost: 7, passOn: proPass },
  };
}

test('cost per pass includes every retry and the full cost of exhausted requests', () => {
  const result = replay([
    request('first', 1, 1),
    request('third', 3, 1),
    request('exhausted', null, 1),
  ], 'lite', 2);

  assert.deepEqual(result.traces.map(t => [t.id, t.cost, t.passed]), [
    ['first', 3, true],
    ['third', 9, true],
    ['exhausted', 9, false],
  ]);
  assert.equal(result.passes, 2);
  assert.equal(result.quality, 2 / 3);
  assert.equal(result.retries, 4);
  assert.equal(result.totalCost, 21);
  assert.equal(result.costPerPass, 10.5);
});

test('two-tier stops on a Lite pass and counts Pro attempts from one after fallback', () => {
  const result = replay([request('easy', 1, 1), request('hard', null, 2)], 'tiered', 2);
  assert.deepEqual(result.traces[0].attempts, [
    { model: 'lite', cost: 3, passed: true },
  ]);
  assert.deepEqual(result.traces[1].attempts, [
    { model: 'lite', cost: 3, passed: false },
    { model: 'pro', cost: 7, passed: false },
    { model: 'pro', cost: 7, passed: true },
  ]);
  assert.equal(result.retries, 2);
  assert.equal(result.totalCost, 20);
  assert.equal(result.passes, 2);
});

test('the demo trace starts cheaper on Lite but costs more per pass after retries', () => {
  const log = requests.filter(request => request.id === 'REQ-14');
  assert.equal(replay(log, 'lite', 0).totalCost, 3);
  assert.equal(replay(log, 'pro', 2).costPerPass, 7);
  assert.equal(replay(log, 'lite', 2).costPerPass, 9);
  assert.equal(replay(log, 'tiered', 2).costPerPass, 10);
});

test('all default policies replay the same log in order and match the simulated example', () => {
  const ids = requests.map(request => request.id);
  assert.equal(ids.length, 24);
  for (const [policy, passes, retries, cents] of [
    ['lite', 17, 22, 181],
    ['pro', 23, 5, 213],
    ['tiered', 23, 17, 227],
  ]) {
    const result = replay(requests, policy, 2);
    assert.deepEqual(result.traces.map(t => t.id), ids);
    assert.equal(result.passes, passes);
    assert.equal(result.retries, retries);
    assert.equal(result.totalCost, cents);
    assert.equal(result.costPerPass, cents / passes);
  }
});

test('zero retries allows only the initial attempt, even if fallback would pass', () => {
  const result = replay([request('blocked', 2, 1)], 'tiered', 0);
  assert.equal(result.retries, 0);
  assert.equal(result.totalCost, 3);
  assert.equal(result.passes, 0);
  assert.equal(result.quality, 0);
  assert.equal(result.costPerPass, null);
});

test('zero passes keeps the spend and retries, with no defined cost per pass', () => {
  const result = replay([request('miss', null, null)], 'pro', 1);
  assert.equal(result.totalCost, 14);
  assert.equal(result.retries, 1);
  assert.equal(result.passes, 0);
  assert.equal(result.costPerPass, null);
});

test('an empty log has neither a pass rate nor a cost per pass', () => {
  const result = replay([], 'tiered', 2);
  assert.equal(result.totalCost, 0);
  assert.equal(result.quality, null);
  assert.equal(result.costPerPass, null);
});
