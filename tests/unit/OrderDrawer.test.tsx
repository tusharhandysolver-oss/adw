import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { OrderDrawer } from '../../src/components/OrderDrawer';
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

vi.mock('../../src/services/api', async () => {
  const { createApiMock: factory } = await import('../fixtures/makeApiMock');
  return { api: factory() };
});

describe('OrderDrawer', () => {
  beforeEach(async () => {
    const { api } = await import('../../src/services/api');
    Object.assign(api, createApiMock());
  });

  it('blocks saving when no client is selected', async () => {
    const user = userEvent.setup();
    const onUpdate = vi.fn();

    render(
      <OrderDrawer
        mode="create"
        shop_no={1}
        onClose={vi.fn()}
        onUpdate={onUpdate}
        onUpdateOrder={vi.fn()}
      />
    );

    await user.click(screen.getByLabelText('Save complete order'));

    expect(onUpdate).toHaveBeenCalledWith('Please select a client.');
  });

  it('creates a quick client and selects it', async () => {
    const user = userEvent.setup();
    const onUpdate = vi.fn();
    const { api } = await import('../../src/services/api');

    render(
      <OrderDrawer
        mode="create"
        shop_no={1}
        onClose={vi.fn()}
        onUpdate={onUpdate}
        onUpdateOrder={vi.fn()}
      />
    );

    await waitFor(() => expect(api.getClients).toHaveBeenCalled());
    await user.click(screen.getByLabelText('Toggle quick add client'));
    await user.type(screen.getByLabelText('Quick client full name'), 'Neha Sharma');
    await user.type(screen.getByLabelText('Quick client phone'), '9000000003');
    await user.click(screen.getByLabelText('Save quick client'));

    expect(api.addClient).toHaveBeenCalledWith({
      full_name: 'Neha Sharma',
      phone: '9000000003',
      organisation: '',
      email: '',
    });
    expect(onUpdate).toHaveBeenCalledWith('Client created and selected');
  });

  it('saves a new order with draft services, payments, and recomputed totals', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onUpdate = vi.fn();
    const { api } = await import('../../src/services/api');
    const createdServices: Array<{ amount: number }> = [];
    const createdPayments: Array<{ amount: number }> = [];

    api.addOrderService.mockImplementation(async (_orderId: number, payload: { amount: number }) => {
      createdServices.push(payload);
      return { id: 9901 };
    });
    api.addPayment.mockImplementation(async (payload: { amount: number }) => {
      createdPayments.push(payload);
      return { id: 8801 };
    });
    api.getOrderServices.mockImplementation(async (orderId: number) => (orderId === 601 ? createdServices : []));
    api.getOrderPayments.mockImplementation(async (orderId: number) => (orderId === 601 ? createdPayments : []));

    render(
      <OrderDrawer
        mode="create"
        shop_no={1}
        onClose={onClose}
        onUpdate={onUpdate}
        onUpdateOrder={vi.fn()}
      />
    );

    await waitFor(() => expect(api.getClients).toHaveBeenCalled());

    await user.selectOptions(screen.getByLabelText('Select client'), '101');
    await user.selectOptions(screen.getByLabelText('Select order status'), '1');
    await user.clear(screen.getByLabelText('Order design value'));
    await user.type(screen.getByLabelText('Order design value'), '250');

    await user.selectOptions(screen.getByLabelText('Select service'), '11');
    await user.clear(screen.getByLabelText('Service quantity'));
    await user.type(screen.getByLabelText('Service quantity'), '2');
    fireEvent.change(screen.getByLabelText('Service amount'), { target: { value: '240' } });
    await user.click(screen.getByLabelText('Add service line'));

    await user.click(screen.getByLabelText('Add payment'));
    await user.selectOptions(screen.getByLabelText('Payment receiver'), '7');
    await user.clear(screen.getByLabelText('Payment amount'));
    await user.type(screen.getByLabelText('Payment amount'), '100');
    await user.type(screen.getByLabelText('Payment description'), 'Advance');
    await user.click(screen.getByLabelText('Save payment'));

    await user.click(screen.getByLabelText('Save complete order'));

    expect(api.addOrder).toHaveBeenCalledWith(
      expect.objectContaining({
        client_id: 101,
        status_id: 1,
        design_value: 250,
        shop_no: 1,
      })
    );
    expect(api.addOrderService).toHaveBeenCalledWith(
      601,
      expect.objectContaining({
        services_id: 11,
        quantity: 2,
        rate: 120,
        amount: 240,
      })
    );
    expect(api.addPayment).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        order_id: 601,
        amount: 100,
        received_by: 7,
      })
    );
    expect(api.updateOrder).toHaveBeenCalledWith(
      601,
      expect.objectContaining({
        amount: 240,
        advance: 100,
        balance: 140,
      })
    );
    expect(onUpdate).toHaveBeenCalledWith('Complete order saved successfully.');
    expect(onClose).toHaveBeenCalled();
  }, 10000);
});
