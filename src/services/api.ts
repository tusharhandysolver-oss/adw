import { supabase } from '../lib/supabase';
import { Client, Order, OrderStatus, OrderService, Payment, QuantityUnit, Service, User } from '../types';

const PAGE_LIMIT = 15;

/**
 * Auto-heal wrapper for any DB insert.
 * If Postgres returns 23505 (duplicate key / sequence desync), it calls the
 * reset_all_sequences() RPC to re-sync every SERIAL sequence to MAX(id),
 * then retries the insert exactly once.  This means the app self-heals
 * without any manual SQL intervention.
 */
const withSequenceRetry = async <T>(fn: () => Promise<T>): Promise<T> => {
  try {
    return await fn();
  } catch (err: any) {
    if (err?.code === '23505') {
      // Sequence is behind the actual max id — reset all and retry once
      const { error: rpcErr } = await supabase.rpc('reset_all_sequences');
      if (rpcErr) {
        // RPC not yet created — surface a helpful message instead of swallowing
        console.error('reset_all_sequences RPC failed (run supabase_sequence_fix.sql once):', rpcErr);
      }
      return await fn(); // retry
    }
    throw err;
  }
};

const recalculateOrderTotals = async (orderId: number) => {
  const { data: sRows } = await supabase.from('mii_orders_services').select('amount').eq('orders_id', orderId);
  const totalAmount = (sRows || []).reduce((sum: number, row: any) => sum + Number(row.amount || 0), 0);
  const { data: pRows } = await supabase.from('mii_payments_received').select('amount').eq('order_id', orderId);
  const totalPaid = (pRows || []).reduce((sum: number, row: any) => sum + Number(row.amount || 0), 0);
  await supabase.from('mii_orders').update({
    amount: totalAmount,
    advance: totalPaid,
    balance: totalAmount - totalPaid
  }).eq('id', orderId);
};

const normalizeOrderServiceEntry = async (sId: number, qUnit: number | null, pType: number, qty: number, rate: number, amt: number) => {
  const { data: master } = await supabase.from('mii_services').select('rate, unit').eq('id', sId).single();
  let fRate = Number(rate || 0);
  let fAmt = Number(amt || 0);
  if (qUnit && !master?.unit) await supabase.from('mii_services').update({ unit: qUnit }).eq('id', sId);
  if (pType === 1) {
    fAmt = Math.round(fRate * qty * 100) / 100;
  } else if (pType === 2 && !fRate && fAmt && qty > 0) {
    fRate = Math.round((fAmt / qty) * 100) / 100;
  }
  if (fRate && !master?.rate) await supabase.from('mii_services').update({ rate: fRate }).eq('id', sId);
  return { finalRate: Math.max(0, fRate), finalAmount: Math.max(0, fAmt) };
};

