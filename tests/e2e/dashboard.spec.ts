import { expect, test } from '@playwright/test';
import { users } from '../fixtures/orders';

test.describe('Dashboard Flow', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      window.__ADW_TEST_AUTH__ = {
        currentUser: { id: 'e2e-user', email: 'tester@example.com', displayName: 'Playwright Tester' },
      };
    });

    await page.route('**/api/**', async (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path === '/api/dashboard/stats') return route.fulfill({ status: 200, body: JSON.stringify([]) });
      if (path === '/api/dashboard/summary') return route.fulfill({ status: 200, body: JSON.stringify({ total_revenue: 10000, total_pending: 2000, total_orders: 50, total_clients: 20 }) });
      if (path === '/api/dashboard/top-clients') return route.fulfill({ status: 200, body: JSON.stringify([]) });
      if (path === '/api/dashboard/revenue-chart') return route.fulfill({ status: 200, body: JSON.stringify([]) });
      if (path === '/api/dashboard/overdue') return route.fulfill({ status: 200, body: JSON.stringify({ data: [], total: 0, pages: 1 }) });
      if (path === '/api/users/sync') return route.fulfill({ status: 200, body: JSON.stringify({}) });
      return route.continue();
    });
  });

  test('loads dashboard and displays summary cards correctly', async ({ page }) => {
    await page.goto('/');
    
    // Wait for basic loaded state (Dashboard is the default start screen)
    await expect(page.getByText('Total Revenue')).toBeVisible();
    
    // Assertion checking the mocked values are rendered accurately
    await expect(page.getByText('₹10,000')).toBeVisible(); // Total Revenue
    await expect(page.getByText('₹2,000')).toBeVisible(); // Pending Balance
    await expect(page.getByText('50', { exact: true })).toBeVisible(); // Total Orders
    await expect(page.getByText('20', { exact: true })).toBeVisible(); // Total Clients
  });
});
