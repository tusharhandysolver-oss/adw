import { createClient } from '@supabase/supabase-js';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_SERVICE_ROLE_KEY || '';
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

const PAGE_LIMIT = 15;

const recalculateOrderTotals = async (orderId: number) => {
    const { data: serviceRows, error: serviceError } = await supabase.from('mii_orders_services').select('amount').eq('orders_id', orderId);
    if (serviceError) throw serviceError;
    const totalAmount = (serviceRows || []).reduce((sum: number, row: any) => sum + Number(row.amount || 0), 0);
    const { data: paymentRows, error: paymentError } = await supabase.from('mii_payments_received').select('amount').eq('order_id', orderId);
    if (paymentError) throw paymentError;
    const totalPaid = (paymentRows || []).reduce((sum: number, row: any) => sum + Number(row.amount || 0), 0);
    const balance = totalAmount - totalPaid;
    await supabase.from('mii_orders').update({ amount: totalAmount, advance: totalPaid, balance }).eq('id', orderId);
};

export default async (req: any, res: any) => {
  Object.entries(corsHeaders).forEach(([key, value]) => res.setHeader(key, value));
  if (req.method === 'OPTIONS') return res.status(200).end();

  const { pathname } = new URL(req.url || '', `http://${req.headers.host}`);
  const path = pathname.replace('/api', '');
  const query = req.query || {};
  const body = req.body || {};

  try {
    // --- CLIENTS ---
    if (path === '/clients' && req.method === 'GET') {
      const search = (query.search as string || '').trim();
      const isAll = req.query.all === 'true';
      const page = parseInt(req.query.page as string) || 1;
      const offset = (page - 1) * PAGE_LIMIT;
      let request = supabase.from('mii_clients').select('*', { count: 'exact' }).order('full_name', { ascending: true });
      if (search) request = request.or(`full_name.ilike.%${search}%,organisation.ilike.%${search}%,email.ilike.%${search}%,phone.ilike.%${search}%`);
      if (!isAll) request = request.range(offset, offset + PAGE_LIMIT - 1);
      const { data, error, count } = await request;
      if (error) throw error;
      return res.json({ data: data || [], total: count, page });
    }

    if (path === '/clients' && req.method === 'POST') {
      const payload = { full_name: body.full_name, phone: body.phone?.trim() || null, organisation: body.organisation?.trim() || null, email: body.email?.trim() || null };
      const { data, error } = await supabase.from('mii_clients').insert([payload]).select();
      if (error) return res.status(error.code === '23505' ? 409 : 400).json({ error: error.message });
      return res.json({ id: (data as any[])?.[0]?.id });
    }

    // --- STATUSES ---
    if (path === '/statuses' && req.method === 'GET') {
      const { data, error } = await supabase.from('mii_order_status').select('*').order('position');
      if (error) throw error;
      return res.json(data || []);
    }

    // --- SERVICES ---
    if (path === '/services' && req.method === 'GET') {
      const search = (query.search as string || '').trim();
      const isAll = req.query.all === 'true';
      const page = parseInt(req.query.page as string) || 1;
      const offset = (page - 1) * PAGE_LIMIT;
      let request = supabase.from('mii_services').select('*', { count: 'exact' }).order('name', { ascending: true });
      if (search) request = request.ilike('name', `%${search}%`);
      if (!isAll) request = request.range(offset, offset + PAGE_LIMIT - 1);
      const { data, error, count } = await request;
      if (error) throw error;
      return res.json({ data: data || [], total: count, page });
    }

    // --- ORDERS ---
    if (path === '/orders' && req.method === 'GET') {
      const page = parseInt(query.page as string) || 1;
      const offset = (page - 1) * PAGE_LIMIT;
      const buildBaseQuery = () => {
        let q = supabase.from('mii_orders').select('*');
        if (query.shop_no) q = q.eq('shop_no', Number(query.shop_no));
        if (query.search) q = q.or(`id.eq.${parseInt(query.search as string) || 0},client_full_name.ilike.%${query.search}%,client_phone.ilike.%${query.search}%`);
        return q;
      };
      const { data, error, count } = await buildBaseQuery()
        .select('*, client_data:mii_clients(id,full_name), status_data:mii_order_status(id,name,color)', { count: 'exact' })
        .order('order_date', { ascending: false })
        .range(offset, offset + PAGE_LIMIT - 1);
      if (error) throw error;
      return res.json({ data, total: count, page });
    }

    if (path === '/orders' && req.method === 'POST') {
      const balance = Number(body.amount || 0) - Number(body.advance || 0);
      const { data, error } = await supabase.from('mii_orders').insert([{ ...body, balance, client: body.client_id, overall_order_status: body.status_id }]).select();
      if (error) throw error;
      return res.json({ id: (data as any[])?.[0]?.id });
    }

    if (path.startsWith('/orders/') && req.method === 'PATCH') {
      const orderId = path.split('/')[2];
      const updates = { ...body };
      if (updates.client_id) { updates.client = updates.client_id; delete updates.client_id; }
      if (updates.status_id) { updates.overall_order_status = updates.status_id; delete updates.status_id; }
      const { error } = await supabase.from('mii_orders').update(updates).eq('id', Number(orderId));
      if (error) throw error;
      return res.json({ success: true });
    }

    if (path.startsWith('/orders/') && req.method === 'DELETE') {
      const orderId = path.split('/')[2];
      // Ensure order services and payments are deleted before the order itself
      await supabase.from('mii_orders_services').delete().eq('orders_id', Number(orderId));
      await supabase.from('mii_payments_received').delete().eq('order_id', Number(orderId));
      const { error } = await supabase.from('mii_orders').delete().eq('id', Number(orderId));
      if (error) throw error;
      return res.json({ success: true });
    }

    // --- PAYMENTS ---
    if (path === '/payments' && req.method === 'GET') {
      const page = parseInt(query.page as string) || 1;
      const offset = (page - 1) * PAGE_LIMIT;
      const { data, count, error } = await supabase.from('mii_payments_received').select('*, order_details:mii_orders(id, client_data:mii_clients(full_name, organisation))', { count: 'exact' }).order('date', { ascending: false }).range(offset, offset + PAGE_LIMIT - 1);
      if (error) throw error;
      return res.json({ data, total: count, page });
    }

    if (path === '/payments' && req.method === 'POST') {
      const { data, error } = await supabase.from('mii_payments_received').insert([body]).select();
      if (error) throw error;
      await recalculateOrderTotals(Number(body.order_id));
      return res.json({ id: (data as any[])?.[0]?.id });
    }

    // --- SUBSCRIPTION / PAYMENT VERIFICATION ---
    if (path === '/subscription/status' && req.method === 'GET') {
      const { data: sub } = await supabase.from('mii_subscription').select('*').eq('id', 1).single();
      if (sub) {
        const now = new Date();
        const dueDate = sub.due_date ? new Date(sub.due_date) : null;
        if (sub.is_active && dueDate && now > dueDate) {
          await supabase.from('mii_subscription').update({ is_active: false, updated_at: now.toISOString() }).eq('id', 1);
          await supabase.from('mii_subscription_logs').insert([{
            status_before: true, status_after: false, change_type: 'Automatic', performed_by: 'System', notes: 'Expired'
          }]);
          sub.is_active = false;
        }
        return res.json({ ...sub, is_actually_active: sub.is_active });
      }
      return res.json({ is_active: false, due_date: null });
    }

    if (path === '/subscription/logs' && req.method === 'GET') {
      const page = parseInt(query.page as string) || 1;
      const limit = 10;
      const offset = (page - 1) * limit;
      const { data, error, count } = await supabase
        .from('mii_subscription_logs')
        .select('*', { count: 'exact' })
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);
      if (error) throw error;
      return res.json({ data: data || [], total: count, page, pages: Math.ceil((count || 0) / limit) });
    }

    if (path === '/subscription/toggle' && req.method === 'POST') {
      const statusAfter = body.is_active === true;
      const performedBy = String(body.performed_by || 'Admin');
      const { data: prev } = await supabase.from('mii_subscription').select('is_active').eq('id', 1).single();
      const statusBefore = prev ? !!prev.is_active : false;
      const now = new Date();
      const dueDate = new Date();
      dueDate.setFullYear(now.getFullYear() + 1);
      
      const payload = {
        is_active: statusAfter,
        payment_date: statusAfter ? now.toISOString() : null,
        due_date: statusAfter ? dueDate.toISOString() : null,
        updated_at: now.toISOString()
      };
      
      await supabase.from('mii_subscription').upsert({ id: 1, ...payload });
      await supabase.from('mii_subscription_logs').insert([{
        status_before: statusBefore, status_after: statusAfter,
        change_type: 'Manual', performed_by: performedBy,
        notes: statusAfter ? 'Manual Activation' : 'Manual Deactivation'
      }]);
      return res.json(payload);
    }

    // --- USERS ---
    if (path === '/users/sync' && req.method === 'POST') {
      const { username, full_name } = body;
      const { data: existing } = await supabase.from('mii_users').select('*').eq('username', username).single();
      if (existing) {
        await supabase.from('mii_users').update({ full_name }).eq('username', username);
        return res.json({ success: true, id: existing.id });
      }
      const { data, error } = await supabase.from('mii_users').insert([{ username, full_name: full_name || username }]).select();
      if (error) throw error;
      return res.json({ success: true, id: (data as any[])?.[0]?.id });
    }

    // --- DASHBOARD ---
    if (path === '/dashboard/summary' && req.method === 'GET') {
      const [pay, ord, cli] = await Promise.all([
        supabase.from('mii_payments_received').select('amount'),
        supabase.from('mii_orders').select('balance'),
        supabase.from('mii_clients').select('id', { count: 'exact' })
      ]);
      return res.json({ 
        total_revenue: (pay.data || []).reduce((s, p) => s + Number(p.amount || 0), 0), 
        total_pending: (ord.data || []).reduce((s, o) => s + Number(o.balance || 0), 0), 
        total_orders: (ord.data || []).length, 
        total_clients: cli.count || 0 
      });
    }

    return res.status(404).json({ error: `Route ${path} not found` });
  } catch (err: any) {
    console.error('🔥 Server Error:', err);
    return res.status(500).json({ error: err.message });
  }
};