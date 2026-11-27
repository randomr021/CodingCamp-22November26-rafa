/* ============================================================
   Personal Expense Tracker — js/app.js
   Layer 1 (Core, pure): validation, aggregation, category logic,
     serialization.
   Layer 2 (Persistence): storage adapter over Local Storage.
   Layer 3 (UI): event handlers, renderers.
   ============================================================ */

'use strict';

/* ============================================================
   LAYER 1 — CORE (pure functions, no DOM/storage access)
   ============================================================ */

/* ------------------------------------------------------------
   Validation helpers (Task 2.1)
   Requirements: 1.3, 1.4, 1.5, 6.3, 6.4, 7.5
   ------------------------------------------------------------ */

/**
 * Validate a raw amount string or number.
 *
 * A valid amount is a finite, positive number (after coercion from string).
 * Returns { valid: true, value: <rounded number> } or { valid: false, value: NaN }.
 *
 * @param {*} rawAmount
 * @returns {{ valid: boolean, value: number }}
 */
function validateAmountInput(rawAmount) {
  // Coerce to number; handle empty string → NaN explicitly
  const coerced = typeof rawAmount === 'string' ? rawAmount.trim() : rawAmount;
  const value = Number(coerced);

  if (
    coerced === '' ||          // empty string
    !isFinite(value) ||        // NaN, Infinity, -Infinity
    value <= 0                 // zero or negative
  ) {
    return { valid: false, value: NaN };
  }

  // Round to 2 decimal places to avoid floating-point drift
  const rounded = Math.round(value * 100) / 100;
  return { valid: true, value: rounded };
}

/**
 * Validate a category name against an existing list of category names.
 *
 * Rules:
 *  - After trimming, the name must be non-empty.
 *  - The name must not duplicate any entry in existingCategories
 *    (case-insensitive comparison).
 *
 * @param {*} rawName
 * @param {string[]} existingCategories
 * @returns {{ valid: boolean, reason: 'empty' | 'duplicate' | null }}
 */
function validateCategoryName(rawName, existingCategories) {
  const trimmed = typeof rawName === 'string' ? rawName.trim() : '';

  if (trimmed === '') {
    return { valid: false, reason: 'empty' };
  }

  const lower = trimmed.toLowerCase();
  const isDuplicate = Array.isArray(existingCategories) &&
    existingCategories.some((c) => typeof c === 'string' && c.trim().toLowerCase() === lower);

  if (isDuplicate) {
    return { valid: false, reason: 'duplicate' };
  }

  return { valid: true, reason: null };
}

/**
 * Validate a raw spending limit value.
 *
 * A valid limit is a finite, positive number.
 * Returns { valid: true, value: <number> } or { valid: false, value: NaN }.
 *
 * @param {*} rawLimit
 * @returns {{ valid: boolean, value: number }}
 */
function validateLimit(rawLimit) {
  const coerced = typeof rawLimit === 'string' ? rawLimit.trim() : rawLimit;
  const value = Number(coerced);

  if (
    coerced === '' ||
    !isFinite(value) ||
    value <= 0
  ) {
    return { valid: false, value: NaN };
  }

  return { valid: true, value: value };
}

/**
 * Validate a full transaction candidate before it is added to state.
 *
 * Fields checked:
 *  - name: non-empty after trimming (Requirement 1.4)
 *  - amount: positive finite number (Requirement 1.5)
 *  - category: must exist in the provided category list (Requirement 1.3)
 *
 * On success returns { valid: true, transaction } where `transaction` is a
 * normalised object ready for use (name trimmed, amount rounded).
 * On failure returns { valid: false, field, message }.
 *
 * NOTE: `id` and `createdAt` are NOT generated here; they are the
 * responsibility of the caller (UI / storage layer) so that the Core
 * function stays pure and easily testable.
 *
 * @param {{ name: *, amount: *, category: * }} param0
 * @param {string[]} [validCategories]  full list of accepted category names
 * @returns {{ valid: true, transaction: { name: string, amount: number, category: string } }
 *          |{ valid: false, field: string, message: string }}
 */
