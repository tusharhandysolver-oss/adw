# Testing Guide

This project includes both **Unit Tests** and **End-to-End (E2E) Tests** to ensure code quality and prevent regressions.

## Types of Tests

### 1. Unit Tests (`tests/unit/`)
Unit tests focus on individual components and functions, mocking out external dependencies (like Firebase and API calls) to ensure deterministic results.

- **`App.orders.test.tsx`**: Tests the `App` component's order fetching, rendering, filtering, pagination, and user interactions without a real backend.
- **`OrderDrawer.test.tsx`**: Validates the logic within the creation and editing drawer for orders. Covers step-by-step validations, draft services/payments additions, and quick-add features (like auto-adding a new client).
- **`OrderTable.test.tsx`**: Ensures the table correctly groups and displays orders, handles sorting/filtering UI interactions, and properly triggers edit/create actions.
- **`orderCalculations.test.ts`**: Verifies the pure business logic functions (`computeOrderBalance`, `computeOrderTotals`, etc.) ensuring no miscalculations in payments or service totals.

### 2. E2E Tests (`tests/e2e/`)
End-to-End tests simulate a real user opening the browser and interacting with the UI.

- **`orders.spec.ts`**: Runs against the compiled React app using Playwright. It mocks the API at the network level (`page.route`), allowing us to test the entire user workflow (authentication, viewing orders, creating a new order, adding services, and payments) without mutating real database data.

## Running the Tests

We've setup NPM scripts to make running tests easy:

### Run Unit Tests
To run the Vitest unit tests (with DOM testing library):
```bash
npm test
```

### Run End-to-End Tests
To build the application and run Playwright E2E tests:
```bash
npm run test:e2e
```

### Run Linter
To check for static type errors using TypeScript:
```bash
npm run lint
```
