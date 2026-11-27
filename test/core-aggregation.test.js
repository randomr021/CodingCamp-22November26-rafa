// Dev-only unit sanity checks for Core aggregation functions (Task 3.1).
// Run with: node test/core-aggregation.test.js
// Not shipped with the app.

'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

// Load app.js in a sandbox without DOM/storage (same technique as core-validation.test.js)
const code = fs.readFileSync(path.join(__dirname, '..', 'js', 'app.js'), 'utf8');
const sandbox = { console, isFinite, NaN, Number, Math, Array, Object };
vm.createContext(sandbox);
vm.runInContext(code, sandbox);

const { totalBalance, categoryTotals, newestFirst } = sandbox;

let passed = 0;
let failed = 0;
function assert(cond, label) {
  if (cond) { passed++; } else { failed++; console.error('FAIL:', label); }
}

/* ---- totalBalance ---- */

assert(totalBalance([]) === 0, 'totalBalance: empty array → 0');
assert(totalBalance(null) === 0, 'totalBalance: null → 0');
assert(totalBalance(undefined) === 0, 'totalBalance: undefined → 0');

assert(
  totalBalance([{ amount: 10 }, { amount: 5.5 }]) === 15.5,
  'totalBalance: 10 + 5.5 = 15.5'
);

assert(
  totalBalance([{ amount: 0.1 }, { amount: 0.2 }]) === 0.3,
  'totalBalance: 0.1 + 0.2 rounded to 0.3 (no fp drift)'
);

assert(
  totalBalance([{ amount: 10.123 }, { amount: 5.678 }]) === 15.8,
  'totalBalance: sum rounded to 2dp'
);

// non-numeric amounts should be skipped (defensive)
assert(
  totalBalance([{ amount: 10 }, { amount: 'bad' }, { amount: 5 }]) === 15,
  'totalBalance: non-numeric amount entries skipped'
);

/* ---- categoryTotals ---- */

const cats = ['Food', 'Transport', 'Fun'];
const txs = [
  { amount: 10, category: 'Food' },
  { amount: 5,  category: 'Food' },
  { amount: 20, category: 'Transport' },
];

const totals = categoryTotals(txs, cats);
assert(totals['Food']      === 15, 'categoryTotals: Food = 15');
assert(totals['Transport'] === 20, 'categoryTotals: Transport = 20');
assert(totals['Fun']       === 0,  'categoryTotals: Fun = 0 (zero-sum seeded)');

// empty transactions still seeds all categories
const emptyTotals = categoryTotals([], cats);
assert(emptyTotals['Food']      === 0, 'categoryTotals: empty txs → Food 0');
assert(emptyTotals['Transport'] === 0, 'categoryTotals: empty txs → Transport 0');
assert(emptyTotals['Fun']       === 0, 'categoryTotals: empty txs → Fun 0');

// floating-point rounding
const fpTotals = categoryTotals(
  [{ amount: 0.1, category: 'Food' }, { amount: 0.2, category: 'Food' }],
  ['Food']
);
assert(fpTotals['Food'] === 0.3, 'categoryTotals: 0.1+0.2 rounded to 0.3');

// unknown category in txs still accounted for (not silently lost)
const unknownTotals = categoryTotals(
  [{ amount: 7, category: 'Mystery' }],
  ['Food']
);
assert(unknownTotals['Food']    === 0, 'categoryTotals: Food still 0 when unknown tx');
assert(unknownTotals['Mystery'] === 7, 'categoryTotals: unknown category still summed');

// null/undefined inputs don't throw
assert(typeof categoryTotals(null, cats) === 'object', 'categoryTotals: null txs → object');
assert(typeof categoryTotals(txs, null)  === 'object', 'categoryTotals: null cats → object');

/* ---- newestFirst ---- */

const t1 = { id: '1', name: 'A', amount: 1, category: 'Food', createdAt: 1000 };
const t2 = { id: '2', name: 'B', amount: 2, category: 'Food', createdAt: 2000 };
const t3 = { id: '3', name: 'C', amount: 3, category: 'Food', createdAt: 3000 };

// stored insertion-order (oldest first) → newest first after sort
const sorted = newestFirst([t1, t2, t3]);
assert(sorted[0] === t3, 'newestFirst: t3 (highest createdAt) is first');
assert(sorted[1] === t2, 'newestFirst: t2 is second');
assert(sorted[2] === t1, 'newestFirst: t1 (lowest createdAt) is last');

// does NOT mutate the original array
const original = [t1, t2, t3];
newestFirst(original);
assert(original[0] === t1, 'newestFirst: does not mutate original[0]');
assert(original[2] === t3, 'newestFirst: does not mutate original[2]');

// returns a new array
assert(newestFirst(original) !== original, 'newestFirst: returns a new array');

// empty / null inputs
assert(newestFirst([]).length === 0, 'newestFirst: empty array → []');
assert(newestFirst(null).length  === 0, 'newestFirst: null → []');

// single element
const single = newestFirst([t2]);
assert(single.length === 1 && single[0] === t2, 'newestFirst: single element unchanged');

// tie-breaking: later-inserted wins when createdAt is equal
const tA = { id: 'a', createdAt: 5000 };
const tB = { id: 'b', createdAt: 5000 };
const tiedSorted = newestFirst([tA, tB]); // tB was inserted last
assert(tiedSorted[0] === tB, 'newestFirst: later-inserted wins on equal createdAt');

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
