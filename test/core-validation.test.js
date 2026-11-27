// Dev-only unit sanity checks for Core validation functions (Task 2.1).
// Run with: node test/core-validation.test.js
// Not shipped with the app.

'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

// Load app.js in a sandbox without DOM/storage
const code = fs.readFileSync(path.join(__dirname, '..', 'js', 'app.js'), 'utf8');
const sandbox = { console, isFinite, NaN, Number, Math, Array };
vm.createContext(sandbox);
vm.runInContext(code, sandbox);

const {
  validateTransaction,
  validateAmountInput,
  validateCategoryName,
  validateLimit,
} = sandbox;

let passed = 0;
let failed = 0;
function assert(cond, label) {
  if (cond) { passed++; } else { failed++; console.error('FAIL:', label); }
}

// --- validateAmountInput ---
assert(validateAmountInput('10.50').valid === true, 'amount 10.50 valid');
assert(validateAmountInput('10.50').value === 10.5, 'amount 10.50 value');
assert(validateAmountInput(25).valid === true, 'amount 25 valid');
assert(validateAmountInput('0').valid === false, 'amount 0 invalid');
assert(validateAmountInput('-5').valid === false, 'amount -5 invalid');
assert(validateAmountInput('abc').valid === false, 'amount abc invalid');
assert(validateAmountInput('').valid === false, 'amount empty invalid');
assert(validateAmountInput('Infinity').valid === false, 'amount Infinity invalid');
assert(validateAmountInput('NaN').valid === false, 'amount NaN invalid');
assert(validateAmountInput('10.999').value === 11, 'amount rounding 10.999 → 11');
assert(validateAmountInput('10.005').value === 10.01, 'amount rounding 10.005 → 10.01');

// --- validateCategoryName ---
const cats = ['Food', 'Transport', 'Fun'];
assert(validateCategoryName('Shopping', cats).valid === true, 'category Shopping valid');
assert(validateCategoryName('  Shopping  ', cats).valid === true, 'category trimmed valid');
assert(validateCategoryName('', cats).valid === false, 'category empty invalid');
assert(validateCategoryName('   ', cats).reason === 'empty', 'category whitespace reason empty');
assert(validateCategoryName('food', cats).reason === 'duplicate', 'category food duplicate (case-insensitive)');
assert(validateCategoryName('FOOD', cats).reason === 'duplicate', 'category FOOD duplicate');
assert(validateCategoryName('Food', cats).reason === 'duplicate', 'category exact duplicate');

// --- validateLimit ---
assert(validateLimit('100').valid === true, 'limit 100 valid');
assert(validateLimit('100').value === 100, 'limit 100 value');
assert(validateLimit(50.5).valid === true, 'limit 50.5 valid');
assert(validateLimit('0').valid === false, 'limit 0 invalid');
assert(validateLimit('-10').valid === false, 'limit -10 invalid');
assert(validateLimit('abc').valid === false, 'limit abc invalid');
assert(validateLimit('').valid === false, 'limit empty invalid');

// --- validateTransaction ---
const fullCats = ['Food', 'Transport', 'Fun'];
const ok = validateTransaction({ name: 'Lunch', amount: '12.5', category: 'Food' }, fullCats);
assert(ok.valid === true, 'tx Lunch valid');
assert(ok.transaction.name === 'Lunch', 'tx name trimmed');
assert(ok.transaction.amount === 12.5, 'tx amount 12.5');
assert(ok.transaction.category === 'Food', 'tx category Food');

assert(validateTransaction({ name: '   ', amount: '10', category: 'Food' }, fullCats).field === 'name', 'tx whitespace name rejected');
assert(validateTransaction({ name: 'Lunch', amount: '0', category: 'Food' }, fullCats).field === 'amount', 'tx zero amount rejected');
assert(validateTransaction({ name: 'Lunch', amount: '-3', category: 'Food' }, fullCats).field === 'amount', 'tx negative amount rejected');
assert(validateTransaction({ name: 'Lunch', amount: 'abc', category: 'Food' }, fullCats).field === 'amount', 'tx NaN amount rejected');
assert(validateTransaction({ name: 'Lunch', amount: '10', category: 'Bogus' }, fullCats).field === 'category', 'tx bogus category rejected');
assert(validateTransaction({ name: 'Lunch', amount: '10', category: '' }, fullCats).field === 'category', 'tx empty category rejected');
assert(validateTransaction({ name: '  Coffee  ', amount: '3.334', category: 'Food' }, fullCats).transaction.amount === 3.33, 'tx amount rounding 3.334 → 3.33');

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
