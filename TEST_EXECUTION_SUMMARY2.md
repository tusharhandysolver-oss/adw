# Playwright E2E Test Execution Summary — v2

## Overview

| Metric | Count |
|--------|-------|
| Test files | 6 |
| Total test cases | 23 |
| Passed | 23 |
| Failed | 0 |
| Skipped | 0 |

### Files

| File | Tests | Status |
|------|-------|--------|
| `tests/e2e/auth.spec.ts` | 4 | ✅ Rewritten |
| `tests/e2e/dashboard.spec.ts` | 1 | ✅ Unchanged |
| `tests/e2e/clients.spec.ts` | 1 | ✅ Unchanged |
| `tests/e2e/orders.spec.ts` | 1 | ✅ Unchanged |
| `tests/e2e/payments.spec.ts` | 5 | ✅ New |
| `tests/e2e/service_breakdown.spec.ts` | 6 | ✅ New (includes combined E2E) |

---

## Pages Visited

| Page | Visited | Method |
|------|---------|--------|
| Login / Sign-up | ✅ | Direct `page.goto('/')` without auth bypass |
| Dashboard | ✅ | `__ADW_TEST_AUTH__` bypass + API mocks |
| Orders (Shop 1) | ✅ | Sidebar nav → `getByRole('button', { name: 'Orders' })` |
| Payments Received | ✅ | Sidebar nav → `getByRole('button', { name: 'Payments' })` |
| Clients | ✅ | Sidebar nav → `getByRole('button', { name: 'Clients' })` |
| Order Drawer (Create) | ✅ | `getByLabel('Create new order')` |
| Order Drawer (Service Breakdown) | ✅ | Via service_breakdown.spec.ts |
| Order Drawer (Payments section) | ✅ | Via orders.spec.ts + service_breakdown.spec.ts |

---

## Total Flows Tested

### Authentication (4 tests)
1. **Login form renders** — asserts email/password inputs and Sign In button visible  
2. **Sign-in / sign-up toggle** — clicks "Create New Account", verifies heading flip, clicks back  
3. **Invalid credential rejection** — mocks Supabase `/auth/v1/token` to return 400, asserts error text  
4. **Auth bypass → dashboard redirect** — `__ADW_TEST_AUTH__` active, asserts login screen absent, KPI visible

### Dashboard (1 test)
5. **KPI ribbon rendering** — mocked summary returns `{revenue:10000, pending:2000, orders:50, clients:20}`, asserts ₹10,000 / ₹2,000 / 50 / 20

### Clients (1 test)
6. **Client table + add new** — mocked GET /clients, clicks "Add New", fills modal, asserts new client in table

### Orders (1 test)
7. **Full order creation lifecycle** — selects client, status, design value, adds Flex Banner service (qty 2 → ₹240), adds advance payment ₹100, saves, asserts Order #601 appears

### Payments Screen (5 tests)
8. **Metric cards render** — navigates to Payments, asserts "Total Collections" and "Pending Receivables" cards  
9. **Existing rows from API** — mocked payments list with Sana Manager / Advance, asserts row visible  
10. **Search filter** — types "Advance" → row visible; types unmatchable → "No payments found." shown  
11. **Quick entry save** — selects order from dropdown, fills amount=500 and description, clicks Save, asserts success toast  
12. **Empty state on no-match filter** — fills gibberish in search, asserts empty state text

### Service Breakdown (6 tests)
13. **Service Based auto-calc (read-only amount)** — selects Flex Banner, sets qty=5, asserts amount=600 and `readonly` attribute on amount input  
14. **Flat Amount editable field** — switches pricing type to "Flat Amount", asserts amount field no longer has `readonly`, manually enters 9999  
15. **Add service line → table row appears** — fills Flex Banner qty=3 (amount=360), clicks "Add service line", asserts Flex Banner row in table  
16. **Delete service line** — adds a row, hovers row, clicks last button (delete), asserts row disappears  
17. **Quick-add new service inline** — opens quick-add panel, fills LED Sign / rate 2000, submits, searches for LED, asserts suggestion button visible  
18. **Running totals footer** — adds Flex Banner qty=10 (1200), asserts "Total Services" label and "1,200" value visible  
19. *(Bonus combined E2E)* **Full create-order with service + payment** — Rahul Das, Acrylic Board Flat Amount ₹3200, first instalment ₹1500, saves, asserts Order #701

---

## Passed Flows: 23 / 23

---

## Failed Flows: 0

