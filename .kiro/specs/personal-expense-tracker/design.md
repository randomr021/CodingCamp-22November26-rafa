# Design Document

## Overview

The Personal Expense Tracker is a single-page, client-side web application written in plain HTML, CSS, and Vanilla JavaScript. All logic runs in the browser; all data lives in Local Storage. The design separates the app into three layers:

1. **Core (pure logic)** — validation, aggregation, category management rules, serialization. Pure functions with no DOM or storage access. This is the layer targeted by property-based tests.
2. **Persistence (storage adapter)** — a thin wrapper around `localStorage` that serializes/deserializes state to JSON under fixed keys and degrades gracefully when storage is unavailable.
3. **UI (DOM layer)** — event handlers, rendering functions for the transaction list, balance display, chart, category dropdown, and theme toggle. This layer calls Core functions and mutates the DOM; it contains no business rules.

Chart.js (v4, CDN) renders the spending distribution pie chart. No build step, bundler, or package manager is needed at runtime.

## Research Findings

- **Chart.js v4** ([docs](https://www.chartjs.org/docs/latest/)) renders pie charts onto a `<canvas>` element; data updates are done via `chart.data` mutation followed by `chart.update()`. The library is available as a single UMD script from public CDNs (jsDelivr, unpkg), satisfying the "CDN only, no build" constraint.
- **Local Storage** is synchronous, string-valued, and scoped per origin. JSON serialization via `JSON.parse`/`JSON.stringify` is the standard persistence approach. `localStorage` access can throw in privacy modes; the storage adapter must guard with try/catch (Requirement 5.4).
- **Theme switching** is conventionally done by toggling a `data-theme` attribute on the root element and defining CSS custom properties per theme, which satisfies "apply theme across all UI components" without duplicating CSS.
- **Property-based testing in JS**: the `fast-check` library ([docs](https://fast-check.dev/)) provides `fc.assert` with configurable iterations. It is a **development-time only** dependency (run in Node for tests) and is never bundled into or loaded by the shipped app, so it does not violate the "no build/package manager at runtime" constraint.

## Architecture

```mermaid
flowchart TD
    subgraph UI [UI Layer - js/app.js]
        FE[Form Handlers]
        LE[List Renderer]
        BE[Balance Renderer]
        CE[Chart Adapter]
        TE[Theme Toggle]
    end
    subgraph Core [Core Layer - pure functions]
        V[Validator]
        AGG[Aggregator]
        CM[Category Manager Logic]
        SER[Serializer]
    end
    subgraph Pers [Persistence Layer]
        SA[Storage Adapter]
        LS[(Local Storage)]
    end
    FE --> V
    FE --> CM
    LE --> AGG
    BE --> AGG
    CE --> AGG
    UI --> SA
    SA --> LS
    SA --> SER
```

**Data flow (unidirectional):** every user action (add transaction, delete transaction, add category, set limit, toggle theme) follows the same cycle:

1. UI event handler collects raw input.
2. Core function validates/transforms it (pure).
3. If valid, state is updated and passed to the Storage Adapter for persistence.
4. UI re-renders the affected components (list, balance, chart, dropdown, highlight) from the new state.

Rendering is always derived from state, never accumulated imperatively, which makes reload-from-storage initialization and live updates use the same code path.

### File layout

```
index.html          # single page, links css/style.css and js/app.js
css/style.css       # single stylesheet (light + dark via CSS custom properties)
js/app.js           # single script: core functions, storage adapter, UI wiring
test/               # development-only: property tests (fast-check), not shipped
```

## Components and Interfaces

### Core functions (pure, in `js/app.js`)

```js
// Validation (Requirement 1)
validateTransaction({ name, amount, category })
// returns { valid: true, transaction } | { valid: false, field, message }

validateAmountInput(rawAmount)
// returns { valid: boolean, value: number }

validateCategoryName(rawName, existingCategories)
// returns { valid: boolean, reason: 'empty' | 'duplicate' | null }

validateLimit(rawLimit)
// returns { valid: boolean, value: number }

// Aggregation (Requirements 2, 3, 4)
totalBalance(transactions)            // sum of amounts
categoryTotals(transactions, categories) // Map: category -> sum, includes zero-sum categories
newestFirst(transactions)             // returns copy ordered newest-first

// Category logic (Requirement 6)
categoryList(customCategories)        // ['Food','Transport','Fun', ...custom]
isDuplicateCategory(name, existing)   // case-insensitive comparison
normalizeCategoryName(name)           // trim

// Serialization (Requirement 5)
serializeState(state)                 // state -> JSON string
deserializeState(json)                // JSON string -> { ok, state } (ok:false on malformed)
```

### Storage adapter

```js
const KEYS = {
  transactions: 'pet.transactions',
  customCategories: 'pet.categories',
  spendingLimit: 'pet.limit',
  theme: 'pet.theme'
};
storage.save(key, value)   // try/catch, returns boolean
storage.load(key, fallback) // try/catch, returns value | fallback
```

### UI components

- **Input_Form**: `#transaction-form` with `#item-name`, `#amount`, `#category` (select), and inline error slots per field. On submit: validate → add transaction → reset form (Requirement 1.6).
- **Transaction_List**: `<ul id="transaction-list">` with `max-height` + `overflow-y: auto` for scroll containment (Requirement 2.2). Each `<li>` renders name, amount, category badge, and a delete button carrying the transaction `id` (Requirement 2.5).
- **Balance_Display**: `#balance` showing formatted currency; class `limit-exceeded` toggles warning styles (Requirement 7.3/7.4).
- **Chart**: `<canvas id="spending-chart">` managed by a Chart.js instance; a hidden-state placeholder div shows when transactions are empty (Requirement 4.4).
- **Category_Manager**: `#category-form` with input + add button; errors rendered inline.
- **Spending_Limit input**: `#limit-input` with save on change/submit; inline error on invalid input.
- **Theme_Toggle**: fixed-position button `#theme-toggle`; toggles `data-theme` on `<html>` between `light`/`dark`.

### Event flow example (add transaction)

```
form submit
  -> validateTransaction()
  -> if invalid: render inline error, stop
  -> state.transactions.unshift(tx)
  -> storage.save(KEYS.transactions, state.transactions)
  -> renderAll(): renderList(), renderBalance(), renderChart(), updateLimitHighlight()
  -> form.reset()
```

## Data Models

```ts
Transaction {
  id: string          // crypto.randomUUID() fallback to timestamp+random
  name: string        // trimmed, non-empty
  amount: number      // positive, finite, 2-decimal rounded
  category: string    // one of categoryList()
  createdAt: number   // epoch ms, for stable newest-first ordering
}

AppState {
  transactions: Transaction[]   // insertion order, newest last internally
  customCategories: string[]
  spendingLimit: number | null  // positive number or unset
  theme: 'light' | 'dark'
}
```

Local Storage keys (each holds JSON):

- `pet.transactions` → `Transaction[]`
- `pet.categories` → `string[]` (custom categories only; defaults are never persisted)
- `pet.limit` → `number | null`
- `pet.theme` → `"light" | "dark"`

Malformed or missing values on load are replaced by safe defaults (empty list, no custom categories, `null` limit, `light` theme), with a non-blocking warning banner shown (Requirement 5.4).

**Rationale:** storing limits and theme as separate keys keeps each concern independently persistent and avoids rewriting the whole state object on every theme toggle.

---

*Design sections above cover Overview, Architecture, Components and Interfaces, and Data Models. Correctness Properties, Error Handling, and Testing Strategy follow the prework analysis below.*

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Valid transaction acceptance round trip

For any valid transaction (non-empty trimmed name, positive finite amount, existing category), `validateTransaction` accepts it, and adding it to the transaction list then serializing and deserializing the full list returns an equal transaction list.

**Validates: Requirements 1.3, 5.1, 5.3**

### Property 2: Invalid transactions are rejected without state change

For any transaction candidate where the name is empty/whitespace-only, the amount is zero, negative, NaN, or non-numeric, or the category does not exist, `validateTransaction` rejects it, and the transaction list, persisted storage, and balance are unchanged.

**Validates: Requirements 1.4, 1.5**

### Property 3: Balance equals the sum of transaction amounts

For any list of transactions, the Balance_Display value equals the sum of all amounts; after adding any transaction the balance increases by that amount, and after deleting any transaction the balance decreases by that amount. For an empty list the balance is zero.

**Validates: Requirements 3.1, 3.2, 3.3, 3.4**

### Property 4: Category totals partition total spending

For any transaction list, the sum of `categoryTotals` across all categories equals the total balance, every transaction's category appears in the totals, and no category's total is negative.

**Validates: Requirements 4.1, 4.2, 4.3**

### Property 5: Category deduplication is case-insensitive

For any proposed category name and existing category list, the name is accepted only if, after trimming, it is non-empty and no case-insensitive match exists in the list; accepted categories appear in the resulting category list exactly once.

**Validates: Requirements 6.2, 6.3, 6.4**

### Property 6: Storage round trip preserves state

For any valid AppState, `serializeState` then `deserializeState` returns an equal state (transactions, custom categories, spending limit, theme); for any malformed JSON string, `deserializeState` returns ok:false with empty/default state.

**Validates: Requirements 5.1, 5.2, 5.3, 5.4**

### Property 7: Limit highlighting follows the comparison exactly

For any total balance and any valid spending limit, the limit-exceeded highlight is active if and only if the balance is strictly greater than the limit; when the limit is unset the highlight is never active.

**Validates: Requirements 7.3, 7.4, 7.6**

### Property 8: Newest-first ordering is preserved

For any transaction list, `newestFirst` returns the transactions such that the most recently added entry appears first, and the multiset of entries is unchanged by the ordering operation.

**Validates: Requirements 2.3, 2.4**

## Error Handling

| Error | Source | Handling |
|---|---|---|
| Empty/invalid form fields | User input | Inline error under the offending field; no transaction created (Req 1.4/1.5) |
| Non-numeric or non-positive amount | User input | Inline error; input rejected (Req 1.5) |
| Duplicate/empty category name | User input | Inline error in Category_Manager; no category added (Req 6.3/6.4) |
| Invalid spending limit | User input | Inline error; stored limit unchanged (Req 7.5) |
| Local Storage unavailable (privacy mode, quota) | Environment | `try/catch` in storage adapter; app continues in-memory; non-blocking warning banner (Req 5.4) |
| Malformed persisted JSON | Environment | `deserializeState` returns safe defaults; warning banner (Req 5.4) |
| Chart.js CDN unreachable | Network | App still functions (list, balance, categories); chart area shows a placeholder message; `onerror` on the script tag detects failure |
| Missing `crypto.randomUUID` | Older browsers | Fallback ID generator (timestamp + random) |

All errors are handled without page crashes; the app must remain usable with storage and network failures.

## Testing Strategy

**Dual approach: property tests for the pure Core layer, example/integration tests for the UI layer.**

### Property-based tests (fast-check, dev-only)

- Library: `fast-check` (Node, development only — not loaded by the shipped app).
- Minimum **100 iterations** per property (`fc.assert(fc.property(...), { numRuns: 100 })`).
- Each test tagged with a comment in the form:
  `// Feature: personal-expense-tracker, Property 3: Balance equals the sum of transaction amounts`
- One property-based test per Correctness Property (1–8 above), using generators for transactions, category lists, amounts, and arbitrary JSON strings.

### Example-based unit tests

- Specific input examples: empty name, whitespace-only name, amount `0`, `-5`, `"abc"`, `Infinity`; duplicate category differing only by case; limit `0`, negative, non-numeric.
- Storage adapter: unavailable-storage simulation (mock throwing localStorage), malformed JSON, empty keys.

### Integration / DOM tests (browser or jsdom)

- Form submission adds a visible list entry and resets the form.
- Delete control removes the entry and updates balance and chart.
- Page reload restores transactions, categories, limit, and theme from Local Storage.
- Theme toggle switches CSS custom properties and persists.
- Empty-state chart placeholder renders.
- Spending limit over/under threshold toggles the highlight class.

### Manual / performance checks

- Initial render with persisted data completes within 3 seconds (Req 9.4).
- UI updates within 100 ms on interaction (Req 9.5).
- Verified manually in Chrome, Firefox, Edge, Safari (Req 9.1).

### Not covered by PBT

Visual aesthetics, scroll behavior, CDN availability, and cross-browser rendering are validated by integration/manual checks, not properties.
