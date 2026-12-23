import { replay } from './replay.mjs';
import { requests } from './requests.mjs';

const policies = { lite: 'Fixed Lite', pro: 'Fixed Pro', tiered: 'Two-tier' };
const modelNames = { lite: 'Lite', pro: 'Pro' };
const $ = selector => document.querySelector(selector);
const icon = name => `<svg class="icon" aria-hidden="true"><use href="#${name}"/></svg>`;
const money = cents => '$' + (cents / 100).toFixed(2);
// Round in tenths of a cent before formatting dollar amounts at half steps.
const perPass = cents => cents === null ? '—' : '$' + (Math.round(cents * 10) / 1000).toFixed(3);
const picker = $('#request');
const cards = $('#policies');
const retryControl = $('#retries');
const run = $('#run');
let selected = requests.findIndex(request => request.id === 'REQ-14');

function compare(log) {
  const limit = Number($('input[name="limit"]:checked').value);
  return Object.keys(policies).map(policy => ({ policy, ...replay(log, policy, limit) }));
}

function bar(trace, index, ceiling, running) {
  const first = trace.attempts[0].cost;
  const label = `${trace.id} · ${money(trace.cost)} · ${trace.passed ? 'Passed' : 'Failed'}`;
  const selectedBar = selected === index;
  return `<button type="button" class="bar" data-index="${index}" aria-pressed="${selectedBar}"
      aria-label="${label}" tabindex="${selectedBar ? 0 : -1}" ${running ? 'disabled' : ''}>
    <span class="tooltip" aria-hidden="true">${label}</span>
    <span class="stack" style="height:${100 * trace.cost / ceiling}%">
      <span class="striped" style="flex:${trace.cost - first}"></span>
      <span style="flex:${first}"></span>
    </span>
  </button>`;
}

function drawCards(results, ceiling, running = false) {
  const best = Math.min(...results.map(result => result.costPerPass ?? Infinity));
  cards.innerHTML = results.map(result => {
    const { policy, passes, traces, quality, retries, totalCost, costPerPass } = result;
    return `<article class="panel policy ${policy}">
      <div class="policy-header">
        <span class="glyph">${icon(policy)}</span>
        <h2>${policies[policy]}</h2>
        ${costPerPass === best && !running ? `<span class="best">${icon('trophy')} Lowest per pass</span>` : ''}
      </div>
      <div class="unit-price"><strong>${perPass(costPerPass)}</strong> / verified pass</div>
      <div class="plot" role="group" aria-label="${policies[policy]} spending by request">
        <div class="scale" aria-hidden="true"><span>${ceiling}¢</span><span>0</span></div>
        <div class="bars" style="--count:${requests.length}">
          ${traces.map((trace, i) => bar(trace, i, ceiling, running)).join('')}
        </div>
      </div>
      <dl class="metrics">
        <div><dt>Quality</dt><dd>${(quality * 100).toFixed(1)}% <small>${passes}/${traces.length}</small></dd></div>
        <div><dt>Retries</dt><dd>${retries}</dd></div>
        <div><dt>Total cost</dt><dd>${money(totalCost)}</dd></div>
      </dl>
    </article>`;
  }).join('');
}

function call({ model, passed, cost }, index) {
  const label = index === 0 ? 'First call' : `Retry ${index}`;
  return `<div class="attempt ${passed ? 'pass' : 'fail'}">
    <span class="outcome">${icon(passed ? 'check' : 'x')}</span>
    <span class="sr-only">${label} ${passed ? 'passed' : 'failed'}</span>
    ${modelNames[model]} <span class="price">${money(cost)}</span>
  </div>`;
}

