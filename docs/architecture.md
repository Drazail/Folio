---
title: Architecture
---

Folio is a static React application. [main.tsx](../src/main.tsx) creates one Zustand store per mounted app, attaches browser events and supplies the store through React context. There is no account database or application server.

## Data flow

1. Components read narrow selectors through [useFolio](../src/app/hooks.ts). Keep local state for isolated interactions such as an unfinished form, a search query or a chart tooltip.
2. The editor sends plain values to [buildEntry](../src/domain/drafts.ts). The [domain functions](../src/domain) take the clock date, IDs and locale as arguments. They have no mutable module state and perform no storage or network operations.
3. The [store](../src/app/store.ts) coordinates commands. A save reads fresh data, checks the change and appends a new event. Only the current request can update the session. Locking clears records, credentials, pending retries, dialogs and filters.
4. React derives the visible ledger and reports from the current events and preferences. A revision points to the event it replaces. A payment points to a specific invoice. Only a single currency can enter a financial sum.

Invoices, payments and sales refer to the original customer ID. The ledger projects the latest accepted name and contact details onto that ID. Customer edits target the latest revision ID so concurrent changes cannot silently overwrite one another.

## Boundaries

- [Browser runtime](../src/app/runtime.ts) supplies the clock, provider calls and local storage. Only display settings, lock duration and practice records persist in the browser.
- [Lifecycle](../src/app/lifecycle.ts) attaches timers, focus and input listeners and updates document language and direction.
- [Providers](../src/providers) implement GitHub and Google requests. [Google Identity and Picker](../src/google.ts) load on demand. Both storage formats use the same event validation.
- [Translation files](../src/locales) hold display text. Keep stored currency codes, dates and built-in category keys independent of the UI language.

## Verification

Run `npm run coverage` on Node.js 24. It runs the complete test suite and enforces at least 95% line and function coverage and 90% branch coverage across `src/domain/*.ts` and `src/app/store.ts`. These thresholds cover the business and state logic. The suite also renders React components and simulates provider requests. Use [two test accounts](setup.md#check-with-two-editors) to verify real provider configuration.

Run `npm run build` for TypeScript checks and a production bundle.
