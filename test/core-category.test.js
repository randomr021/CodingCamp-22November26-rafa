// Dev-only unit tests for Core category functions (Task 3.2).
// Run with: node test/core-category.test.js
// Not shipped with the app.

'use strict';

const fs   = require('fs');
const path = require('path');
const vm   = require('vm');

// Load app.js in a DOM-free sandbox
const code    = fs.readFileSync(path.join(__dirname, '..', 'js', 'app.js'), 'utf8');
const sandbox = { console, isFinite, NaN, Number, Math, Array };
vm.createContext(sandbox);
vm.runInContext(code, sandbox);

const { categoryList, isDuplicateCategory, normalizeCategoryName } = sandbox;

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

/* ---- categoryList ---- */

const defaults = ['Food', 'Transport', 'Fun'];

// No custom → only defaults
const noCustom = categoryList();
assert(noCustom.length === 3,          'categoryList() length 3');
assert(noCustom[0] === 'Food',         'categoryList() first = Food');
assert(noCustom[1] === 'Transport',    'categoryList() second = Transport');
assert(noCustom[2] === 'Fun',          'categoryList() third = Fun');

// Empty array → still only defaults
const emptyCats = categoryList([]);
assert(emptyCats.length === 3,         'categoryList([]) length 3');

// Custom appended in order
const withCustom = categoryList(['Travel', 'Health']);
assert(withCustom.length === 5,        'categoryList with 2 custom → length 5');
assert(withCustom[3] === 'Travel',     'custom Travel at index 3');
assert(withCustom[4] === 'Health',     'custom Health at index 4');

// Defaults always come first
assert(withCustom[0] === 'Food',       'defaults first even with custom');

// Returned array is a new copy (mutation of result does not affect internals)
const listA = categoryList(['X']);
listA.push('Y');
const listB = categoryList(['X']);
assert(listB.length === 4,             'categoryList result is a fresh copy');

/* ---- isDuplicateCategory ---- */

const allCats = categoryList(['Shopping']);

// Exact match
assert(isDuplicateCategory('Food', allCats) === true,         'isDuplicate: Food exact');
assert(isDuplicateCategory('Shopping', allCats) === true,     'isDuplicate: custom Shopping exact');

// Case-insensitive
assert(isDuplicateCategory('food', allCats) === true,         'isDuplicate: food lowercase');
assert(isDuplicateCategory('FOOD', allCats) === true,         'isDuplicate: FOOD uppercase');
assert(isDuplicateCategory('tRaNsPoRt', allCats) === true,    'isDuplicate: mixed case Transport');
assert(isDuplicateCategory('  Fun  ', allCats) === true,      'isDuplicate: Fun with spaces');

// Non-duplicate
assert(isDuplicateCategory('Health', allCats) === false,      'isDuplicate: Health not in list');
assert(isDuplicateCategory('Restaurants', allCats) === false, 'isDuplicate: Restaurants not in list');

// Edge cases
assert(isDuplicateCategory('', allCats) === false,            'isDuplicate: empty string false');
assert(isDuplicateCategory('   ', allCats) === false,         'isDuplicate: whitespace-only false');
assert(isDuplicateCategory(null, allCats) === false,          'isDuplicate: null false');
assert(isDuplicateCategory(undefined, allCats) === false,     'isDuplicate: undefined false');
assert(isDuplicateCategory('Food', []) === false,             'isDuplicate: empty list false');
assert(isDuplicateCategory('Food', null) === false,           'isDuplicate: null list false');

/* ---- normalizeCategoryName ---- */

assert(normalizeCategoryName('  Food  ') === 'Food',          'normalize: trims spaces');
assert(normalizeCategoryName('Food') === 'Food',              'normalize: no-op when clean');
assert(normalizeCategoryName('  ') === '',                    'normalize: whitespace → empty');
assert(normalizeCategoryName('') === '',                      'normalize: empty stays empty');
assert(normalizeCategoryName(null) === '',                    'normalize: null → empty');
assert(normalizeCategoryName(undefined) === '',               'normalize: undefined → empty');
// Internal whitespace preserved
assert(normalizeCategoryName('  Eating Out  ') === 'Eating Out', 'normalize: internal space preserved');
// Case is preserved (not lowercased)
assert(normalizeCategoryName('  FOOD  ') === 'FOOD',          'normalize: case preserved');

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
