/**
 * This file is a standalone Vercel Serverless Function. 
 * Express has been completely removed.
 */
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
  const { data: serviceRows } = await supabase.from('mii_orders_services').select('amount').eq('orders_id', Number(orderId));
  const totalAmount = (serviceRows || []).reduce((sum, row) => sum + Number(row.amount || 0), 0);
  const { data: paymentRows } = await supabase.from('mii_payments_received').select('amount').eq('order_id', Number(orderId));
  const totalPaid = (paymentRows || []).reduce((sum, row) => sum + Number(row.amount || 0), 0);
  const balance = totalAmount - totalPaid;
  await supabase.from('mii_orders').update({ amount: totalAmount, advance: totalPaid, balance }).eq('id', Number(orderId));
};

const normalizeOrderServiceEntry = async (sId: number, qUnit: number | null, pType: number, qty: number, rate: number, amt: number) => {
  const { data: master } = await supabase.from('mii_services').select('rate, unit').eq('id', sId).single();
  let fRate = Number(rate || 0);
  let fAmt = Number(amt || 0);
  if (qUnit && !master?.unit) await supabase.from('mii_services').update({ unit: qUnit }).eq('id', sId);
  if (pType === 1) {
    if (!fRate && master?.rate) fRate = Number(master.rate);
    fAmt = Math.round(fRate * qty * 100) / 100;
  } else if (pType === 2 && !fRate && fAmt && qty > 0) {
    fRate = Math.round((fAmt / qty) * 100) / 100;
  }
  if (fRate && !master?.rate) await supabase.from('mii_services').update({ rate: fRate }).eq('id', sId);
  return { finalRate: Math.max(0, fRate), finalAmount: Math.max(0, fAmt) };
};