function validateTransaction({ name, amount, category }, validCategories) {
  // --- name ---
  const trimmedName = typeof name === 'string' ? name.trim() : '';
  if (trimmedName === '') {
    return { valid: false, field: 'name', message: 'Item name is required.' };
  }

  // --- amount ---
  const amountResult = validateAmountInput(amount);
  if (!amountResult.valid) {
    return {
      valid: false,
      field: 'amount',
      message: 'Amount must be a positive number.',
    };
  }

  // --- category ---
  // If a validCategories list is supplied, the category must be one of them.
  // If no list is supplied (undefined / null), skip the existence check so the
  // function can be called without a category list in unit-test contexts.
  if (Array.isArray(validCategories) && validCategories.length > 0) {
    const categoryExists = validCategories.some(
      (c) => typeof c === 'string' && c === category
    );
    if (!categoryExists) {
      return {
        valid: false,
        field: 'category',
        message: 'Please select a valid category.',
      };
    }
  } else if (category === undefined || category === null || category === '') {
    return {
      valid: false,
      field: 'category',
      message: 'Please select a category.',
    };
  }

  return {
    valid: true,
    transaction: {
      name: trimmedName,
      amount: amountResult.value,
      category: category,
    },
  };
}

/* ------------------------------------------------------------
   Category helpers (Task 3.2)
   Requirements: 1.2, 6.2, 6.4, 6.5
   ------------------------------------------------------------ */

/** Default categories that are always present. */
const DEFAULT_CATEGORIES = ['Food', 'Transport', 'Fun'];

/**
 * Returns the full ordered list of category names.
 *
 * Always starts with the three default categories (Food, Transport, Fun),
 * followed by any user-defined custom categories in insertion order.
 *
 * @param {string[]} [customCategories]  user-added categories (may be empty or omitted)
 * @returns {string[]}
 */
function categoryList(customCategories) {
  const custom = Array.isArray(customCategories) ? customCategories : [];
  return [...DEFAULT_CATEGORIES, ...custom];
}

/**
 * Returns `true` when `name` (after trimming) matches any entry in `existing`
 * using a case-insensitive comparison.
 *
 * @param {string} name
 * @param {string[]} existing  full list to check against (defaults + custom)
 * @returns {boolean}
 */
function isDuplicateCategory(name, existing) {
  if (typeof name !== 'string') return false;
  const trimmed = name.trim().toLowerCase();
  if (trimmed === '') return false;
  return Array.isArray(existing) &&
    existing.some((c) => typeof c === 'string' && c.trim().toLowerCase() === trimmed);
}

/**
 * Normalizes a category name by trimming leading/trailing whitespace.
 *
 * This is the canonical transform applied before storing or comparing a
 * category name.  Internal whitespace is preserved intentionally.
 *
 * @param {string} name
 * @returns {string}
 */
function normalizeCategoryName(name) {
  return typeof name === 'string' ? name.trim() : '';
}

/* ------------------------------------------------------------
   Aggregation helpers (Task 3.1)
   Requirements: 2.3, 2.4, 3.1, 3.4, 4.1
   ------------------------------------------------------------ */

/**
 * Sum of all transaction amounts.
 *
 * Robust against null/undefined input and malformed entries:
 * non-numeric amounts are ignored (treated as 0).
 *
 * @param {Array<{ amount: number }>} transactions
 * @returns {number} total balance (0 for empty/absent input)
 */
function totalBalance(transactions) {
  if (!Array.isArray(transactions)) {
    return 0;
  }

  let sum = 0;
  for (const t of transactions) {
    if (t && typeof t.amount === 'number' && isFinite(t.amount)) {
      sum += t.amount;
    }
  }
  // Round to 2 decimals to avoid floating-point drift (e.g. 0.1 + 0.2)
  return Math.round(sum * 100) / 100;
}

/**
 * Total spending per category, including zero-sum categories.
 *
 * Every category in `categories` gets an entry (0 when nothing was
 * spent in it). Transactions whose category is not in the list are
 * still aggregated under their own name so totals never lose money.
 *
 * @param {Array<{ amount: number, category: string }>} transactions
 * @param {string[]} categories
 * @returns {Object} plain object mapping category name -> total (number, 2dp)
 */
function categoryTotals(transactions, categories) {
  const totals = {};

  // Seed all known categories at 0 (Requirement 4.1: includes zero-sum categories)
  if (Array.isArray(categories)) {
    for (const c of categories) {
      if (typeof c === 'string' && c !== '') {
        totals[c] = 0;
      }
    }
  }

  if (Array.isArray(transactions)) {
    for (const t of transactions) {
      if (
        !t ||
        typeof t.category !== 'string' ||
        t.category === '' ||
        typeof t.amount !== 'number' ||
        !isFinite(t.amount)
      ) {
        continue;
      }
      if (!(t.category in totals)) {
        totals[t.category] = 0;
      }
      totals[t.category] += t.amount;
    }
  }

  // Round each to 2 decimals
  for (const key of Object.keys(totals)) {
    totals[key] = Math.round(totals[key] * 100) / 100;
  }

  return totals;
}

