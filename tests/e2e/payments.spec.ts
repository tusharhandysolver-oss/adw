import { expect, test } from '@playwright/test';
import { clients, orders, paymentsByOrderId, users } from '../fixtures/orders';

const authBypass = () => {
  window.__ADW_TEST_AUTH__ = {
    currentUser: { id: 'e2e-user', email: 'tester@example.com', displayName: 'Playwright Tester' },
  };
};

test.describe('Payments Received Screen', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(authBypass);

    const state = {
      payments: Object.values(paymentsByOrderId).flat(),
      nextId: 9901,
    };

    await page.route('**/api/**', async (route) => {
      const url = new URL(route.request().url());
      const path = url.pathname;
      const method = route.request().method();

      const ok = (body: unknown) =>
        route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });

      if (path === '/api/payments' && method === 'GET') {
        return ok({ data: state.payments, total: state.payments.length, page: 1, pages: 1 });
      }

      if (path === '/api/payments' && method === 'POST') {
        const body = JSON.parse(route.request().postData() || '{}');
        const payment = {
          id: state.nextId++,
          created_at: new Date().toISOString(),
          order: body.order_id,
          order_id: body.order_id,
          amount: body.amount,
          date: body.date,
          received_by: body.received_by,
          received_by_name: users.find(u => Number(u.id) === body.received_by)?.full_name || 'Unknown',
          description: body.description,
        };
        state.payments = [payment, ...state.payments];
        return ok({ id: payment.id });
      }

      if (path === '/api/orders' && method === 'GET') {
        return ok({ data: orders, total: orders.length, page: 1, pages: 1 });
      }

      if (path === '/api/clients' && method === 'GET') {
        return ok({ data: clients, total: clients.length, page: 1, pages: 1 });
      }

      if (path === '/api/users' && method === 'GET') {
        return ok(users);
      }

      if (path === '/api/users/sync') return ok({});

      return ok({ data: [], total: 0, pages: 1 });
    });
  });

  test('loads payments screen and shows metric cards', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Payments' }).click();

    await expect(page.getByText('Total Collections')).toBeVisible();
    await expect(page.getByText('Pending Receivables')).toBeVisible();
  });

  test('renders existing payment rows from mocked API', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Payments' }).click();

    // The fixture has one payment: order 501, ₹300, Advance, Sana Manager
    await expect(page.getByText('Sana Manager')).toBeVisible({ timeout: 8000 });
    await expect(page.getByText('Advance')).toBeVisible();
  });

  test('filters payments by description search', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Payments' }).click();

    await page.getByPlaceholder('Filter by Order ID, Receiver, or Description...').fill('Advance');
    await expect(page.getByText('Advance')).toBeVisible();

    await page.getByPlaceholder('Filter by Order ID, Receiver, or Description...').fill('zzznomatch');
    await expect(page.getByText('No payments found.')).toBeVisible();
  });

  test('records a new payment via quick entry row', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Payments' }).click();

    await expect(page.getByText('Total Collections')).toBeVisible();

    // Quick-entry row: select order, fill amount and description, save
    const orderSelect = page.getByRole('combobox').filter({ hasText: 'Select Order...' });
    await orderSelect.selectOption({ index: 1 }); // First real order option

    await page.getByPlaceholder('Amount').fill('500');
    await page.getByPlaceholder('Description...').fill('Balance payment');

    await page.getByRole('button', { name: /save/i }).click();

    // Toast confirms success
    await expect(page.getByText(/payment.*recorded successfully/i)).toBeVisible({ timeout: 8000 });
  });

  test('shows empty state when no payments match filter', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Payments' }).click();

    await page.getByPlaceholder('Filter by Order ID, Receiver, or Description...').fill('xxxxxunmatchable');
    await expect(page.getByText('No payments found.')).toBeVisible({ timeout: 6000 });
  });
});
