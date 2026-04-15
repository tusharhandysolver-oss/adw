import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { OrderTable } from '../../src/components/OrderTable';
import { orders, clients, orderStatuses } from '../fixtures/orders';

describe('OrderTable', () => {
  it('shows the empty state when there are no orders', () => {
    render(
      <OrderTable
        orders={[]}
        clients={clients}
        statuses={orderStatuses}
        onEdit={vi.fn()}
        onCreate={vi.fn()}
        onDownload={vi.fn()}
        onSuccess={vi.fn()}
        shop_no={1}
      />
    );

    expect(screen.getByText('No orders found')).toBeInTheDocument();
  });

  it('renders key order details and forwards row actions', async () => {
    const user = userEvent.setup();
    const onEdit = vi.fn();
    const onDownload = vi.fn();

    render(
      <OrderTable
        orders={[orders[0]]}
        clients={clients}
        statuses={orderStatuses}
        onEdit={onEdit}
        onCreate={vi.fn()}
        onDownload={onDownload}
        onSuccess={vi.fn()}
        shop_no={1}
      />
    );

    expect(screen.getByText('Order #501')).toBeInTheDocument();
    expect(screen.getByText('Bright Ads')).toBeInTheDocument();
    expect(screen.getByText('New')).toBeInTheDocument();

    await user.click(screen.getByLabelText('Generate invoice for order 501'));
    await user.click(screen.getByLabelText('Edit order 501'));

    expect(onDownload).toHaveBeenCalledWith(orders[0]);
    expect(onEdit).toHaveBeenCalledWith(orders[0]);
  });
});
