# Requirements Document

## Introduction

The Personal Expense Tracker is a client-side web application built with HTML, CSS, and Vanilla JavaScript. It allows users to record personal financial transactions, categorize spending, monitor a running balance, and visualize spending distribution via a pie chart. All data is persisted in the browser's Local Storage — no backend server is required. The app supports three default spending categories (Food, Transport, Fun) plus user-defined custom categories, an optional spending limit alert, and a dark/light mode toggle.

## Glossary

- **App**: The Personal Expense Tracker web application.
- **Transaction**: A single expense entry composed of an item name, a numeric amount, and a category.
- **Transaction_List**: The scrollable UI component that displays all recorded transactions.
- **Input_Form**: The HTML form used to create a new transaction.
- **Balance_Display**: The UI element at the top of the page that shows the current total balance (sum of all transaction amounts, treated as expenses).
- **Category**: A label grouping transactions. Default categories are Food, Transport, and Fun. Users may add custom categories.
- **Category_Manager**: The UI component and associated logic for adding and persisting custom categories.
- **Chart**: The pie chart visualizing spending distribution by category, powered by Chart.js.
- **Storage**: The browser's Local Storage API used for client-side data persistence.
- **Spending_Limit**: An optional numeric threshold set by the user; transactions that cause cumulative spending to exceed this value trigger a visual highlight.
- **Theme_Toggle**: The UI control that switches the App between dark mode and light mode.
- **Validator**: The client-side validation logic that checks Input_Form fields before submission.
- **Modern_Browser**: Chrome, Firefox, Edge, or Safari at their current stable release.

## Requirements

### Requirement 1: Transaction Input

**User Story:** As a user, I want to fill in an expense form and submit it, so that I can record a new transaction quickly.

#### Acceptance Criteria

1. THE Input_Form SHALL contain a text field for Item Name, a numeric field for Amount, and a dropdown selector for Category.
2. THE Input_Form SHALL populate the Category dropdown with all default categories (Food, Transport, Fun) and any user-defined custom categories.
3. WHEN the user submits the Input_Form with all fields filled and a valid positive Amount, THE App SHALL add the transaction to the Transaction_List and persist it in Storage.
4. WHEN the user submits the Input_Form with any field empty, THE Validator SHALL display an inline error message identifying the missing field and SHALL NOT create a transaction.
5. WHEN the user submits the Input_Form with an Amount that is not a positive number, THE Validator SHALL display an inline error message and SHALL NOT create a transaction.
6. WHEN a transaction is successfully added, THE Input_Form SHALL reset all fields to their default empty/unselected state.

---

### Requirement 2: Transaction List

**User Story:** As a user, I want to see all my recorded expenses in a scrollable list, so that I can review my spending history.

#### Acceptance Criteria

1. THE Transaction_List SHALL display each transaction's Item Name, Amount, and Category.
2. WHILE the number of transactions exceeds the visible area, THE Transaction_List SHALL be scrollable without affecting the rest of the page layout.
3. THE Transaction_List SHALL render transactions in the order they were added, with the most recent entry at the top.
4. WHEN a new transaction is added, THE Transaction_List SHALL update immediately to show the new entry without requiring a page reload.
5. THE Transaction_List SHALL provide a delete control for each transaction entry.
6. WHEN the user activates the delete control for a transaction, THE App SHALL remove that transaction from the Transaction_List and from Storage.

---

### Requirement 3: Total Balance Display

**User Story:** As a user, I want to see my total spending balance at the top of the page, so that I always know how much I have spent in total.

#### Acceptance Criteria

1. THE Balance_Display SHALL show the sum of all transaction amounts expressed as a currency value.
2. WHEN a transaction is added, THE Balance_Display SHALL update to reflect the new total without requiring a page reload.
3. WHEN a transaction is deleted, THE Balance_Display SHALL update to reflect the new total without requiring a page reload.
4. WHEN no transactions exist, THE Balance_Display SHALL show a value of zero.

---

### Requirement 4: Spending Distribution Chart

**User Story:** As a user, I want to see a pie chart of my spending by category, so that I can understand where my money is going.

#### Acceptance Criteria

