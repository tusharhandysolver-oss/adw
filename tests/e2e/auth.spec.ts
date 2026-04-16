import { expect, test } from '@playwright/test';

test.describe('Authentication Flow', () => {
  test('renders login form with all required fields', async ({ page }) => {
    await page.goto('/');

    await expect(page.getByPlaceholder('your@email.com')).toBeVisible();
    await expect(page.getByPlaceholder('••••••••')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sign In' })).toBeVisible();
    await expect(page.getByText("Don't have an account?")).toBeVisible();
  });

  test('toggles between sign-in and sign-up mode', async ({ page }) => {
    await page.goto('/');

    await expect(page.getByRole('button', { name: 'Sign In' })).toBeVisible();
    await page.getByRole('button', { name: 'Create New Account' }).click();

    await expect(page.getByRole('button', { name: 'Create Account' })).toBeVisible();
    await expect(page.getByText('Already have an account?')).toBeVisible();

    await page.getByRole('button', { name: 'Sign In Instead' }).click();
    await expect(page.getByRole('button', { name: 'Sign In' })).toBeVisible();
  });

  test('rejects login with invalid credentials and shows error', async ({ page }) => {
    // Mock the Supabase auth token endpoint to return an invalid credentials error
    await page.route('**/auth/v1/token**', async (route) => {
      await route.fulfill({
        status: 400,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'invalid_grant', error_description: 'Invalid login credentials' }),
      });
    });

    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Sign In' })).toBeVisible();

    await page.getByPlaceholder('your@email.com').fill('nonexistent@example.com');
    await page.getByPlaceholder('••••••••').fill('wrongpassword');
    await page.getByRole('button', { name: 'Sign In' }).click();

    // Supabase SDK surfaces this as "Invalid login credentials"
    await expect(
      page.getByText(/invalid.*login|invalid.*credentials|incorrect|failed|wrong.*password/i)
    ).toBeVisible({ timeout: 15000 });
  });

  test('redirects to dashboard when auth bypass is active', async ({ page }) => {
    await page.addInitScript(() => {
      window.__ADW_TEST_AUTH__ = {
        currentUser: { id: 'e2e-user', email: 'tester@example.com', displayName: 'Playwright Tester' },
      };
    });

    await page.route('**/api/**', async (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path === '/api/dashboard/summary')
        return route.fulfill({ status: 200, body: JSON.stringify({ total_revenue: 0, total_pending: 0, total_orders: 0, total_clients: 0 }) });
      if (path === '/api/users/sync') return route.fulfill({ status: 200, body: JSON.stringify({}) });
      return route.fulfill({ status: 200, body: JSON.stringify({ data: [], total: 0, pages: 1 }) });
    });

    await page.goto('/');

    // Should not show login screen
    await expect(page.getByPlaceholder('your@email.com')).not.toBeVisible();
    // Should show dashboard content
    await expect(page.getByText('Total Revenue')).toBeVisible({ timeout: 10000 });
  });
});