/**
 * Return a NEW array ordered newest-first. Never mutates the input.
 *
 * Transactions are stored in insertion order (newest last). Sorting is
 * primarily by `createdAt` (epoch ms, descending); entries with equal
 * (or missing) createdAt keep insertion order among themselves, with
 * the later-inserted one first (stable, so reverse of insertion).
 *
 * @param {Array<{ createdAt?: number }>} transactions
 * @returns {Array} new array, input untouched
 */
function newestFirst(transactions) {
  if (!Array.isArray(transactions)) {
    return [];
  }

  // Annotate with original index for a stable order, then sort.
  // Copy (shallow) each entry so callers get the same object references
  // but the array itself is a fresh one.
  const indexed = transactions.map((t, i) => ({ t, i }));

  indexed.sort((a, b) => {
    const at = a.t && typeof a.t.createdAt === 'number' && isFinite(a.t.createdAt)
      ? a.t.createdAt
      : 0;
    const bt = b.t && typeof b.t.createdAt === 'number' && isFinite(b.t.createdAt)
      ? b.t.createdAt
      : 0;

    if (bt !== at) {
      return bt - at; // higher createdAt first
    }
    // Same/missing timestamp: later insertion wins (newest last → first)
    return b.i - a.i;
  });

  return indexed.map((entry) => entry.t);
}

/* ============================================================
   LAYER 2 — PERSISTENCE (Task 4.1)
   Requirements: 5.1, 5.2, 5.4, 6.2, 7.2, 8.3
   ------------------------------------------------------------
   - serializeState / deserializeState (pure serialization)
   - generateId (crypto.randomUUID with fallback)
   - storage adapter (Local Storage with try/catch guards)

   NOTE: `KEYS` and `storage` are declared with `var` (not const) so
   they attach to the global object and are reachable from the
   Node/VM test harness the same way the Core function
   declarations are.
   ============================================================ */

/**
 * Safe defaults for a fresh or unrecoverable AppState.
 *
 * @returns {{ transactions: Array, customCategories: string[], spendingLimit: number|null, theme: 'light' }}
 */
function defaultAppState() {
  return {
    transactions: [],
    customCategories: [],
    spendingLimit: null,
    theme: 'light',
  };
}

/**
 * Generate a unique transaction id.
 *
 * Uses crypto.randomUUID() when available (modern browsers, secure
 * contexts); otherwise falls back to timestamp + random, which is
 * unique enough for a client-side list (Requirement 8.3 fallback).
 *
 * @returns {string}
 */