export default async (req: any, res: any) => {
  // Handle CORS
  Object.entries(corsHeaders).forEach(([key, value]) => res.setHeader(key, value));
  if (req.method === 'OPTIONS') return res.status(200).end();

  const urlObj = new URL(req.url || '', `http://${req.headers.host}`);
  const pathname = urlObj.pathname;
  const path = pathname.replace('/api', '');
  const query = req.query || Object.fromEntries(urlObj.searchParams);
  const body = req.body || (req.method !== 'GET' ? await new Promise(r => { let b = ''; req.on('data', d => b += d); req.on('end', () => r(JSON.parse(b || '{}'))); }) : {});

  try {
    let result;

    // --- CLIENTS ---
    if (path === '/clients' && req.method === 'GET') {
      const page = parseInt(query.page as string) || 1;
      const offset = (page - 1) * PAGE_LIMIT;
      let dbQuery = supabase.from('mii_clients').select('*', { count: 'exact' }).order('full_name');
      if (query.search) dbQuery = dbQuery.or(`full_name.ilike.%${query.search}%,organisation.ilike.%${query.search}%`);
      const { data, count } = await dbQuery.range(offset, offset + PAGE_LIMIT - 1);
      result = { data, total: count, page };
    }
    else if (path === '/clients' && req.method === 'POST') {
      const { data, error } = await supabase.from('mii_clients').insert([body]).select();
      if (error) throw error;
      result = { id: (data as any[])?.[0]?.id };
    }

    // --- SERVICES ---
    else if (path === '/services' && req.method === 'GET') {
      const { data, error } = await supabase.from('mii_services').select('*').order('name');
      if (error) throw error;
      result = { data };
    }

    // --- ORDERS ---
    else if (path === '/orders' && req.method === 'GET') {
      const page = parseInt(query.page as string) || 1;
      const offset = (page - 1) * PAGE_LIMIT;
      let q = supabase.from('mii_orders').select('*, client_data:mii_clients(id,full_name), status_data:mii_order_status(id,name,color)', { count: 'exact' });
      if (query.shop_no) q = q.eq('shop_no', Number(query.shop_no));
      const { data, count, error } = await q.order('order_date', { ascending: false }).range(offset, offset + PAGE_LIMIT - 1);
      if (error) throw error;
      result = { data, total: count, page };
    }
    else if (path === '/orders' && req.method === 'POST') {
      const balance = Number(body.amount || 0) - Number(body.advance || 0);
      const { data, error } = await supabase.from('mii_orders').insert([{ 
        ...body, 
        balance, 
        client: body.client_id, 
        overall_order_status: body.status_id 
      }]).select();
      if (error) throw error;
      result = { id: (data as any[])?.[0]?.id };
    }
    else if (path.startsWith('/orders/') && req.method === 'PATCH') {
      const orderId = path.split('/')[2];
      const updates = { ...body };
      if (updates.client_id) { updates.client = updates.client_id; delete updates.client_id; }
      if (updates.status_id) { updates.overall_order_status = updates.status_id; delete updates.status_id; }
      const { error } = await supabase.from('mii_orders').update(updates).eq('id', Number(orderId));
      if (error) throw error;
      result = { success: true };
    }
    else if (path.startsWith('/orders/') && req.method === 'DELETE') {
      const orderId = Number(path.split('/')[2]);
      // Sequential deletion for data integrity
      await supabase.from('mii_orders_services').delete().eq('orders_id', orderId);
      await supabase.from('mii_payments_received').delete().eq('order_id', orderId);
      const { error } = await supabase.from('mii_orders').delete().eq('id', orderId);
      if (error) throw error;
      result = { success: true };
    }

    // --- ORDER SERVICES ---
    else if (path.match(/\/orders\/\d+\/services/) && req.method === 'POST') {
      const orderId = path.split('/')[2];
      const { finalRate, finalAmount } = await normalizeOrderServiceEntry(
        body.services_id, body.quantity_unit, body.pricing_type, body.quantity, body.rate, body.amount
      );
      const { data, error } = await supabase.from('mii_orders_services').insert([{
        ...body, orders_id: Number(orderId), rate: finalRate, amount: finalAmount
      }]).select();
      if (error) throw error;
      await recalculateOrderTotals(Number(orderId));
      result = { id: (data as any[])?.[0]?.id };
    }

    // --- PAYMENTS ---
    else if (path === '/payments' && req.method === 'POST') {
      const { data, error } = await supabase.from('mii_payments_received').insert([body]).select();
      if (error) throw error;
      await recalculateOrderTotals(Number(body.order_id));
      result = { id: (data as any[])?.[0]?.id };
    }

    // --- SUBSCRIPTION (New Logic) ---
    // --- SUBSCRIPTION STATUS ---
    if (path === '/subscription/status' && req.method === 'GET') {
      const { data: sub, error: subError } = await supabase.from('mii_subscription').select('*').eq('id', 1).single();
      
      if (sub) {
        const now = new Date();
        const dueDate = sub.due_date ? new Date(sub.due_date) : null;
        
        if (sub.is_active && dueDate && now > dueDate) {
          const { error: updErr } = await supabase.from('mii_subscription').update({ is_active: false, updated_at: now.toISOString() }).eq('id', 1);
          if (updErr) console.error("❌ Auto-Update Error:", updErr);
          
          const { error: logError } = await supabase.from('mii_subscription_logs').insert([{
            status_before: true, 
            status_after: false, 
            change_type: 'Automatic', 
            performed_by: 'System', 
            notes: 'Subscription automatically expired based on due date.'
          }]);
          if (logError) console.error("❌ Auto-Log Error:", logError);
          sub.is_active = false;
        }
        result = { ...sub, is_actually_active: sub.is_active };
      } else {
        result = { is_active: false, due_date: null };
      }
    }
    // --- SUBSCRIPTION LOGS ---
    else if (path === '/subscription/logs' && req.method === 'GET') {
      const page = parseInt(query.page as string) || 1;
      const limit = 10; // 10 records
      const offset = (page - 1) * limit;
      const { data, error, count } = await supabase
        .from('mii_subscription_logs')
        .select('*', { count: 'exact' })
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);
      if (error) throw error;
      result = { data: data || [], total: count, page, pages: Math.ceil((count || 0) / limit) };
    }
    // --- SUBSCRIPTION TOGGLE ---
    else if (path === '/subscription/toggle' && req.method === 'POST') {
      const statusAfter = body.is_active === true;
      const performedBy = String(body.performed_by || 'Admin');
      
      // Previous state fetch karte waqt error handling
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
      
      const { error: upsertError } = await supabase.from('mii_subscription').upsert({ id: 1, ...payload });
      if (upsertError) throw upsertError;

      // Manual Log creation with notes
      const { error: logError } = await supabase.from('mii_subscription_logs').insert([{
        status_before: statusBefore, 
        status_after: statusAfter,
        change_type: 'Manual', 
        performed_by: performedBy,
        notes: statusAfter ? 'Admin manually activated access.' : 'Admin manually deactivated access.'
      }]);
      
      if (logError) console.error("❌ Manual-log error:", logError);
      
      result = payload;
    }

    // --- DASHBOARD ---
    else if (path === '/dashboard/summary' && req.method === 'GET') {
      const [pay, ord, cli] = await Promise.all([
        supabase.from('mii_payments_received').select('amount').then(r => r.data || []),
        supabase.from('mii_orders').select('balance').then(r => r.data || []),
        supabase.from('mii_clients').select('id', { count: 'exact' }).then(r => r.count || 0)
      ] as any[]);
      result = {
        total_revenue: pay.reduce((s: number, p: any) => s + Number(p.amount), 0),
        total_pending: ord.reduce((s: number, o: any) => s + Number(o.balance), 0),
        total_orders: ord.length,
        total_clients: cli
      };
    }

    if (!result) {
      return res.status(404).json({ error: 'Not Found' });
    }

    return res.status(200).json(result);
  } catch (err: any) {
    console.error('🔥 Function Error:', err);
    return res.status(500).json({ error: err.message });
  }
};
