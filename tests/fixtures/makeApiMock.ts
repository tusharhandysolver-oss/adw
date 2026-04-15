import { vi } from 'vitest';
import { clients, orderServicesByOrderId, orders, orderStatuses, overdueOrders, paymentsByOrderId, quantityUnits, services, users } from './orders';

export function createApiMock() {
  const allPayments = Object.values(paymentsByOrderId).flat();

  return {
    getOrders: vi.fn(async () => ({ data: orders, total: orders.length, page: 1, pages: 1 })),
    getClients: vi.fn(async () => ({ data: clients, total: clients.length, page: 1, pages: 1 })),
    getStatuses: vi.fn(async () => orderStatuses),
    getPayments: vi.fn(async () => ({ data: allPayments, total: allPayments.length, page: 1, pages: 1 })),
    getOverdueOrders: vi.fn(async () => ({ data: overdueOrders, total: overdueOrders.length, page: 1, pages: 1 })),
    getDashboardStats: vi.fn(async () => []),
    getDashboardSummary: vi.fn(async () => ({ total_revenue: 0, total_pending: 0, total_orders: 0, total_clients: 0 })),
    getTopClients: vi.fn(async () => []),
    getRevenueChartData: vi.fn(async () => []),
    getOrderServices: vi.fn(async (orderId: number) => orderServicesByOrderId[orderId] || []),
    getOrderPayments: vi.fn(async (orderId: number) => paymentsByOrderId[orderId] || []),
    getServices: vi.fn(async () => ({ data: services, total: services.length, page: 1, pages: 1 })),
    getUnits: vi.fn(async () => quantityUnits),
    getUsers: vi.fn(async () => users),
    addOrder: vi.fn(async () => ({ id: 601 })),
    updateOrder: vi.fn(async () => undefined),
    addOrderService: vi.fn(async () => ({ id: 9901 })),
    deleteOrderService: vi.fn(async () => undefined),
    addPayment: vi.fn(async () => ({ id: 8801 })),
    updatePayment: vi.fn(async () => undefined),
    deletePayment: vi.fn(async () => undefined),
    addClient: vi.fn(async () => ({ id: 103 })),
    addService: vi.fn(async () => ({ id: 13 })),
    syncUser: vi.fn(async () => undefined),
  };
}