1. THE Chart SHALL render as a pie chart displaying each category's share of total spending.
2. WHEN a transaction is added, THE Chart SHALL update automatically to reflect the new spending distribution.
3. WHEN a transaction is deleted, THE Chart SHALL update automatically to reflect the revised spending distribution.
4. WHEN no transactions exist, THE Chart SHALL display a placeholder or empty state rather than an error.
5. THE Chart SHALL use Chart.js loaded via a CDN and SHALL require no build step or server.

---

### Requirement 5: Data Persistence

**User Story:** As a user, I want my transactions to be saved between browser sessions, so that I do not lose my data when I close and reopen the browser tab.

#### Acceptance Criteria

1. WHEN a transaction is created, THE App SHALL serialize the updated transaction list to Storage under a consistent key.
2. WHEN a transaction is deleted, THE App SHALL serialize the updated transaction list to Storage under the same consistent key.
3. WHEN the App initializes, THE App SHALL read the transaction list from Storage and restore all previously saved transactions into the Transaction_List, Balance_Display, and Chart.
4. IF Storage is unavailable or returns malformed data, THEN THE App SHALL initialize with an empty transaction list and display a non-blocking warning message to the user.

---

### Requirement 6: Custom Categories

**User Story:** As a user, I want to create my own expense categories, so that I can track spending types that are not covered by the defaults.

#### Acceptance Criteria

1. THE Category_Manager SHALL provide an input field and an add control that allows the user to enter a custom category name.
2. WHEN the user submits a non-empty custom category name that does not duplicate an existing category, THE Category_Manager SHALL add it to the Category dropdown and persist it in Storage.
3. WHEN the user submits an empty custom category name, THE Category_Manager SHALL display an inline error and SHALL NOT add the category.
4. WHEN the user submits a custom category name that duplicates an existing category (case-insensitive), THE Category_Manager SHALL display an inline error and SHALL NOT add a duplicate.
5. WHEN the App initializes, THE App SHALL restore all previously saved custom categories from Storage and include them in the Category dropdown.

---

### Requirement 7: Spending Limit Highlight

**User Story:** As a user, I want to set a spending limit and be visually alerted when I exceed it, so that I can stay within my budget.

#### Acceptance Criteria

1. THE App SHALL provide an input field that allows the user to set a numeric Spending_Limit.
2. WHEN the user sets a valid positive Spending_Limit, THE App SHALL persist the value in Storage.
3. WHILE the total balance exceeds the Spending_Limit, THE Balance_Display SHALL apply a distinct visual highlight (such as a warning color) to indicate the limit has been exceeded.
4. WHILE the total balance is at or below the Spending_Limit, THE Balance_Display SHALL display in its normal visual state.
5. IF the user sets a Spending_Limit that is not a positive number, THEN THE App SHALL display an inline error and SHALL NOT update the stored limit.
6. WHEN the Spending_Limit is not set, THE App SHALL not apply any spending limit highlighting.

---

### Requirement 8: Dark/Light Mode Toggle

**User Story:** As a user, I want to switch between dark and light mode, so that I can use the app comfortably in different lighting conditions.

#### Acceptance Criteria

1. THE Theme_Toggle SHALL be accessible from every page state without scrolling.
2. WHEN the user activates the Theme_Toggle, THE App SHALL switch from the current theme to the other theme and apply the new theme across all UI components.
3. WHEN the user activates the Theme_Toggle, THE App SHALL persist the selected theme preference in Storage.
4. WHEN the App initializes, THE App SHALL restore the last saved theme preference from Storage and apply it before rendering content.
5. WHEN no theme preference has been saved, THE App SHALL default to light mode.

---

### Requirement 9: Browser Compatibility and Technical Constraints

**User Story:** As a developer, I want the app to run entirely in the browser without a build process, so that it can be deployed and used as a standalone file.

#### Acceptance Criteria

1. THE App SHALL function correctly in Modern_Browser without requiring a backend server, build tool, or package manager.
2. THE App SHALL use a single CSS file located in a `css/` directory and a single JavaScript file located in a `js/` directory.
3. THE App SHALL load Chart.js from a public CDN and SHALL NOT bundle or vendor any third-party scripts.
4. WHEN the App page loads in a Modern_Browser, THE App SHALL complete initial render and restore persisted data within 3 seconds on a standard broadband connection.
5. WHEN the user interacts with the Input_Form, Transaction_List, or Theme_Toggle, THE App SHALL reflect the update in the UI within 100 milliseconds.
