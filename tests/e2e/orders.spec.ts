import { expect, test } from '@playwright/test';
import { clients, orderServicesByOrderId, orders, orderStatuses, paymentsByOrderId, quantityUnits, services, users } from '../fixtures/orders';

test('creates an order through the core orders flow with mocked auth and API responses', async ({ page }) => {
  await page.addInitScript(() => {
    window.__ADW_TEST_AUTH__ = {
      currentUser: {
        id: 'e2e-user',
        email: 'tester@example.com',
        displayName: 'Playwright Tester',
      },
    };
  });

  const state = {
    orders: [...orders],
    orderServicesByOrderId: structuredClone(orderServicesByOrderId),
    paymentsByOrderId: structuredClone(paymentsByOrderId),
    nextOrderId: 601,
    nextServiceId: 9901,
    nextPaymentId: 8801,
  };

  await page.route('**/api/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    const method = request.method();

    const json = async () => JSON.parse(request.postData() || '{}');
    const ok = (body: unknown) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(body),
      });

    if (path === '/api/orders' && method === 'GET') {
      return ok({ data: state.orders, total: state.orders.length, page: 1, pages: 1 });
    }

    if (path === '/api/clients' && method === 'GET') {
      return ok({ data: clients, total: clients.length, page: 1, pages: 1 });
    }

    if (path === '/api/statuses' && method === 'GET') {
      return ok(orderStatuses);
    }

    if (path === '/api/payments' && method === 'GET') {
      const allPayments = Object.values(state.paymentsByOrderId).flat();
      return ok({ data: allPayments, total: allPayments.length, page: 1, pages: 1 });
    }

    if (path === '/api/dashboard/overdue' && method === 'GET') {
      return ok({ data: [], total: 0, page: 1, pages: 1 });
    }

    if (path === '/api/services' && method === 'GET') {
      return ok({ data: services, total: services.length, page: 1, pages: 1 });
    }

    if (path === '/api/units' && method === 'GET') {
      return ok(quantityUnits);
    }

    if (path === '/api/users' && method === 'GET') {
      return ok(users);
    }

    if (path === '/api/users/sync' && method === 'POST') {
      return ok({});
    }

    const orderServicesMatch = path.match(/^\/api\/orders\/(\d+)\/services$/);
    if (orderServicesMatch && method === 'GET') {
      const orderId = Number(orderServicesMatch[1]);
      return ok(state.orderServicesByOrderId[orderId] || []);
    }

    if (orderServicesMatch && method === 'POST') {
      const orderId = Number(orderServicesMatch[1]);
      const body = await json();
      const entry = {
        id: state.nextServiceId++,
        created_at: new Date().toISOString(),
        orders_id: orderId,
        ...body,
        service_name: services.find((service) => service.id === body.services_id)?.name || 'Service',
        unit_name: quantityUnits.find((unit) => unit.id === body.quantity_unit)?.name || 'Unit',
      };
      state.orderServicesByOrderId[orderId] = [...(state.orderServicesByOrderId[orderId] || []), entry];
      return ok({ id: entry.id });
    }

    const orderPaymentsMatch = path.match(/^\/api\/orders\/(\d+)\/payments$/);
    if (orderPaymentsMatch && method === 'GET') {
      const orderId = Number(orderPaymentsMatch[1]);
      return ok(state.paymentsByOrderId[orderId] || []);
    }

    if (path === '/api/orders' && method === 'POST') {
      const body = await json();
      const nextOrder = {
        id: state.nextOrderId++,
        ...body,
        client: clients.find((client) => client.id === body.client_id),
        status: orderStatuses.find((status) => status.id === body.status_id),
      };
      state.orders = [nextOrder, ...state.orders];
      state.orderServicesByOrderId[nextOrder.id] = [];
      state.paymentsByOrderId[nextOrder.id] = [];
      return ok({ id: nextOrder.id });
    }

    if (path === '/api/payments' && method === 'POST') {
      const body = await json();
      const payment = {
        id: state.nextPaymentId++,
        created_at: new Date().toISOString(),
        order: body.order_id,
        ...body,
        received_by_name: users.find((user) => Number(user.id) === body.received_by)?.full_name || 'Unknown',
      };
      state.paymentsByOrderId[body.order_id] = [...(state.paymentsByOrderId[body.order_id] || []), payment];
      return ok({ id: payment.id });
    }

    const updateOrderMatch = path.match(/^\/api\/orders\/(\d+)$/);
    if (updateOrderMatch && method === 'PATCH') {
      const orderId = Number(updateOrderMatch[1]);
      const body = await json();
      state.orders = state.orders.map((order) =>
        order.id === orderId
          ? {
              ...order,
              ...body,
              client: body.client_id ? clients.find((client) => client.id === body.client_id) : order.client,
              status: body.status_id ? orderStatuses.find((status) => status.id === body.status_id) : order.status,
            }
          : order
      );
      return ok({});
    }

    return route.fulfill({
      status: 404,
      contentType: 'application/json',
      body: JSON.stringify({ error: `Unhandled route: ${method} ${path}` }),
    });
  });

  await page.goto('/');

  await page.getByRole('button', { name: 'Orders', exact: true }).click();
  await expect(page.getByText('Order #501')).toBeVisible();

  await page.getByLabel('Search orders').fill('Bright');
  await expect(page.getByText('Order #501')).toBeVisible();
  await expect(page.getByText('Order #502')).toHaveCount(0);
  await page.getByLabel('Search orders').fill('');

  await page.getByLabel('Create new order').click();
  await expect(page.getByLabel('Save complete order')).toBeVisible();

  await page.getByPlaceholder('Type client name...').fill('Aisha');
  await page.getByRole('button', { name: /Aisha Khan/ }).click();
  await page.getByLabel('Select order status').selectOption('1');
  await page.getByLabel('Order design value').fill('250');
  await page.getByPlaceholder('Search service...').fill('Flex');
  await page.getByRole('button', { name: /Flex Banner/ }).click();
  await page.getByRole('spinbutton', { name: 'Service quantity' }).fill('2');
  await expect(page.getByRole('spinbutton', { name: 'Service amount' })).toHaveValue('240');
  await page.getByLabel('Add service line').click();

  await page.getByLabel('Add payment').click();
  await page.getByLabel('Payment receiver').selectOption('7');
  await page.getByLabel('Payment amount').fill('100');
  await page.getByLabel('Payment description').fill('Advance');
  await page.getByLabel('Save payment').click();

  await page.getByLabel('Save complete order').click();

  await expect(page.getByText('Complete order saved successfully.')).toBeVisible();
  await expect(page.getByText('Order #601')).toBeVisible();
});
