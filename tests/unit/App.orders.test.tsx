import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApiMock } from '../fixtures/makeApiMock';

vi.mock('motion/react', async () => {
  const React = await import('react');

  return {
    AnimatePresence: ({ children }: { children: React.ReactNode }) => React.createElement(React.Fragment, null, children),
    motion: {
      div: ({ children, ...props }: React.HTMLAttributes<HTMLDivElement>) => React.createElement('div', props, children),
    },
  };
});

vi.mock('../../src/components/Dashboard', () => ({
  Dashboard: () => <div>Dashboard</div>,
}));

vi.mock('../../src/components/PaymentsScreen', () => ({
  PaymentsScreen: () => <div>Payments</div>,
}));

vi.mock('../../src/components/ClientsScreen', () => ({
  ClientsScreen: () => <div>Clients</div>,
}));

vi.mock('../../src/components/ReportsScreen', () => ({
  ReportsScreen: () => <div>Reports</div>,
}));

vi.mock('../../src/components/AllOrdersScreen', () => ({
  AllOrdersScreen: () => <div>All Orders</div>,
}));

vi.mock('../../src/components/ItemsScreen', () => ({
  ItemsScreen: () => <div>Items</div>,
}));

vi.mock('../../src/lib/firebase', () => ({
  auth: {},
  signOut: vi.fn(async () => undefined),
  onAuthStateChanged: vi.fn((_auth: unknown, callback: (user: unknown) => void) => {
    callback({ id: 'u-1', email: 'tester@example.com', displayName: 'Test User' });
    return () => {};
  }),
}));

vi.mock('../../src/lib/pdfService', () => ({
  generateOrderPDF: vi.fn(),
}));

vi.mock('../../src/services/api', async () => {
  const { createApiMock: factory } = await import('../fixtures/makeApiMock');
  return { api: factory() };
});

describe('App order flow', () => {
  beforeEach(async () => {
    const { api } = await import('../../src/services/api');
    Object.assign(api, createApiMock());
  });

  it('loads order data, filters it, and opens the new order drawer', async () => {
    const user = userEvent.setup();
    const { default: App } = await import('../../src/App');

    render(<App />);

    await user.click(screen.getByTitle('Orders'));

    await waitFor(() => expect(screen.getByText('Order #501')).toBeInTheDocument());
    expect(screen.getByText('Order #502')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Search orders'), 'Bright');
    expect(screen.getByText('Order #501')).toBeInTheDocument();
    expect(screen.queryByText('Order #502')).not.toBeInTheDocument();

    await user.clear(screen.getByLabelText('Search orders'));
    fireEvent.change(screen.getByLabelText('Filter from date'), { target: { value: '2026-04-15' } });
    fireEvent.change(screen.getByLabelText('Filter to date'), { target: { value: '2026-04-15' } });
    expect(screen.getByText('Order #501')).toBeInTheDocument();
    expect(screen.queryByText('Order #502')).not.toBeInTheDocument();

    await user.click(screen.getByLabelText('Create new order'));
    await waitFor(() => expect(screen.getByLabelText('Save complete order')).toBeInTheDocument());
  }, 10000);

  it('edits an order and forwards invoice generation through the mocked services', async () => {
    const user = userEvent.setup();
    const { default: App } = await import('../../src/App');
    const { api } = await import('../../src/services/api');
    const { generateOrderPDF } = await import('../../src/lib/pdfService');

    render(<App />);

    await user.click(screen.getByTitle('Orders'));
    await waitFor(() => expect(screen.getByText('Order #501')).toBeInTheDocument());

    await user.click(screen.getByLabelText('Generate invoice for order 501'));
    await waitFor(() => expect(api.getOrderServices).toHaveBeenCalledWith(501));
    expect(generateOrderPDF).toHaveBeenCalled();

    await user.click(screen.getByLabelText('Edit order 501'));
    await waitFor(() => expect(screen.getByLabelText('Order design value')).toBeInTheDocument());
    await user.clear(screen.getByLabelText('Order design value'));
    await user.type(screen.getByLabelText('Order design value'), '999');
    await user.click(screen.getByLabelText('Save complete order'));

    await waitFor(() => expect(api.updateOrder).toHaveBeenCalled());
    expect(api.updateOrder).toHaveBeenCalledWith(
      501,
      expect.objectContaining({
        client_id: 101,
        design_value: 999,
      })
    );
  });
});
