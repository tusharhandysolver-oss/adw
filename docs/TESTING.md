# Testing

This project now uses:

- `Vitest` + `Testing Library` for unit tests and UI integration tests.
- `Playwright` for browser-level end-to-end tests.

## Commands

- `npm test` runs the Vitest suite once.
- `npm run test:e2e` builds the app and runs the Playwright browser flow.
- `npm run lint` runs TypeScript type-checking.

## What Each Test Covers

- `tests/unit/orderCalculations.test.ts`
  Covers the extracted order pricing and totals business logic.
- `tests/unit/OrderTable.test.tsx`
  Covers order table rendering, empty state, and edit/download actions.
- `tests/unit/OrderDrawer.test.tsx`
  Covers the order drawer create flow, quick-add client flow, draft services, draft payments, totals, and save guardrails.
- `tests/unit/App.orders.test.tsx`
  Covers the authenticated orders screen flow in the app shell, including initial order loading, filtering, opening the drawer, editing, and invoice wiring.
- `tests/e2e/orders.spec.ts`
  Covers the main order flow in a real browser with mocked auth and mocked `/api/*` routes.

## Mocking Strategy

- Auth is mocked in unit tests and stubbed through `window.__ADW_TEST_AUTH__` in Playwright.
- Network calls are mocked through the `api` module in unit tests and with Playwright route interception in e2e.
- Browser APIs such as `matchMedia`, `ResizeObserver`, `scrollTo`, and `URL.createObjectURL` are mocked in `tests/setup/vitest.setup.ts`.
- PDF generation is mocked in unit tests so tests only verify the integration wiring.

## Fixtures

- Shared deterministic order fixtures live in `tests/fixtures/orders.ts`.
- The shared `createApiMock` helper in `tests/fixtures/makeApiMock.ts` provides a stable mocked API surface for unit tests.