export const api = {
  // Clients
  async getClients(search = '', page = 1, all = false): Promise<any> {
    let q = supabase.from('mii_clients').select('*', { count: 'exact' }).order('id', { ascending: false });
    if (search) q = q.or(`full_name.ilike.%${search}%,organisation.ilike.%${search}%,email.ilike.%${search}%,phone.ilike.%${search}%`);
    if (!all) {
      const offset = (page - 1) * PAGE_LIMIT;
      q = q.range(offset, offset + PAGE_LIMIT - 1);
    }
    const { data, error, count } = await q;
    if (error) throw error;
    return { data: data || [], total: count, page, pages: all ? 1 : Math.ceil((count || 0) / PAGE_LIMIT) };
  },
  async addClient(client: Partial<Client>): Promise<{ id: number }> {
    const payload = {
      full_name: client.full_name,
      phone: (client.phone as any)?.trim() || null,
      organisation: (client.organisation as any)?.trim() || null,
      email: (client.email as any)?.trim() || null
    };
    return withSequenceRetry(async () => {
      const { data, error } = await supabase.from('mii_clients').insert([payload]).select();
      if (error) throw error;
      return { id: (data as any[])?.[0]?.id };
    });
  },

  // Statuses
  async getStatuses(): Promise<OrderStatus[]> {
    const { data, error } = await supabase.from('mii_order_status').select('*').order('position');
    if (error) throw error;
    return data || [];
  },

  // Units
  async getUnits(): Promise<QuantityUnit[]> {
    const { data, error } = await supabase.from('mii_quantity_unit').select('*').order('name');
    if (error) console.error('Error fetching units:', error);
    return data || [
      { id: 1, name: 'pcs' },
      { id: 2, name: 'sqft' },
      { id: 3, name: 'mtr' },
      { id: 4, name: 'kg' },
      { id: 5, name: 'set' },
    ];
  },

  // Services
  async getServices(search = '', page = 1, all = false): Promise<any> {
    let q = supabase.from('mii_services').select('*', { count: 'exact' }).order('name', { ascending: true });
    if (search) q = q.ilike('name', `%${search}%`);
    if (!all) {
      const offset = (page - 1) * PAGE_LIMIT;
      q = q.range(offset, offset + PAGE_LIMIT - 1);
    }
    const { data, error, count } = await q;
    if (error) throw error;
    return { data: data || [], total: count, page, pages: all ? 1 : Math.ceil((count || 0) / PAGE_LIMIT) };
  },
  async addService(service: Partial<Service>): Promise<{ id: number }> {
    const { data, error } = await supabase.from('mii_services').insert([service]).select();
    if (error) throw error;
    return { id: (data as any[])?.[0]?.id };
  },
  async updateService(id: number, updates: Partial<Service>): Promise<void> {
    const { error } = await supabase.from('mii_services').update(updates).eq('id', id);
    if (error) throw error;
  },
  async deleteService(id: number): Promise<void> {
    const { error } = await supabase.from('mii_services').delete().eq('id', id);
    if (error) throw error;
  },

  // Orders
  async getOrders(shop_no?: number, page = 1, search = '', statusFilter: number[] = []): Promise<any> {
    const offset = (page - 1) * PAGE_LIMIT;

    let q = supabase.from('mii_orders')
      .select(`*, client_data:mii_clients!client(id,full_name,organisation,phone,email), status_data:mii_order_status!overall_order_status(id,name,color)`, { count: 'exact' });

    if (shop_no) q = q.eq('shop_no', shop_no);
    if (search) {
      // Phase 1: find matching client IDs from mii_clients table
      const { data: matchingClients } = await supabase
        .from('mii_clients')
        .select('id')
        .or(`full_name.ilike.%${search}%,organisation.ilike.%${search}%,phone.ilike.%${search}%`);

      const clientIds = (matchingClients || []).map((c: any) => c.id);

      // Phase 2: OR across main table denormalized columns + matched client FK
      const orParts: string[] = [
        `client_full_name.ilike.%${search}%`,
        `client_phone.ilike.%${search}%`,
      ];
      const searchNum = parseInt(search);
      if (!isNaN(searchNum) && searchNum > 0) orParts.unshift(`id.eq.${searchNum}`);
      if (clientIds.length > 0) orParts.push(`client.in.(${clientIds.join(',')})`);

      q = q.or(orParts.join(','));
    }
    if (statusFilter.length > 0) {
      q = q.in('overall_order_status', statusFilter);
    }
    q = q.order('id', { ascending: false }).range(offset, offset + PAGE_LIMIT - 1);
    const { data, error, count } = await q;
    if (error) throw error;
    return { data: data || [], total: count, page, pages: Math.ceil((count || 0) / PAGE_LIMIT) };
  },
  async getAllOrders(page = 1, all = false): Promise<any> {
    let q = supabase.from('mii_orders')
      .select('*, client_data:mii_clients!client(id,full_name,organisation,phone,email), status_data:mii_order_status!overall_order_status(id,name,color)', { count: 'exact' })
      .order('id', { ascending: false });
    if (!all) {
      const offset = (page - 1) * PAGE_LIMIT;
      q = q.range(offset, offset + PAGE_LIMIT - 1);
    }
    const { data, error, count } = await q;
    if (error) throw error;
    return { data: data || [], total: count, page, pages: all ? 1 : Math.ceil((count || 0) / PAGE_LIMIT) };
  },
  async getOverallReport(page = 1, queryStr = ''): Promise<any> {
    const params = new URLSearchParams(queryStr.startsWith('&') ? queryStr.slice(1) : queryStr);
    const offset = (page - 1) * PAGE_LIMIT;
    let q = supabase.from('mii_orders')
      .select('*, client_data:mii_clients!client(id,full_name,organisation,phone,email), status_data:mii_order_status!overall_order_status(id,name,color)', { count: 'exact' })
      .order('id', { ascending: false })
      .range(offset, offset + PAGE_LIMIT - 1);
    if (params.get('status_id')) q = q.eq('overall_order_status', params.get('status_id')!);
    if (params.get('search')) {
      const s = params.get('search')!;
      q = q.or(`id.eq.${parseInt(s) || 0},client_full_name.ilike.%${s}%,client_phone.ilike.%${s}%,client_data.full_name.ilike.%${s}%,client_data.organisation.ilike.%${s}%`);
    }
    const { data, error, count } = await q;
    if (error) throw error;
    return { data: data || [], total: count, page, pages: Math.ceil((count || 0) / PAGE_LIMIT), statusCounts: [] };
  },
  async addOrder(order: Partial<Order>): Promise<{ id: number }> {
    // Strip every field that must not reach the INSERT:
    // id (let the sequence assign it), relation aliases, UI-only fields
    const {
      id: _id, client_id, status_id, items,
      client, status, assigned_user,
      client_data, status_data,
      ...rest
    } = order as any;
    const balance = Number(rest.amount || 0) - Number(rest.advance || 0);
    const payload = {
      ...rest,
      balance,
      client: client_id,
      overall_order_status: status_id
    };
    return withSequenceRetry(async () => {
      const { data, error } = await supabase.from('mii_orders').insert([payload]).select();
      if (error) throw error;
      const newId = (data as any[])?.[0]?.id;
      if (!newId) throw new Error('Insert succeeded but returned no id');
      return { id: newId };
    });
  },
  async updateOrder(id: number, updates: Partial<Order>): Promise<void> {
    const payload: any = { ...updates };
    if (payload.client_id) { payload.client = payload.client_id; delete payload.client_id; }
    if (payload.status_id) { payload.overall_order_status = payload.status_id; delete payload.status_id; }
    const { error } = await supabase.from('mii_orders').update(payload).eq('id', id);
    if (error) throw error;
  },
  async deleteOrder(id: number): Promise<void> {
    // Delete relations first to satisfy foreign key constraints
    await supabase.from('mii_orders_services').delete().eq('orders_id', id);
    await supabase.from('mii_payments_received').delete().eq('order_id', id);
    // Finally delete the order
    await supabase.from('mii_orders').delete().eq('id', id);
  },

  // Payments
  async getPayments(page = 1): Promise<any> {
    const offset = (page - 1) * PAGE_LIMIT;
    const { data, count, error } = await supabase.from('mii_payments_received')
      .select('*, order_details:mii_orders(id, client_data:mii_clients!client(full_name, organisation, phone)), receiver:mii_users!received_by(full_name)', { count: 'exact' })
      .order('id', { ascending: false })
      .range(offset, offset + PAGE_LIMIT - 1);
    if (error) throw error;
    const mapped = (data || []).map((p: any) => ({ ...p, received_by_name: p.receiver?.full_name || 'System', client: p.order_details?.client_data }));
    return { data: mapped, total: count, page, pages: Math.ceil((count || 0) / PAGE_LIMIT) };
  },
  async getOrderPayments(orderId: number): Promise<Payment[]> {
    const { data, error } = await supabase.from('mii_payments_received')
      .select('*, receiver:mii_users!received_by(full_name)')
      .eq('order_id', orderId)
      .order('id', { ascending: false });
    if (error) throw error;
    return (data || []).map((p: any) => ({ ...p, received_by_name: p.receiver?.full_name || 'System' }));
  },
  async addPayment(payment: Partial<Payment>): Promise<{ id: number }> {
    const { id: _id, received_by_name, ...clean } = payment as any;
    const result = await withSequenceRetry(async () => {
      const { data, error } = await supabase.from('mii_payments_received').insert([clean]).select();
      if (error) throw error;
      return { id: (data as any[])?.[0]?.id };
    });
    await recalculateOrderTotals(Number(clean.order_id));
    return result;
  },
  async updatePayment(id: number, updates: Partial<Payment>): Promise<void> {
    const { error } = await supabase.from('mii_payments_received').update(updates).eq('id', id);
    if (error) throw error;
  },
  async deletePayment(id: number): Promise<void> {
    const { data: pmt } = await supabase.from('mii_payments_received').select('order_id').eq('id', id).single();
    const { error } = await supabase.from('mii_payments_received').delete().eq('id', id);
    if (error) throw error;
    if ((pmt as any)?.order_id) await recalculateOrderTotals(Number((pmt as any).order_id));
  },

  // Users
  async getUsers(): Promise<User[]> {
    const { data, error } = await supabase.from('mii_users').select('*');
    if (error) throw error;
    return data || [];
  },
  async syncUser(user: { username: string; full_name: string }): Promise<void> {
    const { username, full_name } = user;
    const { data: existing, error: selectError } = await supabase.from('mii_users').select('id').eq('username', username).maybeSingle();
    
    if (selectError) {
      console.error('❌ syncUser select error:', selectError);
      return;
    }

    if (existing) {
      const { error: updateError } = await supabase.from('mii_users').update({ full_name }).eq('username', username);
      if (updateError) console.error('❌ syncUser update error:', updateError);
    } else {
      const { error: insertError } = await supabase.from('mii_users').insert([{ username, full_name: full_name || 'New User' }]);
      if (insertError) console.error('❌ syncUser insert error:', insertError);
    }
  },

  // Shop stats
  async getShopStats(shop_no: number): Promise<{ totalBilled: number; totalAdvance: number; totalBalance: number }> {
    const { data } = await supabase.from('mii_orders').select('amount, advance, balance').eq('shop_no', shop_no);
    const rows = data || [];
    return {
      totalBilled: rows.reduce((s: number, r: any) => s + Number(r.amount || 0), 0),
      totalAdvance: rows.reduce((s: number, r: any) => s + Number(r.advance || 0), 0),
      totalBalance: rows.reduce((s: number, r: any) => s + Number(r.balance || 0), 0),
    };
  },

  // Dashboard
  async getDashboardStats(): Promise<any[]> {
    return [];
  },
  async getOverdueOrders(page = 1, shop_no?: number): Promise<any> {
    const today = new Date().toISOString().split('T')[0];
    let q = supabase.from('mii_orders')
      .select('*, client_data:mii_clients!client(id,full_name,organisation,phone), status_data:mii_order_status!overall_order_status(id,name,color)')
      .lt('due_date', today)
      .not('overall_order_status', 'eq', 6);
    
    if (shop_no) q = q.eq('shop_no', shop_no);
    
    const { data, error } = await q.limit(10);
    if (error) throw error;
    const overdue = (data || []).map((o: any) => ({ ...o, client: o.client_data, status: o.status_data }));
    return { data: overdue };
  },
  async getDashboardSummary(shop_no?: number): Promise<any> {
    let pQuery = supabase.from('mii_payments_received').select('amount, order_ref:mii_orders!inner(shop_no)');
    let oQuery = supabase.from('mii_orders').select('balance, shop_no');
    
    if (shop_no) {
      pQuery = pQuery.eq('mii_orders.shop_no', shop_no);
      oQuery = oQuery.eq('shop_no', shop_no);
    }

    const [{ data: p }, { data: o }, { count }] = await Promise.all([
      pQuery,
      oQuery,
      supabase.from('mii_clients').select('id', { count: 'exact', head: true })
    ]);

    return {
      total_revenue: (p || []).reduce((sum: number, item: any) => sum + Number(item.amount || 0), 0),
      total_pending: (o || []).reduce((sum: number, item: any) => sum + Number(item.balance || 0), 0),
      total_orders: (o || []).length,
      total_clients: count || 0
    };
  },
  async getTopClients(shop_no?: number): Promise<any[]> {
    const { data: clients } = await supabase.from('mii_clients').select('id,full_name,organisation');
    let oQuery = supabase.from('mii_orders').select('client,amount,shop_no');
    if (shop_no) oQuery = oQuery.eq('shop_no', shop_no);
    const { data: orders } = await oQuery;

    const clientMap: Record<string, any> = {};
    (clients || []).forEach((c: any) => { clientMap[c.id] = { ...c, order_count: 0, total_spent: 0 }; });
    (orders || []).forEach((o: any) => {
      if (clientMap[o.client]) {
        clientMap[o.client].order_count += 1;
        clientMap[o.client].total_spent += Number(o.amount || 0);
      }
    });
    return Object.values(clientMap)
      .filter((c: any) => c.order_count > 0)
      .sort((a: any, b: any) => b.total_spent - a.total_spent)
      .slice(0, 5);
  },
  async getRevenueChartData(): Promise<any[]> {
    const { data } = await supabase.from('mii_payments_received')
      .select('amount, date')
      .order('date', { ascending: true });
    const monthMap: Record<string, number> = {};
    (data || []).forEach((p: any) => {
      const month = p.date?.substring(0, 7);
      if (month) monthMap[month] = (monthMap[month] || 0) + Number(p.amount || 0);
    });
    return Object.entries(monthMap).map(([month, revenue]) => ({ month, revenue }));
  },
  async getShopComparisonData(): Promise<any[]> {
    const { data, error } = await supabase.from('mii_orders').select('amount, design_value, shop_no');
    if (error) throw error;
    
    const comparisonMap: Record<string, any> = {
      'Shop 1': { name: 'Shop 1', amount: 0, designValue: 0 },
      'Emerald Plaza': { name: 'Emerald Plaza', amount: 0, designValue: 0 }
    };

    (data || []).forEach((order: any) => {
      const name = order.shop_no === 2 ? 'Emerald Plaza' : 'Shop 1';
      comparisonMap[name].amount += Number(order.amount || 0);
      comparisonMap[name].designValue += Number(order.design_value || 0);
    });
    
    return Object.values(comparisonMap);
  },

  // Subscription
  async getSubscriptionStatus(): Promise<any> {
    const { data: sub, error } = await supabase.from('mii_subscription').select('*').eq('id', 1).single();
    if (error && error.code !== 'PGRST116') throw error;
    if (!sub) return { is_active: false, is_actually_active: false, due_date: null };
    const now = new Date();
    const dueDate = sub.due_date ? new Date(sub.due_date) : null;
    // Auto-expire if due date passed
    if (sub.is_active && dueDate && now > dueDate) {
      await supabase.from('mii_subscription').update({ is_active: false, updated_at: now.toISOString() }).eq('id', 1);
      await supabase.from('mii_subscription_logs').insert([{
        status_before: true, status_after: false, change_type: 'Automatic', performed_by: 'System', notes: 'Expired'
      }]);
      return { ...sub, is_active: false, is_actually_active: false };
    }
    return { ...sub, is_actually_active: sub.is_active };
  },
  async toggleSubscription(isActive: boolean, performedBy: string): Promise<any> {
    const { data: prev } = await supabase.from('mii_subscription').select('is_active').eq('id', 1).single();
    const statusBefore = prev ? !!prev.is_active : false;
    const now = new Date();
    const dueDate = new Date();
    dueDate.setFullYear(now.getFullYear() + 1);
    const payload = {
      is_active: isActive,
      payment_date: isActive ? now.toISOString() : null,
      due_date: isActive ? dueDate.toISOString() : null,
      updated_at: now.toISOString()
    };
    const { error } = await supabase.from('mii_subscription').upsert({ id: 1, ...payload });
    if (error) throw error;
    await supabase.from('mii_subscription_logs').insert([{
      status_before: statusBefore, status_after: isActive,
      change_type: 'Manual', performed_by: performedBy,
      notes: isActive ? 'Manual Activation' : 'Manual Deactivation'
    }]);
    return payload;
  },
  async getSubscriptionLogs(page = 1): Promise<any> {
    const limit = 10;
    const offset = (page - 1) * limit;
    const { data, error, count } = await supabase
      .from('mii_subscription_logs')
      .select('*', { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);
    if (error) throw error;
    return { data: data || [], total: count, page, pages: Math.ceil((count || 0) / limit) };
  },

  // Order Services
  async getOrderServices(orderId: number): Promise<OrderService[]> {
    const { data, error } = await supabase.from('mii_orders_services')
      .select('*, service_details:mii_services!services_id(name, unit_master:mii_quantity_unit!unit(name)), unit_details:mii_quantity_unit!quantity_unit(name)')
      .eq('orders_id', orderId);
    if (error) throw error;

    // Map data to include service_name and unit_name for PDF generation and UI consistency
    return (data || []).map((os: any) => ({
      ...os,
      service_name: os.service_details?.name || os.service_name || 'Item',
      unit_name: os.unit_details?.name || os.service_details?.unit_master?.name || os.unit_name || '-',
      item: os.service_details?.name || os.service_name || 'Item',
      unit: os.unit_details?.name || os.service_details?.unit_master?.name || os.unit_name || '-'
    }));
  },
  async addOrderService(orderId: number, service: any): Promise<{ id: number }> {
    const { id: _id, team_member, design_value, service_name, unit_name,
            service_details, unit_details, item, unit, ...clean } = service;
    const result = await withSequenceRetry(async () => {
      const { data, error } = await supabase.from('mii_orders_services').insert([{ ...clean, orders_id: orderId }]).select();
      if (error) throw error;
      return { id: (data as any[])?.[0]?.id };
    });
    await recalculateOrderTotals(orderId);
    return result;
  },
  async updateOrderService(id: number, updates: any): Promise<void> {
    const { team_member, design_value, service_name, unit_name, ...clean } = updates;
    const { error } = await supabase.from('mii_orders_services').update(clean).eq('id', id);
    if (error) throw error;
  },
  async getServiceLastRate(servicesId: number): Promise<number | null> {
    const { data } = await supabase.from('mii_orders_services')
      .select('rate')
      .eq('services_id', servicesId)
      .order('created_at', { ascending: false })
      .limit(1);
    return data?.[0]?.rate ?? null;
  },
  async deleteOrderService(id: number): Promise<void> {
    const { error } = await supabase.from('mii_orders_services').delete().eq('id', id);
    if (error) throw error;
  }
};
