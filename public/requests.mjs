// Synthetic fixtures only. Each model has a per-call cost in cents and
// a one-based call number that passes verification (null means never).
const fixtures = [
  // Task                            Lite ¢, pass     Pro ¢, pass
  ['Classify support ticket',             2, 1,          5, 1],
  ['Extract shipping address',            3, 2,          7, 1],
  ['Summarize release notes',             4, 1,          9, 1],
  ['Reconcile ledger entries',            5, null,       9, 2],
  ['Detect message language',             2, 1,          4, 1],
  ['Check a refund policy',               4, null,       8, 1],
  ['Normalize product names',             3, 1,          6, 1],
  ['Match duplicate accounts',            5, 3,          9, 1],
  ['Extract meeting dates',               2, 1,          5, 1],
  ['Validate a nested schema',            5, null,      10, 2],
  ['Tag customer feedback',               2, 1,          4, 1],
  ['Parse a purchase order',              4, 2,          8, 1],
  ['Format a postal code',                2, 1,          5, 1],
  ['Verify invoice totals',               3, 3,          7, 1],
  ['Resolve conflicting dates',           5, null,       8, null],
  ['Translate a short review',            3, 1,          7, 1],
  ['Compare contract terms',              5, null,      10, 1],
  ['Extract order number',                2, 1,          4, 1],
  ['Identify a missing field',            3, 2,          6, 1],
  ['Group related reports',               5, null,       9, 2],
  ['Rewrite a subject line',              2, 1,          5, 1],
  ['Check units in a formula',            4, 2,          8, 1],
  ['Summarize a chat thread',             3, 1,          7, 1],
  ['Audit a tax breakdown',               5, null,       9, 1],
];

export const requests = fixtures.map(([task, liteCost, litePass, proCost, proPass], index) => ({
  id: `REQ-${String(index + 1).padStart(2, '0')}`,
  task,
  lite: { cost: liteCost, passOn: litePass },
  pro: { cost: proCost, passOn: proPass },
}));
