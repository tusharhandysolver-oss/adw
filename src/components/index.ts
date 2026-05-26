import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import { createClient } from '@supabase/supabase-js';
import path from 'path';

// Load environment variables from .env file
dotenv.config({ path: path.join(process.cwd(), '.env'), override: true });

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_SERVICE_ROLE_KEY;

console.log('🔧 Initializing Supabase with:', {
  url: SUPABASE_URL ? '✅ Configured' : '❌ Missing',
  key: SUPABASE_SERVICE_ROLE_KEY ? '✅ Configured' : '❌ Missing',
  cwd: process.cwd()
});

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('❌ CRITICAL: Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.');
}

const supabase = createClient(SUPABASE_URL || 'https://placeholder.supabase.co', SUPABASE_SERVICE_ROLE_KEY || 'placeholder');
const PAGE_LIMIT = 15;

async function createExpressApp() {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '10mb' }));

  // Logger for Vercel Runtime Logs
  app.use((req, res, next) => {
    if (req.url.startsWith('/api')) {
      console.log(`📡 [${req.method}] ${req.url}`);
    }
    next();
  });

  const apiRouter = express.Router();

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

  const normalizeOrderServiceEntry = async (serviceId: number, quantityUnit: number | null, pricingType: number, quantity: number, rate: number, amount: number) => {
    const { data: serviceMaster, error: masterError } = await supabase.from('mii_services').select('rate, unit').eq('id', serviceId).single();
    if (masterError && masterError.code !== 'PGRST116') throw masterError;
    const master = serviceMaster || { rate: 0, unit: null };
    let finalRate = Number(rate || 0);
    let finalAmount = Number(amount || 0);
    const qty = Number(quantity || 0);
    if (quantityUnit && !master.unit) await supabase.from('mii_services').update({ unit: quantityUnit }).eq('id', serviceId);
    if (pricingType === 1) { 
      finalAmount = Math.round(finalRate * qty * 100) / 100;
    } else if (pricingType === 2) {
      if (!finalRate && finalAmount && qty > 0) finalRate = Math.round((finalAmount / qty) * 100) / 100;
    }
    if (finalRate && !master.rate) await supabase.from('mii_services').update({ rate: finalRate }).eq('id', serviceId);
    return { finalRate: Math.max(0, finalRate), finalAmount: Math.max(0, finalAmount) };
  };

  // --- API Routes ---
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

  apiRouter.get('/services', async (req, res) => {
    try {
      const search = (req.query.search as string || '').trim();
      const isAll = req.query.all === 'true';
      const page = parseInt(req.query.page as string) || 1;
      const offset = (page - 1) * PAGE_LIMIT;
      let request = supabase.from('mii_services').select('*', { count: 'exact' }).order('name', { ascending: true });
      if (search) request = request.ilike('name', `%${search}%`);
      if (!isAll) request = request.range(offset, offset + PAGE_LIMIT - 1);
      const { data, error, count } = await request;
      if (error) throw error;
      res.json({ data: data || [], total: count ?? (data?.length || 0), page, limit: PAGE_LIMIT, pages: isAll ? 1 : Math.ceil((count ?? 0) / PAGE_LIMIT) });
    } catch (err: any) { res.status(500).json({ error: err.message }); }
  });

  apiRouter.get('/orders', async (req, res) => {
    try {
      const { shop_no, search, statuses: statusFilter, time, from, to, page: pageStr } = req.query;
      const page = parseInt(pageStr as string) || 1;
      const offset = (page - 1) * PAGE_LIMIT;

      const buildBaseQuery = () => {
        let query = supabase.from('mii_orders').select('*, client_data:mii_clients!client!inner(full_name, organisation, phone)');
        if (shop_no) query = query.eq('shop_no', Number(shop_no));
        if (search) query = query.or(`id.eq.${parseInt(search as string) || 0},client_full_name.ilike.%${search}%,client_phone.ilike.%${search}%,client_organisation.ilike.%${search}%,client_data.full_name.ilike.%${search}%,client_data.organisation.ilike.%${search}%,client_data.phone.ilike.%${search}%`);
        if (statusFilter) query = query.in('overall_order_status', (statusFilter as string).split(',').map(Number));
        if (time && time !== 'All') {
          const start = new Date();
          const end = new Date();
          if (time === 'Today') { start.setHours(0,0,0,0); end.setHours(23,59,59,999); }
          else if (time === 'Yesterday') { start.setDate(start.getDate() - 1); start.setHours(0,0,0,0); end.setDate(end.getDate() - 1); end.setHours(23,59,59,999); }
          query = query.gte('order_date', start.toISOString()).lte('order_date', end.toISOString());
        } else if (from && to) query = query.gte('order_date', from as string).lte('order_date', to as string);
        return query;
      };

      // Optimized Aggregation: Get totals and Status-wise counts in parallel
      const [statsRes, statusCountsRes] = await Promise.all([
        buildBaseQuery().select('amount, advance, balance'),
        supabase.from('mii_order_status').select(`
          id, 
          name, 
          color, 
          position,
          mii_orders!overall_order_status(id)
        `).order('position')
      ]);

      const statsData = statsRes.data || [];
      const totals = (statsData || []).reduce((acc, curr) => ({ totalBilled: acc.totalBilled + Number(curr.amount || 0), totalAdvance: acc.totalAdvance + Number(curr.advance || 0), totalBalance: acc.totalBalance + Number(curr.balance || 0) }), { totalBilled: 0, totalAdvance: 0, totalBalance: 0 });
      
      // Filter counts by shop if shop_no is provided
      const statusCounts = (statusCountsRes.data || []).map((s: any) => ({
        ...s,
        count: s.mii_orders?.filter((o: any) => !shop_no || o.shop_no === Number(shop_no)).length || 0
      }));

      const { data, error } = await buildBaseQuery().select('*, client_data:mii_clients!client(id,full_name), status_data:mii_order_status!overall_order_status(id,name,color)').order('order_date', { ascending: false }).range(offset, offset + PAGE_LIMIT - 1);
      if (error) throw error;

      res.json({ 
        data: (data || []).map((o: any) => ({ ...o, client_name: o.client_data?.full_name || 'N/A', status_name: o.status_data?.name || 'Pending' })), 
        total: statsData?.length || 0, 
        stats: totals, 
        statusCounts,
        page, 
        limit: PAGE_LIMIT 
      });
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
      if (updates.client_id) { updates.client = updates.client_id; delete updates.client_id; }
      if (updates.status_id) { updates.overall_order_status = updates.status_id; delete updates.status_id; }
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

  // --- Order Services Routes ---
  apiRouter.get('/orders/:id/services', async (req, res) => {
    try {
      const { data, error } = await supabase.from('mii_orders_services')
        .select('*, service_details:mii_services!services_id(name, unit_master:mii_quantity_unit!unit(name)), unit_details:mii_quantity_unit!quantity_unit(name)')
        .eq('orders_id', Number(req.params.id));
      if (error) throw error;
      
      // Map data to include service_name and unit_name for API consumers
      const mapped = (data || []).map((os: any) => ({
        ...os,
        service_name: os.service_details?.name || os.service_name || 'Item',
        unit_name: os.unit_details?.name || os.service_details?.unit_master?.name || os.unit_name || '-'
      }));
      
      res.json(mapped);
    } catch (err: any) { res.status(500).json({ error: err.message }); }
  });

  apiRouter.post('/orders/:id/services', async (req, res) => {
    try {
      const { data, error } = await supabase.from('mii_orders_services').insert([{ ...req.body, orders_id: Number(req.params.id) }]).select();
      if (error) throw error;
      await recalculateOrderTotals(Number(req.params.id));
      res.json({ id: (data as any[])?.[0]?.id ?? null });
    } catch (err: any) { res.status(500).json({ error: err.message }); }
  });

  apiRouter.patch('/orders/services/:id', async (req, res) => {
    try {
      const { data: os } = await supabase.from('mii_orders_services').select('orders_id').eq('id', Number(req.params.id)).single();
      const { error } = await supabase.from('mii_orders_services').update(req.body).eq('id', Number(req.params.id));
      if (error) throw error;
      if (os?.orders_id) await recalculateOrderTotals(os.orders_id);
      res.json({ success: true });
    } catch (err: any) { res.status(500).json({ error: err.message }); }
  });

  apiRouter.delete('/orders/services/:id', async (req, res) => {
    try {
      const { data: os } = await supabase.from('mii_orders_services').select('orders_id').eq('id', Number(req.params.id)).single();
      const { error } = await supabase.from('mii_orders_services').delete().eq('id', Number(req.params.id));
      if (error) throw error;
      if (os?.orders_id) await recalculateOrderTotals(os.orders_id);
      res.json({ success: true });
    } catch (err: any) { res.status(500).json({ error: err.message }); }
  });

  apiRouter.get('/payments', async (req, res) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const offset = (page - 1) * PAGE_LIMIT;
      const [{ count }, { data: payments }] = await Promise.all([supabase.from('mii_payments_received').select('id', { count: 'exact', head: true }), supabase.from('mii_payments_received').select('*, order_details:mii_orders(id, client_data:mii_clients(full_name, organisation)), receiver:mii_users!received_by(full_name)').order('date', { ascending: false }).range(offset, offset + PAGE_LIMIT - 1)]) as any;
      res.json({ data: (payments || []).map((p: any) => ({ ...p, client_name: p.order_details?.client_data?.full_name || 'N/A' })), total: count ?? 0, page });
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

  // --- Subscription / Payment Verification Routes ---
  apiRouter.get('/subscription/status', async (req, res) => {
    try {
      const { data: sub, error } = await supabase.from('mii_subscription').select('*').eq('id', 1).single();
      if (error && error.code !== 'PGRST116') throw error;
      
      if (!sub) return res.json({ is_active: false, due_date: null, is_actually_active: false });

      const now = new Date();
      const dueDate = sub.due_date ? new Date(sub.due_date) : null;
      const isExpired = dueDate ? now > dueDate : false;

      // Automatic Toggle Off logic: If active but date passed
      if (sub.is_active && isExpired) {
        await supabase.from('mii_subscription').update({ 
          is_active: false, 
          updated_at: now.toISOString() 
        }).eq('id', 1);
        
        // Create Automatic Log
        await supabase.from('mii_subscription_logs').insert([{
          status_before: true,
          status_after: false,
          change_type: 'Automatic',
          performed_by: 'System',
          notes: 'Subscription automatically expired based on due date.'
        }]);
        
        sub.is_active = false;
      }
      
      res.json({ ...sub, is_actually_active: sub.is_active && !isExpired });
    } catch (err: any) { res.status(500).json({ error: err.message }); }
  });

  apiRouter.get('/subscription/logs', async (req, res) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = 10; // Har page par 10 records
      const offset = (page - 1) * limit;
      const { data, error, count } = await supabase
        .from('mii_subscription_logs')
        .select('*', { count: 'exact' })
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);
      if (error) throw error;
      res.json({ data: data || [], total: count, page, pages: Math.ceil((count || 0) / limit) });
    } catch (err: any) { res.status(500).json({ error: err.message }); }
  });

  apiRouter.post('/subscription/toggle', async (req, res) => {
    try {
      const statusAfter = req.body.is_active === true;
      const performedBy = String(req.body.performed_by || 'Admin');
      
      // Get previous state for logging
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

      // Upsert the single subscription record (id: 1)
      const { data, error } = await supabase
        .from('mii_subscription')
        .upsert({ id: 1, ...payload })
        .select();
      if (error) return res.status(500).json({ error: error.message, details: error.details });

      // Create Manual Log
      const { error: logError } = await supabase.from('mii_subscription_logs').insert([{
        status_before: statusBefore,
        status_after: statusAfter,
        change_type: 'Manual',
        performed_by: performedBy,
        notes: statusAfter ? 'Admin manually activated/renewed the subscription.' : 'Admin manually deactivated the access.'
      }]);
      if (logError) console.error("❌ Manual-log Error:", logError);

      res.json(data && data.length > 0 ? data[0] : payload);
    } catch (err: any) { 
      console.error('Toggle Error:', err);
      res.status(500).json({ error: err.message }); 
    }
  });

  apiRouter.post('/users/sync', async (req, res) => {
    try {
      const { username, full_name } = req.body;
      if (!username) return res.status(400).json({ error: 'username is required' });
      const { data: existing } = await supabase.from('mii_users').select('*').eq('username', username).single();
      if (existing) {
        await supabase.from('mii_users').update({ full_name }).eq('username', username);
        return res.json({ success: true, id: existing.id, message: 'User updated' });
      }
      const { data, error } = await supabase.from('mii_users').insert([{ username, full_name: full_name || 'New User' }]).select();
      if (error) throw error;
      res.json({ success: true, id: (data as any[])?.[0]?.id ?? null });
    } catch (err: any) { res.status(500).json({ error: err.message }); }
  });

  // --- Dashboard Logic ---
  apiRouter.get('/dashboard/stats', async (req, res) => {
    try {
      const { data: statuses } = await supabase.from('mii_order_status').select('id,name,color,position').order('position');
      const stats = await Promise.all((statuses || []).map(async (status: any) => {
        const { data: orders } = await supabase.from('mii_orders').select('amount').eq('overall_order_status', status.id);
        return { ...status, order_count: (orders || []).length, total_amount: (orders || []).reduce((sum: number, o: any) => sum + Number(o.amount || 0), 0) };
      }));
      res.json(stats);
    } catch (err: any) { res.status(500).json({ error: err.message }); }
  });

  apiRouter.get('/dashboard/summary', async (req, res) => {
    try {
      const [payRes, orderRes, clientRes] = await Promise.all([supabase.from('mii_payments_received').select('amount'), supabase.from('mii_orders').select('balance'), supabase.from('mii_clients').select('id', { count: 'exact' })]);
      res.json({ 
        total_revenue: (payRes.data || []).reduce((s, p) => s + Number(p.amount || 0), 0), 
        total_pending: (orderRes.data || []).reduce((s, o) => s + Number(o.balance || 0), 0), 
        total_orders: (orderRes.data || []).length, 
        total_clients: clientRes.count || 0 
      });
    } catch (err: any) { res.status(500).json({ error: err.message }); }
  });

  apiRouter.get('/dashboard/top-clients', async (req, res) => {
    try {
      const { data: clients } = await supabase.from('mii_clients').select('id,full_name,organisation');
      const { data: orders } = await supabase.from('mii_orders').select('client,amount');
      const clientMap: Record<string, any> = {};
      (clients || []).forEach((c: any) => { clientMap[c.id] = { ...c, order_count: 0, total_spent: 0 }; });
      (orders || []).forEach((o: any) => { if (clientMap[o.client]) { clientMap[o.client].order_count += 1; clientMap[o.client].total_spent += Number(o.amount || 0); } });
      res.json(Object.values(clientMap).filter((c: any) => c.order_count > 0).sort((a: any, b: any) => b.total_spent - a.total_spent).slice(0, 5));
    } catch (err: any) { res.status(500).json({ error: err.message }); }
  });

  apiRouter.get('/dashboard/overdue', async (req, res) => {
    try {
      const today = new Date().toISOString().split('T')[0];
      const { data, error } = await supabase.from('mii_orders').select('*, client_data:mii_clients(full_name), status_data:mii_order_status(name,color)').lt('due_date', today).not('overall_order_status', 'eq', 6).limit(10);
      if (error) throw error;
      res.json({ data: (data || []).map((o: any) => ({ ...o, client_name: o.client_data?.full_name || 'N/A', status_name: o.status_data?.name || 'Overdue' })) });
    } catch (err: any) { res.status(500).json({ error: err.message }); }
  });

  // Mount API router
  app.use('/api', apiRouter);
  app.all('/api/*', (req, res) => res.status(404).json({ error: `API route ${req.originalUrl} not found` }));

  return app;
}

const appPromise = createExpressApp();

// Start the server locally for development (Fixes the JSON SyntaxError)
const PORT = 3001;
appPromise.then(app => {
  app.listen(PORT, () => {
    console.log(`🚀 Backend Server running at http://localhost:${PORT}`);
  });
});

export default async (req: any, res: any) => {
  const app = await appPromise;
  return app(req, res);
};