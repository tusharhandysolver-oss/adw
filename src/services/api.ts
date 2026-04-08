import { Client, Order, OrderStatus, Payment, QuantityUnit, Service, User } from '../types';

const API_BASE = '/api';

export const api = {
  // Clients
  async getClients(): Promise<Client[]> {
    const res = await fetch(`${API_BASE}/clients`);
    return res.json();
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
  async getServices(): Promise<Service[]> {
    const res = await fetch(`${API_BASE}/services`);
    return res.json();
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
  async getOrders(shop_no?: number): Promise<Order[]> {
    const url = shop_no ? `${API_BASE}/orders?shop_no=${shop_no}` : `${API_BASE}/orders`;
    const res = await fetch(url);
    return res.json();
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

  // Payments
  async getPayments(): Promise<Payment[]> {
    const res = await fetch(`${API_BASE}/payments`);
    return res.json();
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

  // Dashboard
  async getDashboardStats(): Promise<any[]> {
    const res = await fetch(`${API_BASE}/dashboard/stats`);
    return res.json();
  },
  async getOverdueOrders(): Promise<Order[]> {
    const res = await fetch(`${API_BASE}/dashboard/overdue`);
    return res.json();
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
  async getOrderServices(orderId: number): Promise<any[]> {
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
