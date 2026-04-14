import { Client, Order, OrderStatus, OrderService, Payment, QuantityUnit, Service, User } from '../types';

// In production, if the API is hosted elsewhere, replace with that URL.
// Otherwise, '/api' assumes the API is hosted on the same domain.
const API_BASE = import.meta.env.VITE_API_URL || '/api';

export const api = {
  // Clients
  async getClients(search = '', page = 1, all = false): Promise<any> {
    const query = new URLSearchParams();
    if (search) query.set('search', search);
    if (all) query.set('all', 'true');
    if (!all) query.set('page', String(page));

    const res = await fetch(`${API_BASE}/clients?${query.toString()}`);
    const data = await res.json();
    return data.data ? data : { data: data, total: 0, page: 1, limit: 15, pages: 1 };
  },
  async addClient(client: Partial<Client>): Promise<{ id: number }> {
    const res = await fetch(`${API_BASE}/clients`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(client)
    });
    return res.json();
  },

  // Statuses
  async getStatuses(): Promise<OrderStatus[]> {
    const res = await fetch(`${API_BASE}/statuses`);
    return res.json();
  },

  // Units
  async getUnits(): Promise<QuantityUnit[]> {
    const res = await fetch(`${API_BASE}/units`);
    return res.json();
  },

  // Services (Items)
  async getServices(search = '', page = 1, all = false): Promise<any> {
    const query = new URLSearchParams();
    if (search) query.set('search', search);
    if (all) query.set('all', 'true');
    if (!all) query.set('page', String(page));

    const res = await fetch(`${API_BASE}/services?${query.toString()}`);
    const data = await res.json();
    return data.data ? data : { data: data, total: 0, page: 1, limit: 15, pages: 1 };
  },
  async addService(service: Partial<Service>): Promise<{ id: number }> {
    const res = await fetch(`${API_BASE}/services`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(service)
    });
    return res.json();
  },
  async updateService(id: number, updates: Partial<Service>): Promise<void> {
    await fetch(`${API_BASE}/services/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates)
    });
  },
  async deleteService(id: number): Promise<void> {
    await fetch(`${API_BASE}/services/${id}`, {
      method: 'DELETE'
    });
  },

  // Orders
  async getOrders(shop_no?: number, page = 1): Promise<any> {
    const url = shop_no ? `${API_BASE}/orders?shop_no=${shop_no}&page=${page}` : `${API_BASE}/orders?page=${page}`;
    const res = await fetch(url);
    const data = await res.json();
    return data.data ? data : { data: data, total: 0, page: 1, limit: 15, pages: 1 };
  },
  async getAllOrders(page = 1, all = false): Promise<any> {
    const url = all ? `${API_BASE}/orders/all?all=true` : `${API_BASE}/orders/all?page=${page}`;
    const res = await fetch(url);
    const data = await res.json();
    return data.data ? data : { data: data, total: data.length || 0, page: 1, limit: 15, pages: 1 };
  },
  async getOverallReport(page = 1, query = ''): Promise<any> {
    const url = `${API_BASE}/reports/overall?page=${page}${query}`;
    const res = await fetch(url);
    const data = await res.json();
    return data.data ? data : { data: data, total: 0, page: 1, limit: 15, pages: 1, statusCounts: [] };
  },
  async addOrder(order: Partial<Order>): Promise<{ id: number }> {
    const res = await fetch(`${API_BASE}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(order)
    });
    return res.json();
  },
  async updateOrder(id: number, updates: Partial<Order>): Promise<void> {
    await fetch(`${API_BASE}/orders/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates)
    });
  },
  async deleteOrder(id: number): Promise<void> {
    await fetch(`${API_BASE}/orders/${id}`, {
      method: 'DELETE'
    });
  },

  // Payments
  async getPayments(page = 1): Promise<any> {
    const res = await fetch(`${API_BASE}/payments?page=${page}`);
    const data = await res.json();
    return data.data ? data : { data: data, total: 0, page: 1, limit: 15, pages: 1 };
  },
  async getOrderPayments(orderId: number): Promise<Payment[]> {
    const res = await fetch(`${API_BASE}/orders/${orderId}/payments`);
    return res.json();
  },
  async addPayment(payment: Partial<Payment>): Promise<{ id: number }> {
    const res = await fetch(`${API_BASE}/payments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payment)
    });
    return res.json();
  },
  async updatePayment(id: number, updates: Partial<Payment>): Promise<void> {
    await fetch(`${API_BASE}/payments/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates)
    });
  },
  async deletePayment(id: number): Promise<void> {
    await fetch(`${API_BASE}/payments/${id}`, {
      method: 'DELETE'
    });
  },

  // Users
  async getUsers(): Promise<User[]> {
    const res = await fetch(`${API_BASE}/users`);
    return res.json();
  },
  async syncUser(user: { username: string; full_name: string }): Promise<void> {
    await fetch(`${API_BASE}/users/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(user)
    });
  },

  // Dashboard
  async getDashboardStats(): Promise<any[]> {
    const res = await fetch(`${API_BASE}/dashboard/stats`);
    return res.json();
  },
  async getOverdueOrders(page = 1): Promise<any> {
    const res = await fetch(`${API_BASE}/dashboard/overdue?page=${page}`);
    const data = await res.json();
    return data.data ? data : { data: data, total: 0, page: 1, limit: 15, pages: 1 };
  },
  async getDashboardSummary(): Promise<any> {
    const res = await fetch(`${API_BASE}/dashboard/summary`);
    return res.json();
  },
  async getTopClients(): Promise<any[]> {
    const res = await fetch(`${API_BASE}/dashboard/top-clients`);
    return res.json();
  },
  async getRevenueChartData(): Promise<any[]> {
    const res = await fetch(`${API_BASE}/dashboard/revenue-chart`);
    return res.json();
  },

  // Order Services (Breakdown)
  async getOrderServices(orderId: number): Promise<OrderService[]> {
    const res = await fetch(`${API_BASE}/orders/${orderId}/services`);
    return res.json();
  },
  async addOrderService(orderId: number, service: any): Promise<any> {
    const res = await fetch(`${API_BASE}/orders/${orderId}/services`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(service)
    });
    return res.json();
  },
  async deleteOrderService(id: number): Promise<void> {
    await fetch(`${API_BASE}/orders/services/${id}`, {
      method: 'DELETE'
    });
  }
};
