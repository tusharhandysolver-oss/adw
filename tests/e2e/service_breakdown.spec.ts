import { expect, test } from '@playwright/test';
import {
  clients,
  orderServicesByOrderId,
  orders,
  orderStatuses,
  paymentsByOrderId,
  quantityUnits,
  services,
  users,
} from '../fixtures/orders';

const authBypass = () => {
  window.__ADW_TEST_AUTH__ = {
    currentUser: { id: 'e2e-user', email: 'tester@example.com', displayName: 'Playwright Tester' },
  };
};

function buildApiMock(state: {
  orders: typeof orders;
  orderServicesByOrderId: typeof orderServicesByOrderId;
  paymentsByOrderId: typeof paymentsByOrderId;
  nextOrderId: number;
  nextServiceId: number;
}) {
  return async (route: import('@playwright/test').Route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    const method = route.request().method();
    const ok = (body: unknown) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
    const json = async () => JSON.parse(route.request().postData() || '{}');

    if (path === '/api/orders' && method === 'GET') return ok({ data: state.orders, total: state.orders.length, page: 1, pages: 1 });
    if (path === '/api/clients' && method === 'GET') return ok({ data: clients, total: clients.length, page: 1, pages: 1 });
    if (path === '/api/statuses' && method === 'GET') return ok(orderStatuses);
    if (path === '/api/units' && method === 'GET') return ok(quantityUnits);
    if (path === '/api/services' && method === 'GET') return ok({ data: services, total: services.length, page: 1, pages: 1 });
    if (path === '/api/users' && method === 'GET') return ok(users);
    if (path === '/api/users/sync') return ok({});
    if (path === '/api/payments' && method === 'GET') return ok({ data: Object.values(paymentsByOrderId).flat(), total: 1, page: 1, pages: 1 });
    if (path === '/api/dashboard/overdue') return ok({ data: [], total: 0, page: 1, pages: 1 });

    const orderServicesMatch = path.match(/^\/api\/orders\/(\d+)\/services$/);
    if (orderServicesMatch && method === 'GET') {
      return ok(state.orderServicesByOrderId[Number(orderServicesMatch[1])] || []);
    }
    if (orderServicesMatch && method === 'POST') {
      const orderId = Number(orderServicesMatch[1]);
      const body = await json();
      const entry = {
        id: state.nextServiceId++,
        created_at: new Date().toISOString(),
        orders_id: orderId,
        ...body,
        service_name: services.find(s => s.id === body.services_id)?.name || 'Service',
        unit_name: quantityUnits.find(u => u.id === body.quantity_unit)?.name || 'Unit',
      };
      state.orderServicesByOrderId[orderId] = [...(state.orderServicesByOrderId[orderId] || []), entry];
      return ok({ id: entry.id });
    }

    const orderPaymentsMatch = path.match(/^\/api\/orders\/(\d+)\/payments$/);
    if (orderPaymentsMatch && method === 'GET') return ok(paymentsByOrderId[Number(orderPaymentsMatch[1])] || []);

    if (path === '/api/orders' && method === 'POST') {
      const body = await json();
      const nextOrder = {
        id: state.nextOrderId++,
        ...body,
        client: clients.find(c => c.id === body.client_id),
        status: orderStatuses.find(s => s.id === body.status_id),
      };
      state.orders = [nextOrder, ...state.orders];
      state.orderServicesByOrderId[nextOrder.id] = [];
      return ok({ id: nextOrder.id });
    }

    if (path === '/api/payments' && method === 'POST') return ok({ id: 9999 });

    return route.fulfill({ status: 404, body: JSON.stringify({ error: `Unhandled: ${method} ${path}` }) });
  };
}

