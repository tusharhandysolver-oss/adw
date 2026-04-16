import { expect, test } from '@playwright/test';

test.describe('Authentication Flow', () => {
  test('rejects login with invalid credentials', async ({ page }) => {
    // Explicitly do not mock window.__ADW_TEST_AUTH__ so we drop into the standard LoginScreen
    
    // Start login flow
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Sign In' })).toBeVisible();

    // Fill incorrect data
    await page.getByPlaceholder('your@email.com').fill('nonexistent@example.com');
    await page.getByPlaceholder('••••••••').fill('wrongpassword');
    
    // Playwright cannot seamlessly interact with actual unmocked Firebase due to CAPTCHA/network rules sometimes
    // But evaluating the submission state handling
    await page.getByRole('button', { name: 'Sign In' }).click();
    
    // Since Firebase rejects it natively, we look for the error component render
    // Depending on environment execution, we will capture the visual error.
    await expect(page.getByText(/incorrect|failed|password/i)).toBeVisible({ timeout: 15000 });
  });
});
