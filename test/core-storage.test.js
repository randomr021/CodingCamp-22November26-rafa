// Dev-only unit tests for the Persistence layer (Task 4.1).
// Run with: node test/core-storage.test.js
// Not shipped with the app.

'use strict';

const fs   = require('fs');
const path = require('path');
const vm   = require('vm');

// ---------------------------------------------------------------------------
// VM sandbox – deliberately omits `localStorage` and `crypto` so the storage
// adapter's unavailability path is exercised, and so generateId falls back to
// the timestamp+random branch (no randomUUID in the sandbox).
// ---------------------------------------------------------------------------
const code    = fs.readFileSync(path.join(__dirname, '..', 'js', 'app.js'), 'utf8');
const sandbox = {
  console,
  isFinite,
  NaN,
  Number,
  Math,
  Array,
  Object,
  JSON,
  Date,
  Set,
};
vm.createContext(sandbox);
vm.runInContext(code, sandbox);

const {
  serializeState,
  deserializeState,
  defaultAppState,
  generateId,
  KEYS,
  storage,
} = sandbox;

let passed = 0;
let failed = 0;

function assert(cond, label) {
  if (cond) {
    passed++;
  } else {
    failed++;
    console.error('FAIL:', label);
  }
}

function deepEqual(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

// ---------------------------------------------------------------------------
// KEYS constant
// ---------------------------------------------------------------------------
assert(KEYS.transactions   === 'pet.transactions', 'KEYS.transactions');
assert(KEYS.customCategories === 'pet.categories', 'KEYS.customCategories');
assert(KEYS.spendingLimit  === 'pet.limit',        'KEYS.spendingLimit');
assert(KEYS.theme          === 'pet.theme',         'KEYS.theme');

// ---------------------------------------------------------------------------
// generateId — fallback branch (no crypto.randomUUID in sandbox)
// ---------------------------------------------------------------------------
const id1 = generateId();
const id2 = generateId();
assert(typeof id1 === 'string' && id1.length > 0, 'generateId: returns non-empty string');
assert(id1 !== id2, 'generateId: successive calls differ');

// ---------------------------------------------------------------------------
// serializeState — basic round-trip output is parseable JSON
// ---------------------------------------------------------------------------
const baseState = {
  transactions: [],
  customCategories: [],
  spendingLimit: null,
  theme: 'light',
};
const json = serializeState(baseState);
assert(typeof json === 'string', 'serializeState: returns string');
const parsed = JSON.parse(json);  // must not throw
assert(Array.isArray(parsed.transactions), 'serializeState: transactions array');
assert(Array.isArray(parsed.customCategories), 'serializeState: customCategories array');
assert(parsed.spendingLimit === null, 'serializeState: spendingLimit null');
assert(parsed.theme === 'light', 'serializeState: theme light');

// serializeState: dark theme preserved
const darkJson = serializeState({ ...baseState, theme: 'dark' });
assert(JSON.parse(darkJson).theme === 'dark', 'serializeState: dark theme preserved');

// serializeState: unknown theme coerced to light
const badThemeJson = serializeState({ ...baseState, theme: 'purple' });
assert(JSON.parse(badThemeJson).theme === 'light', 'serializeState: bad theme → light');

// serializeState: valid spendingLimit preserved
const limitJson = serializeState({ ...baseState, spendingLimit: 500.5 });
assert(JSON.parse(limitJson).spendingLimit === 500.5, 'serializeState: spendingLimit preserved');

// serializeState: zero/negative limit coerced to null
assert(JSON.parse(serializeState({ ...baseState, spendingLimit: 0 })).spendingLimit === null,
  'serializeState: spendingLimit 0 → null');
assert(JSON.parse(serializeState({ ...baseState, spendingLimit: -100 })).spendingLimit === null,
  'serializeState: spendingLimit negative → null');

// serializeState: non-string customCategories entries filtered
const mixedCats = serializeState({ ...baseState, customCategories: ['Travel', 42, null, 'Health'] });
const mixedParsed = JSON.parse(mixedCats).customCategories;
assert(deepEqual(mixedParsed, ['Travel', 'Health']), 'serializeState: non-string categories filtered');

// serializeState: null/undefined state → safe defaults
const nullJson = serializeState(null);
const nullParsed = JSON.parse(nullJson);
assert(Array.isArray(nullParsed.transactions) && nullParsed.transactions.length === 0,
  'serializeState: null input → empty transactions');

// ---------------------------------------------------------------------------
// deserializeState — round-trip fidelity (Property 6)
// ---------------------------------------------------------------------------
const fullState = {
  transactions: [
    { id: 'a1', name: 'Lunch', amount: 12.5, category: 'Food', createdAt: 1000 },
    { id: 'a2', name: 'Bus', amount: 2.0, category: 'Transport', createdAt: 2000 },
  ],
  customCategories: ['Travel', 'Health'],
  spendingLimit: 300,
  theme: 'dark',
};
const fullJson = serializeState(fullState);
const result = deserializeState(fullJson);
assert(result.ok === true, 'deserialize: ok true for valid JSON');
assert(deepEqual(result.state.transactions, fullState.transactions),
  'deserialize: transactions round-trip');
assert(deepEqual(result.state.customCategories, fullState.customCategories),
  'deserialize: customCategories round-trip');
assert(result.state.spendingLimit === 300, 'deserialize: spendingLimit round-trip');
assert(result.state.theme === 'dark', 'deserialize: theme round-trip');

// ---------------------------------------------------------------------------
// deserializeState — malformed / edge inputs return ok:false (Req 5.4)
// ---------------------------------------------------------------------------
function assertFail(input, label) {
  const r = deserializeState(input);
  assert(r.ok === false, label + ' → ok false');
  assert(Array.isArray(r.state.transactions) && r.state.transactions.length === 0,
    label + ' → transactions []');
  assert(r.state.theme === 'light', label + ' → theme light');
  assert(r.state.spendingLimit === null, label + ' → spendingLimit null');
}

assertFail('',               'empty string');
assertFail('   ',            'whitespace string');
assertFail(null,             'null input');
assertFail(undefined,        'undefined input');
assertFail('{bad json',      'malformed JSON');
assertFail('null',           'JSON null');
assertFail('42',             'JSON number');
assertFail('"hello"',        'JSON string primitive');
assertFail('[]',             'JSON array');

// ---------------------------------------------------------------------------
// deserializeState — partial/corrupt fields fall back gracefully
// ---------------------------------------------------------------------------

// missing transactions key → []
const noTxResult = deserializeState(JSON.stringify({ customCategories: [], theme: 'light' }));
assert(noTxResult.ok === true, 'deserialize: missing transactions key → ok true');
assert(deepEqual(noTxResult.state.transactions, []), 'deserialize: missing transactions → []');

// transactions contains a corrupt entry (missing name) — entry is dropped
const withBadTx = JSON.stringify({
  transactions: [
    { id: 'x', name: '', amount: 10, category: 'Food', createdAt: 1 },  // empty name
    { id: 'y', name: 'Valid', amount: 5, category: 'Fun', createdAt: 2 },
  ],
  customCategories: [],
  spendingLimit: null,
  theme: 'light',
});
const withBadTxResult = deserializeState(withBadTx);
assert(withBadTxResult.state.transactions.length === 1, 'deserialize: corrupt tx (empty name) dropped');
assert(withBadTxResult.state.transactions[0].id === 'y', 'deserialize: valid tx retained');

// transactions entry with zero amount — dropped
const withZeroAmount = JSON.stringify({
  transactions: [{ id: 'z', name: 'Item', amount: 0, category: 'Food', createdAt: 1 }],
  customCategories: [], spendingLimit: null, theme: 'light',
});
assert(deserializeState(withZeroAmount).state.transactions.length === 0,
  'deserialize: tx with zero amount dropped');

// transactions entry with negative amount — dropped
const withNegAmount = JSON.stringify({
  transactions: [{ id: 'z', name: 'Item', amount: -5, category: 'Food', createdAt: 1 }],
  customCategories: [], spendingLimit: null, theme: 'light',
});
assert(deserializeState(withNegAmount).state.transactions.length === 0,
  'deserialize: tx with negative amount dropped');

// custom category that is case-insensitive duplicate of a default is stripped (Req 6.2)
const duplicateDefault = JSON.stringify({
  transactions: [],
  customCategories: ['food', 'TRANSPORT', 'Travel'],
  spendingLimit: null,
  theme: 'light',
});
const dupResult = deserializeState(duplicateDefault);
assert(deepEqual(dupResult.state.customCategories, ['Travel']),
  'deserialize: custom cats that duplicate defaults are stripped (case-insensitive)');

// missing spendingLimit → null
const noLimit = JSON.stringify({ transactions: [], customCategories: [], theme: 'light' });
assert(deserializeState(noLimit).state.spendingLimit === null,
  'deserialize: missing spendingLimit → null');

// invalid theme → light
const badTheme = JSON.stringify({ transactions: [], customCategories: [], spendingLimit: null, theme: 'solarized' });
assert(deserializeState(badTheme).state.theme === 'light',
  'deserialize: unknown theme → light');

// ---------------------------------------------------------------------------
// storage adapter — unavailable storage falls back gracefully (Req 5.4)
// (localStorage is not in the sandbox, so save → false, load → fallback)
// ---------------------------------------------------------------------------
assert(storage.save(KEYS.transactions, []) === false,
  'storage.save: returns false when localStorage unavailable');
assert(deepEqual(storage.load(KEYS.transactions, []), []),
  'storage.load: returns fallback when localStorage unavailable');
assert(storage.load(KEYS.theme, 'light') === 'light',
  'storage.load: returns provided fallback string');
assert(storage.load(KEYS.spendingLimit, null) === null,
  'storage.load: returns null fallback');

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