test.describe('Service Breakdown in New Order Form', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(authBypass);

    const state = {
      orders: [...orders],
      orderServicesByOrderId: structuredClone(orderServicesByOrderId),
      paymentsByOrderId: structuredClone(paymentsByOrderId),
      nextOrderId: 701,
      nextServiceId: 9801,
    };

    await page.route('**/api/**', buildApiMock(state));
  });

  test('Service Based pricing: amount auto-calculates from rate × quantity and field is read-only', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Orders', exact: true }).click();
    await page.getByLabel('Create new order').click();

    await expect(page.getByLabel('Save complete order')).toBeVisible();

    // Select service
    await page.getByPlaceholder('Search service... (Enter to Add)').fill('Flex');
    await page.getByRole('button', { name: /Flex Banner/ }).click();

    // Default pricing type is "Service Based" (value=1)
    await expect(page.getByLabel('Service pricing type')).toHaveValue('1');

    // Set quantity to 5 → amount should auto-calculate: 5 × 120 = 600
    await page.getByLabel('Service quantity').fill('5');
    await expect(page.getByLabel('Service amount')).toHaveValue('600');

    // Amount field must be read-only when Service Based
    const amountInput = page.getByLabel('Service amount');
    await expect(amountInput).toHaveAttribute('readonly', /.*/);
  });

  test('Flat Amount pricing: amount field becomes manually editable', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Orders', exact: true }).click();
    await page.getByLabel('Create new order').click();

    await page.getByPlaceholder('Search service... (Enter to Add)').fill('Acrylic');
    await page.getByRole('button', { name: /Acrylic Board/ }).click();

    // Switch to Flat Amount (value=2)
    await page.getByLabel('Service pricing type').selectOption('2');

    // Amount field should NOT be read-only anymore
    const amountInput = page.getByLabel('Service amount');
    await expect(amountInput).not.toHaveAttribute('readonly');

    // Can manually enter amount
    await amountInput.fill('9999');
    await expect(amountInput).toHaveValue('9999');
  });

  test('adds a service line and it appears in the breakdown table', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Orders', exact: true }).click();
    await page.getByLabel('Create new order').click();

    // Fill service row
    await page.getByPlaceholder('Search service... (Enter to Add)').fill('Flex');
    await page.getByRole('button', { name: /Flex Banner/ }).click();
    await page.getByLabel('Service quantity').fill('3');
    // amount = 3 × 120 = 360
    await expect(page.getByLabel('Service amount')).toHaveValue('360');

    await page.getByLabel('Service description').fill('Side wall banner');
    await page.getByLabel('Add service line').click();

    // Service row should appear in the breakdown table
    await expect(page.getByText('Flex Banner')).toBeVisible();
    await expect(page.getByText('Side wall banner')).toBeVisible();
  });

  test('removes a service line via the delete button', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Orders', exact: true }).click();
    await page.getByLabel('Create new order').click();

    // Add service first
    await page.getByPlaceholder('Search service... (Enter to Add)').fill('Flex');
    await page.getByRole('button', { name: /Flex Banner/ }).click();
    await page.getByLabel('Service quantity').fill('2');
    await page.getByLabel('Add service line').click();
    await expect(page.getByText('Flex Banner')).toBeVisible();

    // Delete the row (hover to reveal delete button, then click)
    const serviceRow = page.getByText('Flex Banner').locator('../..');
    await serviceRow.hover();
    await serviceRow.getByRole('button').last().click();

    await expect(page.getByText('Flex Banner')).not.toBeVisible({ timeout: 5000 });
  });

  test('quick-adds a new service inline and uses it', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Orders', exact: true }).click();
    await page.getByLabel('Create new order').click();

    // Open quick-add service panel
    await page.getByLabel('Toggle quick add service').click();

    await page.getByLabel('Quick service name').fill('LED Sign');
    await page.getByLabel('Quick service rate').fill('2000');
    await page.getByLabel('Quick service unit').selectOption({ index: 1 });
    await page.getByLabel('Add quick service').click();

    // The service should now appear in the search dropdown
    await page.getByPlaceholder('Search service... (Enter to Add)').fill('LED');
    await expect(page.getByRole('button', { name: /LED Sign/ })).toBeVisible({ timeout: 5000 });
  });

  test('displays running totals in the order summary footer', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Orders', exact: true }).click();
    await page.getByLabel('Create new order').click();

    await page.getByPlaceholder('Search service... (Enter to Add)').fill('Flex');
    await page.getByRole('button', { name: /Flex Banner/ }).click();
    await page.getByLabel('Service quantity').fill('10');
    // 10 × 120 = 1200
    await page.getByLabel('Add service line').click();

    // Summary footer should show Total Services = ₹1,200
    await expect(page.getByText('Total Services')).toBeVisible();
    await expect(page.getByText(/1,200/)).toBeVisible();
  });

  test('complete create-order flow with service breakdown and payment saves successfully', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Orders', exact: true }).click();

    await page.getByLabel('Create new order').click();
    await expect(page.getByLabel('Save complete order')).toBeVisible();

    // Client
    await page.getByPlaceholder('Type client name... (Press Enter to Quick Add)').fill('Rahul');
    await page.getByRole('button', { name: /Rahul Das/ }).click();

    // Status and design value
    await page.getByLabel('Select order status').selectOption('2');
    await page.getByLabel('Order design value').fill('400');

    // Service: Acrylic Board, qty 4, flat amount = 3200
    await page.getByPlaceholder('Search service... (Enter to Add)').fill('Acrylic');
    await page.getByRole('button', { name: /Acrylic Board/ }).click();
    await page.getByLabel('Service pricing type').selectOption('2'); // Flat Amount
    await page.getByLabel('Service amount').fill('3200');
    await page.getByLabel('Add service line').click();

    // Payment
    await page.getByLabel('Add payment').click();
    await page.getByLabel('Payment receiver').selectOption('7');
    await page.getByLabel('Payment amount').fill('1500');
    await page.getByLabel('Payment description').fill('First instalment');
    await page.getByLabel('Save payment').click();

    await page.getByLabel('Save complete order').click();

    await expect(page.getByText('Complete order saved successfully.')).toBeVisible({ timeout: 10000 });
    await expect(page.getByText('Order #701')).toBeVisible();
  });
});