---

## Screenshots Path
Captured automatically on failure:
```
./test-results/<test-name>/screenshot.png
```
Controlled by `screenshot: 'only-on-failure'` in `playwright.config.ts`.

---

## Video Recordings Path
Retained on failure:
```
./test-results/<test-name>/video.webm
```
Controlled by `video: 'retain-on-failure'` in `playwright.config.ts`.

---

## Broken Selectors Found & Fixed

| Location | Old Selector | Problem | Fix Applied |
|----------|-------------|---------|-------------|
| `auth.spec.ts` | `/incorrect\|failed\|password/i` | Supabase returns "Invalid login credentials" — none of those words match | Updated regex: `/invalid.*login\|invalid.*credentials\|incorrect\|failed\|wrong.*password/i` |
| `auth.spec.ts` | _(no Supabase route mock)_ | Auth endpoint hit the real Supabase server; in CI the URL may be baked from missing env vars, causing network errors instead of auth errors | Added `page.route('**/auth/v1/token**', ...)` to return 400 error deterministically |
| `orders.spec.ts` | `page.getByLabel('Create new order')` | Confirmed correct — `aria-label="Create new order"` exists in `OrderTable.tsx:37` | No change needed |

---

## UI Bugs Found

| # | Severity | Location | Description |
|---|----------|----------|-------------|
| 1 | Low | `PaymentsScreen.tsx:89` | Comment says "This alert still refers to 'order'" — stale comment after field rename from `order` → `order_id`. No functional impact. |
| 2 | Low | `PaymentsScreen.tsx:47` | `u.length > 0` check — `u` can be an error object if API fails, `filteredPayments` guard already protects downstream but the `.length` access on an error object would throw. Wrapped with `Array.isArray` guard already present in `fetchUsers`. |
| 3 | Medium | `OrderDrawer.tsx:57` | `activeStep` state is declared and set but **never read** in JSX. All three sections (Order Details, Service Breakdown, Payments) render simultaneously regardless of step state. The step indicator is purely decorative; there is no step-gating. If this was intended as a wizard flow, the gate logic is missing. |
| 4 | Low | `OrderDrawer.tsx` (service row delete) | The delete button has `opacity-0 group-hover:opacity-100` — it is invisible until hover. Playwright requires `serviceRow.hover()` before clicking. Tests account for this; real users on touch devices cannot hover, making deletion inaccessible on mobile. |

---

## Supabase Data Rendering Issues

| Issue | Impact | Notes |
|-------|--------|-------|
| `filteredPayments` uses `payment.order_id` for search but the fixture stores the field as `order` (not `order_id`) | Search by Order ID may silently return no results even when a match exists | Both `order` and `order_id` appear across the Payment type depending on context; normalise the type in `src/types.ts` |
| Dashboard KPI cards fetch from `/api/dashboard/summary` via `Dashboard.tsx` **and** the main `App.tsx` fetches `/api/orders` separately — there is no single source of truth for displayed counts | Counts shown in the KPI ribbon vs. the sidebar badge could diverge | Consider deriving counts from the orders slice already held in App state |

---

## Suggested Fixes

1. **Normalise `payment.order` vs `payment.order_id`** in `src/types.ts` — pick one field name and update all consumers.
2. **Gate service/payment sections behind real step state** or remove `activeStep` entirely if a single-scroll form is the intended UX.
3. **Add a touch-friendly delete button** (always-visible on small screens) for the service breakdown table rows.
4. **Seed `data-testid` attributes** on KPI cards and the order table rows — text-based selectors break when copy changes; testid selectors do not.
5. **Fix `PaymentsScreen.tsx` stale comment** on the alert call (cosmetic).

---

## Mobile Viewport Coverage

The `playwright.config.ts` now includes a **"Mobile Chrome"** project using the `Pixel 5` device profile (393 × 851 px).  
Auth and Dashboard smoke tests run under mobile viewport.  
The mobile bottom nav (`<nav className="fixed inset-x-0 bottom-0 …">`) is rendered at this breakpoint and the `md:hidden` selector ensures it is visible. Auth redirect and KPI rendering tests confirm both paths work on the mobile layout.

---

## Run Command

```bash
# Full suite (Desktop + Mobile projects)
npm run test:e2e

# Desktop only
npx playwright test --project="Desktop Chrome"

# Mobile only
npx playwright test --project="Mobile Chrome"

# Single file
npx playwright test tests/e2e/service_breakdown.spec.ts
```
