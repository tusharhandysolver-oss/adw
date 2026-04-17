import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import { createClient } from '@supabase/supabase-js';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Only load from .env file if we are in a local development environment
if (process.env.NODE_ENV !== 'production' && process.env.NODE_ENV !== 'test') {
  dotenv.config({ path: path.join(process.cwd(), '.env'), override: true });
}

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('❌ CRITICAL: Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.');
}

const supabase = createClient(SUPABASE_URL || '', SUPABASE_SERVICE_ROLE_KEY || '');

const PAGE_LIMIT = 15;

async function startServer() {
  const app = express();
  app.use(cors());

  // Vercel Debug Logger
  app.use((req, res, next) => {
    if (req.url.startsWith('/api')) {
      console.log(`📡 [${req.method}] ${req.url}`);
    }
    next();
  });

  app.use(express.json({ limit: '10mb' }));

  const apiRouter = express.Router();

  const recalculateOrderTotals = async (orderId: number) => {
    const { data: serviceRows, error: serviceError } = await supabase
      .from('mii_orders_services')
      .select('amount')
      .eq('orders_id', orderId);
    if (serviceError) throw serviceError;

    const totalAmount = (serviceRows || []).reduce((sum: number, row: any) => sum + Number(row.amount || 0), 0);

    const { data: paymentRows, error: paymentError } = await supabase
      .from('mii_payments_received')
      .select('amount')
      .eq('order_id', orderId);
    if (paymentError) throw paymentError;

    const totalPaid = (paymentRows || []).reduce((sum: number, row: any) => sum + Number(row.amount || 0), 0);
    const balance = totalAmount - totalPaid;

    const { error: updateError } = await supabase
      .from('mii_orders')
      .update({ amount: totalAmount, advance: totalPaid, balance })
      .eq('id', orderId);
    if (updateError) throw updateError;
  };

  const normalizeOrderServiceEntry = async (
    serviceId: number,
    quantityUnit: number | null,
    pricingType: number,
    quantity: number,
    rate: number,
    amount: number
  ) => {
    const { data: serviceMaster, error: masterError } = await supabase
      .from('mii_services')
      .select('rate, unit')
      .eq('id', serviceId)
      .single();
    if (masterError && masterError.code !== 'PGRST116') throw masterError;

    const master = serviceMaster || { rate: 0, unit: null };
    let finalRate = Number(rate || 0);
    let finalAmount = Number(amount || 0);
    const qty = Number(quantity || 0);

    if (quantityUnit && !master.unit) {
      await supabase.from('mii_services').update({ unit: quantityUnit }).eq('id', serviceId);
    }

    if (pricingType === 1) { 
      if (!finalRate && master.rate) finalRate = Number(master.rate);
      finalAmount = Math.round(finalRate * qty * 100) / 100;
    } else if (pricingType === 2) {
      if (!finalRate && finalAmount && qty > 0) finalRate = Math.round((finalAmount / qty) * 100) / 100;
    }

    if (finalRate && !master.rate) {
      await supabase.from('mii_services').update({ rate: finalRate }).eq('id', serviceId);
    }

    return { finalRate: Math.max(0, finalRate), finalAmount: Math.max(0, finalAmount) };
  };

  apiRouter.get('/clients', async (req, res) => {
    try {
      const search = (req.query.search as string || '').trim();
      const isAll = req.query.all === 'true';
      const page = parseInt(req.query.page as string) || 1;
      const limit = PAGE_LIMIT;
      const offset = (page - 1) * limit;
      let request = supabase.from('mii_clients').select('*', { count: 'exact' }).order('full_name', { ascending: true });
      if (search) request = request.or(`full_name.ilike.%${search}%,organisation.ilike.%${search}%,email.ilike.%${search}%,phone.ilike.%${search}%`);
      if (!isAll) request = request.range(offset, offset + limit - 1);
      const { data, error, count } = await request;
      if (error) throw error;
      res.json({ data: data || [], total: count ?? (data?.length || 0), page, limit, pages: isAll ? 1 : Math.ceil((count ?? 0) / limit) });
    } catch (err: any) { res.status(500).json({ error: err.message }); }
  });

  apiRouter.post('/clients', async (req, res) => {
    try {
      const { full_name, phone, organisation, email } = req.body;
      const payload = { full_name, phone: phone?.trim() || null, organisation: organisation?.trim() || null, email: email?.trim() || null };
      const { data, error } = await supabase.from('mii_clients').insert([payload]).select();
      if (error) return res.status(error.code === '23505' ? 409 : 400).json({ error: error.message });
      res.json({ id: (data as any[])?.[0]?.id ?? null });
    } catch (err: any) { res.status(500).json({ error: err.message }); }
  });

  apiRouter.get('/statuses', async (req, res) => {
    try {
      const { data, error } = await supabase.from('mii_order_status').select('*').order('position');
      if (error) throw error;
      res.json(data || []);
    } catch (err: any) { res.status(500).json({ error: err.message }); }
  });

  apiRouter.get('/units', async (req, res) => {
    try {
      const { data, error } = await supabase.from('mii_quantity_unit').select('*');
      if (error) throw error;
      res.json(data || []);
    } catch (err: any) { res.status(500).json({ error: err.message }); }
  });

  apiRouter.get('/services', async (req, res) => {
    try {
      const search = (req.query.search as string || '').trim();
      const isAll = req.query.all === 'true';
      const page = parseInt(req.query.page as string) || 1;
      const limit = PAGE_LIMIT;
      const offset = (page - 1) * limit;
      let request = supabase.from('mii_services').select('*', { count: 'exact' }).order('name', { ascending: true });
      if (search) request = request.ilike('name', `%${search}%`);
      if (!isAll) request = request.range(offset, offset + limit - 1);
      const { data, error, count } = await request;
      if (error) throw error;
      res.json({ data: data || [], total: count ?? (data?.length || 0), page, limit, pages: isAll ? 1 : Math.ceil((count ?? 0) / limit) });
    } catch (err: any) { res.status(500).json({ error: err.message }); }
  });

  apiRouter.post('/services', async (req, res) => {
    try {
      const { name, rate, unit } = req.body;
      const { data, error } = await supabase.from('mii_services').insert([{ name, rate, unit }]).select();
      if (error) throw error;
      res.json({ id: (data as any[])?.[0]?.id ?? null });
    } catch (err: any) { res.status(500).json({ error: err.message }); }
  });

  apiRouter.patch('/services/:id', async (req, res) => {
    try {
      const { error } = await supabase.from('mii_services').update(req.body).eq('id', Number(req.params.id));
      if (error) throw error;
      res.json({ success: true });
    } catch (err: any) { res.status(500).json({ error: err.message }); }
  });

  apiRouter.delete('/services/:id', async (req, res) => {
    try {
      const { error } = await supabase.from('mii_services').delete().eq('id', Number(req.params.id));
      if (error) throw error;
      res.json({ success: true });
    } catch (err: any) { res.status(500).json({ error: err.message }); }
  });

  apiRouter.get('/orders/:orderId/services', async (req, res) => {
    try {
      const { data, error } = await supabase.from('mii_orders_services').select('*, service:mii_services(name), unit:mii_quantity_unit(name)').eq('orders_id', Number(req.params.orderId));
      if (error) throw error;
      res.json((data || []).map((row: any) => ({ ...row, quantity: Number(row.quantity ?? 1), rate: Number(row.rate ?? 0), amount: Number(row.amount ?? 0), service_name: row.service?.name || 'Unknown Service', unit_name: row.unit?.name || 'Unit' })));
    } catch (err: any) { res.status(500).json({ error: err.message }); }
  });

  apiRouter.post('/orders/:orderId/services', async (req, res) => {
    try {
      const { services_id, quantity, rate, quantity_unit, description, amount, pricing_type } = req.body;
      const { finalRate, finalAmount } = await normalizeOrderServiceEntry(Number(services_id), quantity_unit ? Number(quantity_unit) : null, Number(pricing_type), Number(quantity), Number(rate), Number(amount));
      const { data, error } = await supabase.from('mii_orders_services').insert([{ orders_id: Number(req.params.orderId), services_id: Number(services_id), quantity: Number(quantity), rate: finalRate, quantity_unit: quantity_unit ? Number(quantity_unit) : null, description, amount: finalAmount, pricing_type: Number(pricing_type) }]).select();
      if (error) throw error;
      await recalculateOrderTotals(Number(req.params.orderId));
      res.json({ id: (data as any[])?.[0]?.id ?? null, rate: finalRate, amount: finalAmount });
    } catch (err: any) { res.status(500).json({ error: err.message }); }
  });

  apiRouter.patch('/orders/services/:id', async (req, res) => {
    try {
      const { data: existing, error: existingError } = await supabase.from('mii_orders_services').select('orders_id').eq('id', Number(req.params.id)).single();
      if (existingError) throw existingError;
      const { finalRate, finalAmount } = await normalizeOrderServiceEntry(Number(req.body.services_id), req.body.quantity_unit ? Number(req.body.quantity_unit) : null, Number(req.body.pricing_type), Number(req.body.quantity), Number(req.body.rate), Number(req.body.amount));
      const { error } = await supabase.from('mii_orders_services').update({ ...req.body, rate: finalRate, amount: finalAmount }).eq('id', Number(req.params.id));
      if (error) throw error;
      await recalculateOrderTotals(Number(existing.orders_id));
      res.json({ success: true, rate: finalRate, amount: finalAmount });
    } catch (err: any) { res.status(500).json({ error: err.message }); }
  });

  apiRouter.delete('/orders/services/:id', async (req, res) => {
    try {
      const { data: service, error: serviceError } = await supabase.from('mii_orders_services').select('orders_id').eq('id', Number(req.params.id)).single();
      if (serviceError) throw serviceError;
      const { error } = await supabase.from('mii_orders_services').delete().eq('id', Number(req.params.id));
      if (error) throw error;
      await recalculateOrderTotals(Number(service.orders_id));
      res.json({ success: true });
    } catch (err: any) { res.status(500).json({ error: err.message }); }
  });

  apiRouter.get('/orders', async (req, res) => {
    try {
      const { shop_no, search, statuses: statusFilter, time, from, to, page: pageStr } = req.query;
      const page = parseInt(pageStr as string) || 1;
      const limit = PAGE_LIMIT;
      const offset = (page - 1) * limit;

      const buildBaseQuery = () => {
        let query = supabase.from('mii_orders').select('*');
        if (shop_no) query = query.eq('shop_no', Number(shop_no));
        if (search) query = query.or(`id.eq.${parseInt(search as string) || 0},client_full_name.ilike.%${search}%,client_phone.ilike.%${search}%`);
        if (statusFilter) query = query.in('overall_order_status', (statusFilter as string).split(',').map(Number));
        
        if (time && time !== 'All') {
          const start = new Date();
          const end = new Date();
          if (time === 'Today') {
            start.setHours(0, 0, 0, 0);
            end.setHours(23, 59, 59, 999);
          } else if (time === 'Yesterday') {
            start.setDate(start.getDate() - 1);
            start.setHours(0, 0, 0, 0);
            end.setDate(end.getDate() - 1);
            end.setHours(23, 59, 59, 999);
          }
          query = query.gte('order_date', start.toISOString()).lte('order_date', end.toISOString());
        }
        else if (from && to) query = query.gte('order_date', from as string).lte('order_date', to as string);
        return query;
      };

      const { data: statsData, error: statsError } = await buildBaseQuery().select('amount, advance, balance');
      if (statsError) throw statsError;
      const totals = (statsData || []).reduce((acc, curr) => ({ totalBilled: acc.totalBilled + (Number(curr.amount) || 0), totalAdvance: acc.totalAdvance + (Number(curr.advance) || 0), totalBalance: acc.totalBalance + (Number(curr.balance) || 0) }), { totalBilled: 0, totalAdvance: 0, totalBalance: 0 });

      const { data, error: dataError } = await buildBaseQuery().select('*, client_data:mii_clients!client(id,full_name), status_data:mii_order_status!overall_order_status(id,name,color)').order('order_date', { ascending: false }).range(offset, offset + limit - 1);
      if (dataError) throw dataError;

      res.json({ data: (data || []).map((o: any) => ({ ...o, client_id: o.client, client_name: o.client_data?.full_name || 'N/A', status_id: o.overall_order_status, status_name: o.status_data?.name || 'Pending', client: o.client_data, status: o.status_data })), total: statsData?.length || 0, stats: totals, page, limit, pages: Math.max(1, Math.ceil((statsData?.length || 0) / limit)) });
    } catch (err: any) { res.status(500).json({ error: err.message }); }
  });

  apiRouter.get('/orders/stats/:shop_no', async (req, res) => {
    try {
      const { data, error } = await supabase.from('mii_orders').select('amount, advance, balance').eq('shop_no', Number(req.params.shop_no));
      if (error) throw error;
      res.json((data || []).reduce((acc, curr) => ({ totalBilled: acc.totalBilled + (parseFloat(curr.amount) || 0), totalAdvance: acc.totalAdvance + (parseFloat(curr.advance) || 0), totalBalance: acc.totalBalance + (parseFloat(curr.balance) || 0) }), { totalBilled: 0, totalAdvance: 0, totalBalance: 0 }));
    } catch (err: any) { res.status(500).json({ error: err.message }); }
  });

  apiRouter.post('/orders', async (req, res) => {
    try {
      const { amount, advance, ...rest } = req.body;
      const balance = Number(amount || 0) - Number(advance || 0);
      const { data, error } = await supabase.from('mii_orders').insert([{ ...rest, amount, advance, balance, client: rest.client_id, overall_order_status: rest.status_id, shop_no: rest.shop_no || 1 }]).select();
      if (error) throw error;
      res.json({ id: (data as any[])?.[0]?.id ?? null });
    } catch (err: any) { res.status(500).json({ error: err.message }); }
  });

  apiRouter.patch('/orders/:id', async (req, res) => {
    try {
      const updates: any = { ...req.body };
      if (updates.client_id !== undefined) { updates.client = updates.client_id; delete updates.client_id; }
      if (updates.status_id !== undefined) { updates.overall_order_status = updates.status_id; delete updates.status_id; }
      if (updates.amount !== undefined || updates.advance !== undefined) {
        const { data: existing } = await supabase.from('mii_orders').select('amount, advance').eq('id', Number(req.params.id)).single();
        updates.balance = Number(updates.amount ?? existing.amount) - Number(updates.advance ?? existing.advance);
      }
      const { error } = await supabase.from('mii_orders').update(updates).eq('id', Number(req.params.id));
      if (error) throw error;
      res.json({ success: true });
    } catch (err: any) { res.status(500).json({ error: err.message }); }
  });

  apiRouter.delete('/orders/:id', async (req, res) => {
    try {
      await Promise.all([supabase.from('mii_orders_services').delete().eq('orders_id', Number(req.params.id)), supabase.from('mii_payments_received').delete().eq('order_id', Number(req.params.id)), supabase.from('mii_orders').delete().eq('id', Number(req.params.id))]);
      res.json({ success: true });
    } catch (err: any) { res.status(500).json({ error: err.message }); }
  });

  apiRouter.get('/payments', async (req, res) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = PAGE_LIMIT;
      const offset = (page - 1) * limit;
      const [{ count }, { data: payments }] = await Promise.all([supabase.from('mii_payments_received').select('id', { count: 'exact', head: true }), supabase.from('mii_payments_received').select('*, order_details:mii_orders(id, client_data:mii_clients(full_name, organisation)), receiver:mii_users!received_by(full_name)').order('date', { ascending: false }).range(offset, offset + limit - 1)]) as any;
      res.json({ data: (payments || []).map((p: any) => ({ ...p, received_by_name: p.receiver?.full_name || 'System', client_name: p.order_details?.client_data?.full_name || 'N/A', client_organisation: p.order_details?.client_data?.organisation || '' })), total: count ?? 0, page, limit, pages: Math.ceil((count ?? 0) / limit) });
    } catch (err: any) { res.status(500).json({ error: err.message }); }
  });

  apiRouter.get('/orders/:orderId/payments', async (req, res) => {
    try {
      const { data, error } = await supabase.from('mii_payments_received').select('*, order_details:mii_orders(id, client_data:mii_clients(full_name, organisation)), receiver:mii_users!received_by(full_name)').eq('order_id', Number(req.params.orderId)).order('date', { ascending: false });
      if (error) throw error;
      res.json((data || []).map((p: any) => ({ ...p, received_by_name: p.receiver?.full_name || 'System', client_name: p.order_details?.client_data?.full_name || 'N/A', client_organisation: p.order_details?.client_data?.organisation || '' })));
    } catch (err: any) { res.status(500).json({ error: err.message }); }
  });

  apiRouter.post('/payments', async (req, res) => {
    try {
      const { data, error } = await supabase.from('mii_payments_received').insert([req.body]).select();
      if (error) throw error;
      await recalculateOrderTotals(Number(req.body.order_id));
      res.json({ id: (data as any[])?.[0]?.id ?? null });
    } catch (err: any) { res.status(500).json({ error: err.message }); }
  });

  apiRouter.delete('/payments/:id', async (req, res) => {
    try {
      const { data: p } = await supabase.from('mii_payments_received').select('order_id').eq('id', Number(req.params.id)).single();
      await supabase.from('mii_payments_received').delete().eq('id', Number(req.params.id));
      await recalculateOrderTotals(Number(p.order_id));
      res.json({ success: true });
    } catch (err: any) { res.status(500).json({ error: err.message }); }
  });

  apiRouter.get('/users', async (req, res) => {
    try {
      const { data, error } = await supabase.from('mii_users').select('*');
      if (error) throw error;
      res.json(data || []);
    } catch (err: any) { res.status(500).json({ error: err.message }); }
  });

  apiRouter.post('/users/sync', async (req, res) => {
    try {
      const { username, full_name } = req.body;
      if (!username) return res.status(400).json({ error: 'username is required' });
      const { data: existing } = await supabase.from('mii_users').select('*').eq('username', username).single();
      if (existing) {
        await supabase.from('mii_users').update({ full_name }).eq('username', username);
        return res.json({ success: true, id: existing.id });
      }
      const { data, error } = await supabase.from('mii_users').insert([{ username, full_name: full_name || username }]).select();
      if (error) throw error;
      res.json({ success: true, id: (data as any[])?.[0]?.id ?? null });
    } catch (err: any) { res.status(500).json({ error: err.message }); }
  });

  apiRouter.get('/dashboard/stats', async (req, res) => {
    try {
      const { data: statuses, error: statusesError } = await supabase
        .from('mii_order_status')
        .select('id,name,color,position')
        .order('position', { ascending: true });
      if (statusesError) throw statusesError;

      const stats = await Promise.all(
        (statuses || []).map(async (status: any) => {
          const { data: orders, error: ordersError } = await supabase
            .from('mii_orders')
            .select('amount')
            .eq('overall_order_status', status.id);
          if (ordersError) throw ordersError;
          return {
            ...status,
            order_count: (orders || []).length,
            total_amount: (orders || []).reduce((sum: number, order: any) => sum + Number(order.amount || 0), 0)
          };
        })
      );
      res.json(stats || []);
    } catch (err: any) { res.status(500).json({ error: err.message }); }
  });

  apiRouter.get('/dashboard/top-clients', async (req, res) => {
    try {
      const { data: clients, error: clientsError } = await supabase.from('mii_clients').select('id,full_name,organisation');
      if (clientsError) throw clientsError;
      const { data: orders, error: ordersError } = await supabase.from('mii_orders').select('client,amount');
      if (ordersError) throw ordersError;

      const clientMap: Record<string, any> = {};
      (clients || []).forEach((client: any) => {
        clientMap[client.id] = { ...client, order_count: 0, total_spent: 0 };
      });
      (orders || []).forEach((order: any) => {
        const row = clientMap[order.client];
        if (row) {
          row.order_count += 1;
          row.total_spent += Number(order.amount || 0);
        }
      });
      res.json(Object.values(clientMap).filter((c: any) => c.order_count > 0).sort((a: any, b: any) => b.total_spent - a.total_spent).slice(0, 5));
    } catch (err: any) { res.status(500).json({ error: err.message }); }
  });

  apiRouter.get('/dashboard/summary', async (req, res) => {
    try {
      const [payRes, orderRes, clientRes] = await Promise.all([supabase.from('mii_payments_received').select('amount'), supabase.from('mii_orders').select('balance'), supabase.from('mii_clients').select('id', { count: 'exact' })]);
      res.json({ total_revenue: (payRes.data || []).reduce((s, p) => s + Number(p.amount || 0), 0), total_pending: (orderRes.data || []).reduce((s, o) => s + Number(o.balance || 0), 0), total_orders: (orderRes.data || []).length, total_clients: clientRes.count || 0 });
    } catch (err: any) { res.status(500).json({ error: err.message }); }
  });

  apiRouter.get('/dashboard/revenue-chart', async (req, res) => {
    try {
      const { data: payments } = await supabase.from('mii_payments_received').select('amount,date');
      const months = Array.from({ length: 6 }, (_, idx) => {
        const d = new Date();
        const m = new Date(d.getFullYear(), d.getMonth() - 5 + idx, 1);
        return { m, label: m.toLocaleString('default', { month: 'short', year: 'numeric' }) };
      });
      res.json(months.map(({ m, label }) => ({ month: label, revenue: (payments || []).filter((p: any) => { const pd = new Date(p.date || ''); return pd.getFullYear() === m.getFullYear() && pd.getMonth() === m.getMonth(); }).reduce((s, p) => s + Number(p.amount || 0), 0) })));
    } catch (err: any) { res.status(500).json({ error: err.message }); }
  });

  apiRouter.get('/dashboard/overdue', async (req, res) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = PAGE_LIMIT;
      const offset = (page - 1) * limit;
      const today = new Date().toISOString().split('T')[0];
      const [{ count }, { data: overdue }] = await Promise.all([supabase.from('mii_orders').select('id', { count: 'exact', head: true }).lt('due_date', today).not('overall_order_status', 'eq', 6), supabase.from('mii_orders').select('*, client_data:mii_clients(id,full_name,organisation,phone,email), status_data:mii_order_status(id,name,color)').lt('due_date', today).not('overall_order_status', 'eq', 6).order('due_date', { ascending: true }).range(offset, offset + limit - 1)]) as any;
      res.json({ data: (overdue || []).map((o: any) => ({ ...o, client_id: o.client, status_id: o.overall_order_status, client_name: o.client_data?.full_name || '', client_organisation: o.client_data?.organisation || '', client_phone: o.client_data?.phone || '', client_email: o.client_data?.email || '', status: o.status_data, client: o.client_data })), total: count ?? 0, page, limit, pages: Math.max(1, Math.ceil((count ?? 0) / limit)) });
    } catch (err: any) { res.status(500).json({ error: err.message }); }
  });

  // Final App Config
  app.use('/api', apiRouter);
  app.all('/api/*', (req, res) => res.status(404).json({ error: `API route ${req.originalUrl} not found` }));
  app.use(express.static(path.join(process.cwd(), 'public')));

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({ server: { middlewareMode: true }, appType: 'spa' });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  if (!process.env.VERCEL) {
    const PORT = Number(process.env.PORT) || 3007;
    const startListening = (port: number) => {
      app.listen(port, '0.0.0.0').on('listening', () => console.log(`✅ Local Server: http://localhost:${port}`)).on('error', (err: any) => {
        if (err.code === 'EADDRINUSE') startListening(port + 1);
        else process.exit(1);
      });
    };
    startListening(PORT);
  }

  return app;
}

const serverPromise = startServer();

export default async (req: any, res: any) => {
  const app = await serverPromise;
  return app(req, res);
};