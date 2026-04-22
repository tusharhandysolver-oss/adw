import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_SERVICE_ROLE_KEY || '';

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error("❌ CRITICAL: Supabase credentials missing. Check your .env file.");
}

const supabase = createClient(SUPABASE_URL || 'https://placeholder.supabase.co', SUPABASE_SERVICE_ROLE_KEY || 'placeholder');

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.warn("⚠️ Supabase credentials missing in environment variables.");
}

const PAGE_LIMIT = 15;

const recalculateOrderTotals = async (orderId: number) => {
  const { data: sRows } = await supabase.from('mii_orders_services').select('amount').eq('orders_id', orderId);
  const totalAmount = (sRows || []).reduce((sum, row) => sum + Number(row.amount || 0), 0);
  const { data: pRows } = await supabase.from('mii_payments_received').select('amount').eq('order_id', orderId);
  const totalPaid = (pRows || []).reduce((sum, row) => sum + Number(row.amount || 0), 0);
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
  if (qUnit && qUnit > 0 && !master?.unit) await supabase.from('mii_services').update({ unit: qUnit }).eq('id', sId);
  if (pType === 1) {
    if (!fRate && master?.rate) fRate = Number(master.rate || 0);
    fAmt = Math.round(fRate * qty * 100) / 100;
  } else if (pType === 2 && !fRate && fAmt && qty > 0) {
    fRate = Math.round((fAmt / qty) * 100) / 100;
  }
  if (fRate > 0 && !master?.rate) await supabase.from('mii_services').update({ rate: fRate }).eq('id', sId);
  return { finalRate: Math.max(0, fRate), finalAmount: Math.max(0, fAmt) };
};

