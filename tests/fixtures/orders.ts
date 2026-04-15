import type { Client, Order, OrderService, OrderStatus, Payment, QuantityUnit, Service, User } from '../../src/types';

export const orderStatuses: OrderStatus[] = [
  { id: 1, name: 'New', color: '#0ea5e9' },
  { id: 2, name: 'In Progress', color: '#f97316' },
  { id: 6, name: 'Completed', color: '#10b981' },
];

export const quantityUnits: QuantityUnit[] = [
  { id: 1, name: 'Sq Ft' },
  { id: 2, name: 'Pieces' },
];

export const services: Service[] = [
  {
    id: 11,
    created_at: '2026-04-01T00:00:00.000Z',
    updated_at: '2026-04-01T00:00:00.000Z',
    name: 'Flex Banner',
    rate: 120,
    unit: 1,
  },
  {
    id: 12,
    created_at: '2026-04-01T00:00:00.000Z',
    updated_at: '2026-04-01T00:00:00.000Z',
    name: 'Acrylic Board',
    rate: 800,
    unit: 2,
  },
];

export const users: User[] = [
  { id: 7, username: 'sana', full_name: 'Sana Manager', email: 'sana@example.com' },
];

export const clients: Client[] = [
  {
    id: 101,
    created_at: '2026-04-01T00:00:00.000Z',
    updated_at: '2026-04-01T00:00:00.000Z',
    full_name: 'Aisha Khan',
    organisation: 'Bright Ads',
    phone: '9000000001',
    email: 'aisha@brightads.test',
  },
  {
    id: 102,
    created_at: '2026-04-01T00:00:00.000Z',
    updated_at: '2026-04-01T00:00:00.000Z',
    full_name: 'Rahul Das',
    organisation: 'Metro Prints',
    phone: '9000000002',
    email: 'rahul@metroprints.test',
  },
];

export const orders: Order[] = [
  {
    id: 501,
    order_date: '2026-04-15T09:00:00.000Z',
    client_id: 101,
    amount: 1200,
    advance: 300,
    balance: 900,
    due_date: '2026-04-20T00:00:00.000Z',
    design_value: 250,
    status_id: 1,
    shop_no: 1,
    items: [],
    client: clients[0],
    status: orderStatuses[0],
  },
  {
    id: 502,
    order_date: '2026-03-01T09:00:00.000Z',
    client_id: 102,
    amount: 4000,
    advance: 1500,
    balance: 2500,
    due_date: '2026-03-09T00:00:00.000Z',
    design_value: 800,
    status_id: 2,
    shop_no: 1,
    items: [],
    client: clients[1],
    status: orderStatuses[1],
  },
];

export const overdueOrders: Order[] = [
  {
    ...orders[1],
    due_date: '2026-04-10T00:00:00.000Z',
  },
];

export const orderServicesByOrderId: Record<number, OrderService[]> = {
  501: [
    {
      id: 9001,
      created_at: '2026-04-15T09:00:00.000Z',
      orders_id: 501,
      services_id: 11,
      quantity: 10,
      rate: 120,
      quantity_unit: 1,
      description: 'Front fascia',
      amount: 1200,
      pricing_type: 1,
      service_name: 'Flex Banner',
      unit_name: 'Sq Ft',
    },
  ],
  502: [],
};

export const paymentsByOrderId: Record<number, Payment[]> = {
  501: [
    {
      id: 8001,
      created_at: '2026-04-15T10:00:00.000Z',
      order: 501,
      amount: 300,
      date: '2026-04-15T10:00:00.000Z',
      received_by: 7,
      received_by_name: 'Sana Manager',
      description: 'Advance',
    },
  ],
  502: [],
};
