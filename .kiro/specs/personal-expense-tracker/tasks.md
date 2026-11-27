# Implementation Plan: Personal Expense Tracker

## Overview

Build a client-side Personal Expense Tracker as a single HTML page, one CSS file, and one JavaScript file, with no build step or backend. The JavaScript follows the three-layer architecture from the design document: pure Core functions (validation, aggregation, category logic, serialization), a thin storage adapter over Local Storage, and a UI layer that derives all rendering from state. Chart.js v4 is loaded from a CDN for the spending pie chart. Development-only property tests using fast-check validate the eight correctness properties. Each task builds on the previous one, ending with full wiring and initialization from persisted state.

## Tasks

- [x] 1. Scaffold project structure and static layout
  - Create `index.html` linking `css/style.css`, `js/app.js`, and the Chart.js v4 CDN script (with `onerror` fallback handling)
  - Build the static markup for all components: `#transaction-form` (item name, amount, category select, inline error slots), `<ul id="transaction-list">`, `#balance`, `<canvas id="spending-chart">` with empty-state placeholder, `#category-form`, `#limit-input`, fixed-position `#theme-toggle`, and a non-blocking warning banner container
  - Verify the page loads without console errors
  - _Requirements: 1.1, 1.2, 2.1, 2.2, 2.5, 3.1, 4.4, 6.1, 7.1, 8.1, 9.1, 9.2, 9.3_

- [x] 2. Implement Core layer: validation functions
  - [x] 2.1 Implement `validateTransaction`, `validateAmountInput`, `validateCategoryName`, and `validateLimit`
    - Write pure functions per the design signatures in `js/app.js`, returning result objects (never throwing)
    - Handle: empty/whitespace names, zero/negative/NaN/non-numeric amounts, non-existent categories, non-positive limits
    - _Requirements: 1.3, 1.4, 1.5, 6.3, 6.4, 7.5_

  - [ ]* 2.2 Write property test for valid transaction acceptance round trip
    - **Property 1: Valid transaction acceptance round trip**
    - **Validates: Requirements 1.3, 5.1, 5.3**

  - [ ]* 2.3 Write property test for invalid transaction rejection
    - **Property 2: Invalid transactions are rejected without state change**
    - **Validates: Requirements 1.4, 1.5**

- [x] 3. Implement Core layer: aggregation and category functions
  - [x] 3.1 Implement `totalBalance`, `categoryTotals`, `newestFirst`
    - Pure aggregation functions per the design
    - _Requirements: 2.3, 2.4, 3.1, 3.4, 4.1_

  - [x] 3.2 Implement `categoryList`, `isDuplicateCategory`, `normalizeCategoryName`
    - Default categories Food, Transport, Fun plus custom categories; case-insensitive duplicate detection
    - _Requirements: 1.2, 6.2, 6.4, 6.5_

  - [ ]* 3.3 Write property test for balance summing
    - **Property 3: Balance equals the sum of transaction amounts**
    - **Validates: Requirements 3.1, 3.2, 3.3, 3.4**

  - [ ]* 3.4 Write property test for category totals partitioning
    - **Property 4: Category totals partition total spending**
    - **Validates: Requirements 4.1, 4.2, 4.3**

  - [ ]* 3.5 Write property test for category deduplication
    - **Property 5: Category deduplication is case-insensitive**
    - **Validates: Requirements 6.2, 6.3, 6.4**

  - [ ]* 3.6 Write property test for newest-first ordering
    - **Property 8: Newest-first ordering is preserved**
    - **Validates: Requirements 2.3, 2.4**

- [x] 4. Implement Persistence layer: storage adapter and serialization
  - [x] 4.1 Implement `serializeState`, `deserializeState`, and the storage adapter
    - Keys: `pet.transactions`, `pet.categories`, `pet.limit`, `pet.theme`
    - try/catch guards for unavailable storage; malformed JSON returns safe defaults with ok:false
    - Fallback ID generator for missing `crypto.randomUUID`
    - _Requirements: 5.1, 5.2, 5.4, 6.2, 7.2, 8.3_

  - [ ]* 4.2 Write property test for storage round trip
    - **Property 6: Storage round trip preserves state**
    - **Validates: Requirements 5.1, 5.2, 5.3, 5.4**

  - [ ]* 4.3 Write unit tests for storage adapter edge cases
    - Unavailable-storage simulation (throwing localStorage mock), malformed JSON, missing keys
    - _Requirements: 5.4_

