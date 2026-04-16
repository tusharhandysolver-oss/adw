import { expect, test } from '@playwright/test';
import { clients, users } from '../fixtures/orders';

test.describe('Clients Flow', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      window.__ADW_TEST_AUTH__ = {
        currentUser: { id: 'e2e-user', email: 'tester@example.com' },
      };
    });

    let mockClients = [...clients];

    await page.route('**/api/**', async (route) => {
      const path = new URL(route.request().url()).pathname;
      const method = route.request().method();
      
      if (path === '/api/clients' && method === 'GET') {
        return route.fulfill({ status: 200, body: JSON.stringify({ data: mockClients, total: mockClients.length, pages: 1 }) });
      }
      
      if (path === '/api/clients' && method === 'POST') {
        const body = JSON.parse(route.request().postData() || '{}');
        const newClient = { id: 103, created_at: new Date().toISOString(), ...body };
        mockClients.push(newClient);
        return route.fulfill({ status: 200, body: JSON.stringify(newClient) });
      }
      
      if (path === '/api/users/sync') return route.fulfill({ status: 200, body: JSON.stringify({}) });
      return route.fulfill({ status: 200, body: JSON.stringify([]) }); // Handle missing mock gracefully
    });
  });

  test('displays clients table and allows creating a new client', async ({ page }) => {
    await page.goto('/');
    
    // Navigate to clients page
    await page.getByRole('button', { name: 'Clients' }).click();
    
    // Check initial mocked data
    await expect(page.getByText('Bright Ads')).toBeVisible();
    await expect(page.getByText('Metro Prints')).toBeVisible();
    
    // Click Add New Client
    await page.getByRole('button', { name: 'Add New' }).click();
    
    // Fill Add Client form
    await page.getByPlaceholder('e.g. John Doe').fill('David Johnson');
    await page.getByPlaceholder('e.g. Acme Corp').fill('Design Co');
    await page.getByPlaceholder('e.g. +91 9876543210').fill('9000000004');
    await page.getByRole('button', { name: 'Save Client' }).click();
    
    // Check if new client appears in table
    
    // Check if new client appears in table
    await expect(page.getByText('Design Co')).toBeVisible();
  });
});