function explain([lite, pro, tiered]) {
  if (lite.passed && pro.passed && lite.cost > pro.cost) {
    return `Lite starts at ${money(lite.attempts[0].cost)}, but retries bring it to <b>${money(lite.cost)} per pass</b>. Pro passes${pro.attempts.length === 1 ? ' on the first call' : ''} for <b>${money(pro.cost)}</b>.`;
  }
  if (!lite.passed && !pro.passed && !tiered.passed) {
    return 'No policy passed this request. All calls still count toward total cost. Cost per pass is undefined here because there were no passes.';
  }
  if (!lite.passed) {
    return `Fixed Lite spent <b>${money(lite.cost)}</b> without passing. Fixed Pro verified this request for <b>${money(pro.cost)}</b>.`;
  }
  if (lite.attempts.length === 1) {
    return `Lite passed on the first call, so Two-tier also stopped at <b>${money(lite.cost)}</b>. Neither needed a retry.`;
  }
  return `Fixed Lite passed after ${lite.attempts.length} calls for <b>${money(lite.cost)}</b>. Switching to Pro cost Two-tier <b>${money(tiered.cost)}</b> in total.`;
}

function drawTrace(results) {
  picker.value = selected;
  $('#task').textContent = requests[selected].task;
  $('#request-id').textContent = requests[selected].id;
  const traces = results.map(result => result.traces[selected]);
  const rows = results.map(({ policy }, i) => {
    const trace = traces[i];
    return `<div class="lane ${policy}">
      <div class="name">${icon(policy)} ${policies[policy]}</div>
      <div class="steps">${trace.attempts.map(call).join('')}</div>
      <div class="spent" aria-label="Total cost ${money(trace.cost)}">${money(trace.cost)}</div>
      <div class="per-pass" aria-label="${trace.passed ? 'Cost per pass ' + money(trace.cost) : 'No verified pass'}">${trace.passed ? money(trace.cost) : '—'}</div>
    </div>`;
  });
  $('#paths').innerHTML = `<div class="lane labels" aria-hidden="true">
    <span>Policy</span><div class="steps"><span>First call</span><span>Retry 1</span><span>Retry 2</span></div>
    <span>Total cost</span><span>Cost / pass</span>
  </div>${rows.join('')}`;
  $('#insight').innerHTML = explain(traces);
}

function selectRequest(index) {
  selected = (index + requests.length) % requests.length;
  for (const button of cards.querySelectorAll('.bar')) {
    const active = Number(button.dataset.index) === selected;
    button.setAttribute('aria-pressed', active);
    button.tabIndex = active ? 0 : -1;
  }
  drawTrace(results);
}

function render() {
  results = compare(requests);
  const peak = Math.max(...results.flatMap(result => result.traces.map(trace => trace.cost)));
  const ceiling = Math.ceil(peak / 5) * 5;
  drawCards(results, ceiling);
  drawTrace(results);
  $('#status').textContent = `Each policy runs on the same ${requests.length} synthetic requests.`;
  return ceiling;
}

// Replay prefixes of the same log so the live totals include only completed requests.
async function runReplay() {
  run.disabled = true;
  retryControl.disabled = true;
  run.querySelector('span').textContent = 'Running…';
  const ceiling = render();
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    for (let count = 1; count < requests.length; count++) {
      drawCards(compare(requests.slice(0, count)), ceiling, true);
      $('#status').textContent = `Replaying request ${count} of ${requests.length} across all policies…`;
      await new Promise(resolve => setTimeout(resolve, 95));
    }
  }
  drawCards(results, ceiling);
  $('#status').textContent = `Replay complete. ${requests.length} synthetic requests per policy.`;
  run.querySelector('span').textContent = 'Run replay';
  retryControl.disabled = false;
  run.disabled = false;
}

requests.forEach(({ id, task }, index) => picker.add(new Option(`${id} · ${task}`, index)));
picker.addEventListener('change', () => selectRequest(picker.selectedIndex));
$('#prev').addEventListener('click', () => selectRequest(selected - 1));
$('#next').addEventListener('click', () => selectRequest(selected + 1));
cards.addEventListener('click', event => {
  const button = event.target.closest('.bar');
  if (button) selectRequest(Number(button.dataset.index));
});
cards.addEventListener('keydown', event => {
  if (!event.target.matches('.bar') || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  event.preventDefault();
  selectRequest(selected + (event.key === 'ArrowLeft' ? -1 : 1));
  event.target.closest('.bars').querySelector('[aria-pressed="true"]').focus();
});
retryControl.addEventListener('change', render);
run.addEventListener('click', runReplay);
$('#help').addEventListener('click', () => $('#method').showModal());

let results;
render();