- [ ] 5. Implement UI layer: transaction input and list
  - [ ] 5.1 Wire the transaction form
    - On submit: validate via Core, add valid transaction to state, persist, render, reset form (Requirement 1.6); render inline errors on invalid input
    - _Requirements: 1.3, 1.4, 1.5, 1.6, 5.1_

  - [ ] 5.2 Implement the transaction list renderer and delete control
    - Render newest-first entries with name, amount, category badge, delete button; scrollable container via `max-height` + `overflow-y: auto`; immediate update without reload
    - Delete removes the transaction from state and storage
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 5.2_

  - [ ]* 5.3 Write integration tests for form submission and deletion
    - Form submit adds a visible entry and resets; delete removes entry and updates balance
    - _Requirements: 1.3, 1.6, 2.4, 2.6, 3.2, 3.3_

- [ ] 6. Implement UI layer: balance display and spending limit
  - [ ] 6.1 Implement the balance renderer and limit highlight
    - `#balance` shows currency-formatted total, updates without reload; `limit-exceeded` class toggled exactly when balance > limit and limit is set
    - Limit input validates (positive number) and persists on submit; inline error on invalid input
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 7.1, 7.2, 7.3, 7.4, 7.5, 7.6_

  - [ ]* 6.2 Write property test for limit highlighting
    - **Property 7: Limit highlighting follows the comparison exactly**
    - **Validates: Requirements 7.3, 7.4, 7.6**

  - [ ]* 6.3 Write integration tests for limit threshold toggling
    - Over/under threshold toggles the highlight class; unset limit never highlights
    - _Requirements: 7.3, 7.4, 7.6_

- [ ] 7. Implement UI layer: chart, categories, and theme
  - [ ] 7.1 Implement the Chart.js pie chart adapter
    - Create the chart on `#spending-chart`, update `chart.data` from `categoryTotals` followed by `chart.update()`; empty-state placeholder when no transactions
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5_

  - [ ] 7.2 Implement the category manager UI
    - `#category-form` adds non-duplicate custom categories, persists them, refreshes the dropdown; inline errors for empty and case-insensitive duplicate names
    - _Requirements: 1.2, 6.1, 6.2, 6.3, 6.4, 6.5_

  - [ ] 7.3 Implement the theme toggle
    - Fixed-position `#theme-toggle` switches `data-theme` on `<html>` between `light`/`dark`; CSS custom properties define both themes in `css/style.css`; preference persisted; defaults to light
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5_

  - [ ]* 7.4 Write integration tests for chart, categories, and theme
    - Empty-state placeholder renders; category add updates dropdown; theme toggle switches custom properties and persists
    - _Requirements: 4.4, 6.2, 8.2, 8.3_

- [ ] 8. Wire initialization and full integration
  - [ ] 8.1 Implement app initialization from persisted state
    - On load: restore transactions, custom categories, limit, and theme (applied before render); malformed data falls back to safe defaults with a non-blocking warning banner; render list, balance, chart, dropdown, and highlight in one code path shared with live updates
    - _Requirements: 5.3, 5.4, 6.5, 7.2, 8.4, 8.5, 9.4, 9.5_

  - [ ]* 8.2 Write integration tests for page reload restoration
    - Reload restores transactions, categories, limit, and theme from Local Storage
    - _Requirements: 5.3, 6.5, 7.2, 8.4_

- [ ] 9. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Property test tasks use fast-check with minimum 100 iterations, each tagged `// Feature: personal-expense-tracker, Property N: ...`; fast-check is a dev-only dependency and is never loaded by the shipped app
- The shipped app consists solely of `index.html`, `css/style.css`, and `js/app.js`; tests live under `test/` and are not shipped
- Checkpoints ensure incremental validation
- Requirement 9 (compatibility and performance) is satisfied structurally by the file layout and CDN usage; its performance criteria are validated by the integration tests and manual checks noted in the design's testing strategy

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2.1"] },
    { "id": 2, "tasks": ["2.2", "2.3"] },
    { "id": 3, "tasks": ["3.1", "3.2"] },
    { "id": 4, "tasks": ["3.3", "3.4", "3.5", "3.6"] },
    { "id": 5, "tasks": ["4.1"] },
    { "id": 6, "tasks": ["4.2", "4.3"] },
    { "id": 7, "tasks": ["5.1"] },
    { "id": 8, "tasks": ["5.2"] },
    { "id": 9, "tasks": ["5.3"] },
    { "id": 10, "tasks": ["6.1"] },
    { "id": 11, "tasks": ["6.2", "6.3"] },
    { "id": 12, "tasks": ["7.1", "7.2", "7.3"] },
    { "id": 13, "tasks": ["7.4"] },
    { "id": 14, "tasks": ["8.1"] },
    { "id": 15, "tasks": ["8.2"] },
    { "id": 16, "tasks": ["9"] }
  ]
}
```