export default async (req: any, res: any) => {
  Object.entries(corsHeaders).forEach(([key, value]) => res.setHeader(key, value));
  if (req.method === 'OPTIONS') return res.status(200).end();

  const url = new URL(req.url || '', `http://${req.headers.host}`);
  const path = url.pathname.replace('/api', '');
  const query = req.query || Object.fromEntries(url.searchParams);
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
      return res.status(200).json({ data: data || [], total: count, page });
    }

    if (path === '/clients' && req.method === 'POST') {
      const payload = { 
        full_name: body.full_name, 
        phone: body.phone?.trim() || null, 
        organisation: body.organisation?.trim() || null, 
        email: body.email?.trim() || null 
      };
      const { data, error } = await supabase.from('mii_clients').insert([payload]).select();
      if (error) return res.status(error.code === '23505' ? 409 : 400).json({ error: error.message });
      return res.status(200).json({ id: (data as any[])?.[0]?.id });
    }

    // --- STATUSES ---
    if (path === '/statuses' && req.method === 'GET') {
      const { data, error } = await supabase.from('mii_order_status').select('*').order('position');
      if (error) throw error;
      return res.status(200).json(data || []);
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
      return res.status(200).json({ data: data || [], total: count, page });
    }

    // --- ORDERS ---
    if (path === '/orders' && req.method === 'GET') {
      const page = parseInt(query.page as string) || 1;
      const offset = (page - 1) * PAGE_LIMIT;
      const buildBaseQuery = () => {
        let base = supabase.from('mii_orders').select('*');
        if (query.shop_no) base = base.eq('shop_no', Number(query.shop_no));
        if (query.search) base = base.or(`id.eq.${parseInt(query.search as string) || 0},client_full_name.ilike.%${query.search}%,client_phone.ilike.%${query.search}%`);
        return base;
      };
      const { data, error, count } = await buildBaseQuery().select('*, client_data:mii_clients!client(id,full_name,organisation,phone), status_data:mii_order_status!overall_order_status(id,name,color)', { count: 'exact' }).order('order_date', { ascending: false }).range(offset, offset + PAGE_LIMIT - 1);
      if (error) throw error;
      return res.status(200).json({ data, total: count, page });
    }

    if (path === '/orders' && req.method === 'POST') {
      const balance = Number(body.amount || 0) - Number(body.advance || 0);
      const { data, error } = await supabase.from('mii_orders').insert([{ ...body, balance, client: body.client_id, overall_order_status: body.status_id }]).select();
      if (error) throw error;
      return res.status(200).json({ id: (data as any[])?.[0]?.id });
    }

    if (path.startsWith('/orders/') && req.method === 'PATCH') {
      const orderId = path.split('/')[2];
      const updates = { ...body };
      if (updates.client_id) { updates.client = updates.client_id; delete updates.client_id; }
      if (updates.status_id) { updates.overall_order_status = updates.status_id; delete updates.status_id; }
      const { error } = await supabase.from('mii_orders').update(updates).eq('id', Number(orderId));
      if (error) throw error;
      return res.status(200).json({ success: true });
    }

    if (path.startsWith('/orders/') && req.method === 'DELETE') {
      const orderId = path.split('/')[2];
      await Promise.all([
        supabase.from('mii_orders_services').delete().eq('orders_id', Number(orderId)),
        supabase.from('mii_payments_received').delete().eq('order_id', Number(orderId)),
        supabase.from('mii_orders').delete().eq('id', Number(orderId))
      ]);
      return res.status(200).json({ success: true });
    }

    // --- ORDER SERVICES ---
    if (path.match(/\/orders\/\d+\/services/) && req.method === 'POST') {
      const orderId = path.split('/')[2];
      const { finalRate, finalAmount } = await normalizeOrderServiceEntry(
        body.services_id, body.quantity_unit, body.pricing_type, body.quantity, body.rate, body.amount
      );
      const { data, error } = await supabase.from('mii_orders_services').insert([{
        ...body, orders_id: Number(orderId), rate: finalRate, amount: finalAmount
      }]).select();
      if (error) throw error;
      await recalculateOrderTotals(orderId);
      return res.status(200).json({ id: (data as any[])?.[0]?.id });
    }

    // --- PAYMENTS ---
    if (path === '/payments' && req.method === 'GET') {
      const page = parseInt(query.page as string) || 1;
      const offset = (page - 1) * PAGE_LIMIT;
      const { data, count, error } = await supabase.from('mii_payments_received').select('*, order_details:mii_orders(id, client_data:mii_clients!client(full_name, organisation, phone)), receiver:mii_users!received_by(username)', { count: 'exact' }).order('date', { ascending: false }).range(offset, offset + PAGE_LIMIT - 1);
      if (error) throw error;
      const mapped = (data || []).map((p: any) => ({ ...p, received_by_name: p.receiver?.username || 'System', client: p.order_details?.client_data }));
      return res.status(200).json({ data: mapped, total: count, page });
    }

    if (path === '/payments' && req.method === 'POST') {
      const { data, error } = await supabase.from('mii_payments_received').insert([body]).select();
      if (error) throw error;
      await recalculateOrderTotals(Number(body.order_id));
      return res.status(200).json({ id: (data as any[])?.[0]?.id });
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
        return res.status(200).json({ ...sub, is_actually_active: sub.is_active });
      }
      return res.status(200).json({ is_active: false, due_date: null });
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
      return res.status(200).json({ data: data || [], total: count, page, pages: Math.ceil((count || 0) / limit) });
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
      
      const { error: upsertErr } = await supabase.from('mii_subscription').upsert({ id: 1, ...payload });
      if (upsertErr) console.error("❌ Upsert Error:", upsertErr);

      const { error: logErr } = await supabase.from('mii_subscription_logs').insert([{
        status_before: statusBefore, 
        status_after: statusAfter,
        change_type: 'Manual', 
        performed_by: performedBy,
        notes: statusAfter ? 'Manual Activation' : 'Manual Deactivation'
      }]);
      if (logErr) console.error("❌ Log Insertion Error:", logErr);

      return res.status(200).json(payload);
    }

    // --- USERS ---
    if (path === '/users/sync' && req.method === 'POST') {
      const { username, full_name } = body;
      const { data: existing } = await supabase.from('mii_users').select('*').eq('username', username).single();
      if (existing) {
        await supabase.from('mii_users').update({ full_name }).eq('username', username);
        return res.status(200).json({ success: true, id: (existing as any).id });
      }
      const { data, error } = await supabase.from('mii_users').insert([{ username, full_name: full_name || username }]).select();
      if (error) throw error;
      return res.status(200).json({ success: true, id: (data as any[])?.[0]?.id });
    }

    // --- DASHBOARD ---
    if (path === '/dashboard/summary' && req.method === 'GET') {
      const shopNo = query.shop_no ? Number(query.shop_no) : null;
      
      let pQuery = supabase.from('mii_payments_received').select('amount, order_ref:mii_orders!inner(shop_no)');
      let oQuery = supabase.from('mii_orders').select('balance, shop_no');
      
      if (shopNo) {
        pQuery = pQuery.eq('mii_orders.shop_no', shopNo);
        oQuery = oQuery.eq('shop_no', shopNo);
      }

      const [{ data: p }, { data: o }, { count }] = await Promise.all([pQuery, oQuery, supabase.from('mii_clients').select('id', { count: 'exact', head: true })]);
      return res.status(200).json({
        total_revenue: (p || []).reduce((sum, item) => sum + Number(item.amount || 0), 0),
        total_pending: (o || []).reduce((sum, item) => sum + Number(item.balance || 0), 0),
        total_orders: (o || []).length,
        total_clients: count || 0
      });
    }

    if (path === '/dashboard/top-clients' && req.method === 'GET') {
      const shopNo = query.shop_no ? Number(query.shop_no) : null;
      const { data: clients } = await supabase.from('mii_clients').select('id,full_name,organisation');
      let oQuery = supabase.from('mii_orders').select('client,amount,shop_no');
      if (shopNo) oQuery = oQuery.eq('shop_no', shopNo);
      const { data: orders } = await oQuery;
      
      const clientMap: Record<string, any> = {};
      (clients || []).forEach((c: any) => { clientMap[c.id] = { ...c, order_count: 0, total_spent: 0 }; });
      (orders || []).forEach((o: any) => { if (clientMap[o.client]) { clientMap[o.client].order_count += 1; clientMap[o.client].total_spent += Number(o.amount || 0); } });
      const top = Object.values(clientMap).filter((c: any) => c.order_count > 0).sort((a: any, b: any) => b.total_spent - a.total_spent).slice(0, 5);
      return res.status(200).json(top);
    }

    if (path === '/dashboard/overdue' && req.method === 'GET') {
      const shopNo = query.shop_no ? Number(query.shop_no) : null;
      const today = new Date().toISOString().split('T')[0];
      let q = supabase.from('mii_orders').select('*, client_data:mii_clients!client(id,full_name,organisation,phone), status_data:mii_order_status!overall_order_status(id,name,color)')
        .lt('due_date', today)
        .not('overall_order_status', 'eq', 6);
      if (shopNo) q = q.eq('shop_no', shopNo);
      const { data, error } = await q.limit(10);
      if (error) throw error;
      const overdue = (data || []).map((o: any) => ({ ...o, client: o.client_data, status: o.status_data }));
      return res.status(200).json({ data: overdue });
    }

    return res.status(404).json({ error: `Route ${path} not found` });
  } catch (err: any) {
    console.error('🔥 Server Error:', err);
    return res.status(500).json({ error: err.message });
  }
};