function generateId() {
  try {
    if (typeof crypto !== 'undefined' &&
        typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch (e) {
    // some environments throw on crypto access (e.g. permission errors)
  }
  return 'tx-' + Date.now().toString(36) + '-' +
    Math.random().toString(36).slice(2, 10);
}

/**
 * Serialize a full AppState into a JSON string.
 *
 * Missing/invalid fields are replaced by their defaults before
 * serialization, so the output is always a well-formed state JSON.
 *
 * @param {AppState} [state]
 * @returns {string} JSON string
 */
function serializeState(state) {
  const s = (state && typeof state === 'object') ? state : {};
  const normalized = {
    transactions: Array.isArray(s.transactions) ? s.transactions : [],
    customCategories: Array.isArray(s.customCategories)
      ? s.customCategories.filter((c) => typeof c === 'string')
      : [],
    spendingLimit: (typeof s.spendingLimit === 'number' &&
                    isFinite(s.spendingLimit) && s.spendingLimit > 0)
      ? s.spendingLimit
      : null,
    theme: s.theme === 'dark' ? 'dark' : 'light',
  };
  return JSON.stringify(normalized);
}

/**
 * Sanitize a single persisted transaction entry.
 *
 * Returns a normalized Transaction object, or null when the entry is
 * too malformed to keep (bad name / amount / category).
 *
 * @param {*} t
 * @returns {Transaction|null}
 */
function sanitizeTransactionEntry(t) {
  if (!t || typeof t !== 'object') return null;

  const name = (typeof t.name === 'string') ? t.name.trim() : '';
  if (name === '') return null;

  const amount = (typeof t.amount === 'number' && isFinite(t.amount) && t.amount > 0)
    ? Math.round(t.amount * 100) / 100
    : NaN;
  if (isNaN(amount)) return null;

  const category = (typeof t.category === 'string') ? t.category.trim() : '';
  if (category === '') return null;

  const createdAt = (typeof t.createdAt === 'number' && isFinite(t.createdAt))
    ? t.createdAt
    : Date.now();

  const id = (typeof t.id === 'string' && t.id !== '') ? t.id : generateId();

  return { id, name, amount, category, createdAt };
}

/**
 * Deserialize a JSON string back into an AppState.
 *
 * Returns { ok: true, state } when the string parses to an object;
 * individual fields and transaction entries are sanitized, with
 * defaults substituted for anything invalid (Requirement 5.2).
 * Returns { ok: false, state: defaultAppState() } for malformed
 * JSON, non-object payloads, or a null/undefined input
 * (Requirement 5.4 — safe defaults, never a crash).
 *
 * @param {string} json
 * @returns {{ ok: boolean, state: AppState }}
 */
function deserializeState(json) {
  const fail = { ok: false, state: defaultAppState() };

  if (typeof json !== 'string' || json.trim() === '') {
    return fail;
  }

  let parsed;
  try {
    parsed = JSON.parse(json);
  } catch (e) {
    return fail;
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return fail;
  }

  // --- transactions ---
  let transactions = [];
  if (Array.isArray(parsed.transactions)) {
    for (const entry of parsed.transactions) {
      const clean = sanitizeTransactionEntry(entry);
      if (clean) transactions.push(clean);
    }
  }

  // --- customCategories ---
  // Keep non-empty trimmed strings; drop case-insensitive duplicates
  // of each other and of the always-present default categories
  // (Requirement 6.2: defaults are never re-added by user data).
  let customCategories = [];
  if (Array.isArray(parsed.customCategories)) {
    const seen = new Set();
    for (const c of DEFAULT_CATEGORIES) seen.add(c.trim().toLowerCase());
    for (const raw of parsed.customCategories) {
      if (typeof raw !== 'string') continue;
      const trimmed = raw.trim();
      if (trimmed === '') continue;
      const key = trimmed.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      customCategories.push(trimmed);
    }
  }

  // --- spendingLimit ---
  let spendingLimit = null;
  if (typeof parsed.spendingLimit === 'number' &&
      isFinite(parsed.spendingLimit) && parsed.spendingLimit > 0) {
    spendingLimit = parsed.spendingLimit;
  }

  // --- theme ---
  const theme = parsed.theme === 'dark' ? 'dark' : 'light';

  return {
    ok: true,
    state: { transactions, customCategories, spendingLimit, theme },
  };
}

/* ------------------------------------------------------------
   Storage adapter (Requirement 5.4: graceful degradation)
   ------------------------------------------------------------ */

var KEYS = {
  transactions: 'pet.transactions',
  customCategories: 'pet.categories',
  spendingLimit: 'pet.limit',
  theme: 'pet.theme',
};

/**
 * Thin try/catch wrapper around localStorage.
 *
 * - storage.save(key, value) → boolean (true when persisted)
 * - storage.load(key, fallback) → parsed value or fallback
 *
 * When localStorage is unavailable (privacy mode, quota exceeded,
 * or a DOM-free environment like the Node test harness) save
 * returns false and load returns the fallback; the app continues
 * in-memory without crashing.
 */
var storage = {
  /**
   * Persist a value (JSON-serialized) under `key`.
   * @param {string} key
   * @param {*} value
   * @returns {boolean}
   */
  save: function (key, value) {
    try {
      if (typeof localStorage === 'undefined' || localStorage === null) {
        return false;
      }
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      return false;
    }
  },

  /**
   * Load and parse the value under `key`.
   * @param {string} key
   * @param {*} fallback  returned when missing, malformed, or storage unavailable
   * @returns {*}
   */
  load: function (key, fallback) {
    try {
      if (typeof localStorage === 'undefined' || localStorage === null) {
        return fallback;
      }
      const raw = localStorage.getItem(key);
      if (raw === null || raw === undefined || raw === '') {
        return fallback;
      }
      return JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  },
};
