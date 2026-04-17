import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

const PAGE_LIMIT = 15;

const recalculateOrderTotals = async (orderId: number) => {
  const { data: serviceRows } = await supabase.from('mii_orders_services').select('amount').eq('orders_id', orderId);
  const totalAmount = (serviceRows || []).reduce((sum, row) => sum + Number(row.amount || 0), 0);
  const { data: paymentRows } = await supabase.from('mii_payments_received').select('amount').eq('order_id', orderId);
  const totalPaid = (paymentRows || []).reduce((sum, row) => sum + Number(row.amount || 0), 0);
  const balance = totalAmount - totalPaid;
  await supabase.from('mii_orders').update({ amount: totalAmount, advance: totalPaid, balance }).eq('id', orderId);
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

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  const url = new URL(req.url);
  const path = url.pathname.replace('/api', '');
  const query = Object.fromEntries(url.searchParams.entries());

  try {
    let result;

    // --- CLIENTS ---
    if (path === '/clients' && req.method === 'GET') {
      const page = parseInt(query.page) || 1;
      const offset = (page - 1) * PAGE_LIMIT;
      let req = supabase.from('mii_clients').select('*', { count: 'exact' }).order('full_name');
      if (query.search) req = req.or(`full_name.ilike.%${query.search}%,organisation.ilike.%${query.search}%`);
      const { data, count } = await req.range(offset, offset + PAGE_LIMIT - 1);
      result = { data, total: count, page };
    } 
    
    else if (path === '/clients' && req.method === 'POST') {
      const body = await req.json();
      const { data, error } = await supabase.from('mii_clients').insert([body]).select();
      if (error) throw error;
      result = { id: data[0]?.id };
    }

    // --- SERVICES ---
    else if (path === '/services' && req.method === 'GET') {
      const { data } = await supabase.from('mii_services').select('*').order('name');
      result = { data };
    }

    // --- ORDERS ---
    else if (path === '/orders' && req.method === 'GET') {
      const page = parseInt(query.page) || 1;
      const offset = (page - 1) * PAGE_LIMIT;
      let q = supabase.from('mii_orders').select('*, client_data:mii_clients(id,full_name), status_data:mii_order_status(id,name,color)', { count: 'exact' });
      if (query.shop_no) q = q.eq('shop_no', Number(query.shop_no));
      const { data, count } = await q.order('order_date', { ascending: false }).range(offset, offset + PAGE_LIMIT - 1);
      result = { data, total: count, page };
    }

    else if (path === '/orders' && req.method === 'POST') {
      const body = await req.json();
      const balance = Number(body.amount || 0) - Number(body.advance || 0);
      const { data, error } = await supabase.from('mii_orders').insert([{ ...body, balance }]).select();
      if (error) throw error;
      result = { id: data[0]?.id };
    }

    else if (path.startsWith('/orders/') && req.method === 'PATCH') {
      const id = path.split('/')[2];
      const updates = await req.json();
      const { error } = await supabase.from('mii_orders').update(updates).eq('id', Number(id));
      if (error) throw error;
      result = { success: true };
    }

    // --- ORDER SERVICES ---
    else if (path.match(/\/orders\/\d+\/services/) && req.method === 'POST') {
      const orderId = path.split('/')[2];
      const body = await req.json();
      const { finalRate, finalAmount } = await normalizeOrderServiceEntry(
        body.services_id, body.quantity_unit, body.pricing_type, body.quantity, body.rate, body.amount
      );
      const { data } = await supabase.from('mii_orders_services').insert([{
        ...body, orders_id: Number(orderId), rate: finalRate, amount: finalAmount
      }]).select();
      await recalculateOrderTotals(Number(orderId));
      result = { id: data[0]?.id };
    }

    // --- PAYMENTS ---
    else if (path === '/payments' && req.method === 'POST') {
      const body = await req.json();
      const { data } = await supabase.from('mii_payments_received').insert([body]).select();
      await recalculateOrderTotals(Number(body.order_id));
      result = { id: data[0]?.id };
    }

    // --- DASHBOARD ---
    else if (path === '/dashboard/summary' && req.method === 'GET') {
      const [pay, ord, cli] = await Promise.all([
        supabase.from('mii_payments_received').select('amount'),
        supabase.from('mii_orders').select('balance'),
        supabase.from('mii_clients').select('id', { count: 'exact' })
      ]);
      result = {
        total_revenue: (pay.data || []).reduce((s, p) => s + Number(p.amount), 0),
        total_pending: (ord.data || []).reduce((s, o) => s + Number(o.balance), 0),
        total_orders: (ord.data || []).length,
        total_clients: cli.count || 0
      };
    }

    if (!result) return new Response(JSON.stringify({ error: 'Not Found' }), { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
