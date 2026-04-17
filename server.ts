import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import { createClient } from '@supabase/supabase-js';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Force loading .env from the absolute directory of the server file
// Only load from .env file if we are in a local development environment
if (process.env.NODE_ENV !== 'production' && process.env.NODE_ENV !== 'test') {
  dotenv.config({ path: path.join(process.cwd(), '.env'), override: true });
}

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('❌ CRITICAL: Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. Check Vercel Environment Variables.');
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

// --- Connection Test ---
supabase.from('mii_order_status').select('id', { count: 'exact', head: true }).then(({ error, count }) => {
  if (error) {
    console.error('❌ Supabase Connection Error:', error.message);
  } else {
    console.log(`✅ Supabase Connected Successfully! URL: ${SUPABASE_URL.substring(0, 20)}...`);
    if (count === 0) {
      console.warn('⚠️ Warning: mii_order_status table is empty. UI might not display correctly.');
    } else {
      console.log(`📊 Found ${count} status records in the database.`);
    }
  }
});

// Add a similar check for mii_payments_received
supabase.from('mii_payments_received').select('id', { count: 'exact', head: true }).then(({ error, count }) => {
  if (error) {
    console.error('❌ Supabase Connection Error (mii_payments_received):', error.message);
  } else {
    console.log(`📊 Found ${count} payments records in the database.`);
  }
});



const PAGE_LIMIT = 15;

async function startServer() {
  const app = express();
  app.use(cors());

  // Vercel Debug Logger: Check Function Logs in Vercel Dashboard
  app.use((req, res, next) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
    next();
  });

  app.use(express.json({ limit: '10mb' }));

  // Create an API router to handle all /api routes independently of the prefix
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

    if (pricingType === 1) { // SERVICE BASED (Qty * Rate)
      if (!finalRate && master.rate) { // If rate missing, take service master rate
        finalRate = Number(master.rate);
      }
      finalAmount = Math.round(finalRate * qty * 100) / 100;
    } else if (pricingType === 2) { // FLAT AMOUNT (Manual)
      // Keep finalAmount as passed from client
      if (!finalRate && finalAmount && qty > 0) { // If rate missing, derive for reporting
        finalRate = Math.round((finalAmount / qty) * 100) / 100;
      }
    }

    if (finalRate && !master.rate) {
      await supabase.from('mii_services').update({ rate: finalRate }).eq('id', serviceId);
    }

    return {
      finalRate: Math.max(0, finalRate),
      finalAmount: Math.max(0, finalAmount)
    };
  };

  apiRouter.get('/clients', async (req, res) => {
    try {
      const search = (req.query.search as string || '').trim();
      const isAll = req.query.all === 'true';
      const page = parseInt(req.query.page as string) || 1;
      const limit = PAGE_LIMIT;
      const offset = (page - 1) * limit;

      let request = supabase.from('mii_clients').select('*', { count: 'exact' }).order('full_name', { ascending: true });
      if (search) {
        request = request.or(
          `full_name.ilike.%${search}%,organisation.ilike.%${search}%,email.ilike.%${search}%,phone.ilike.%${search}%`
        );
      }
      if (!isAll) {
        request = request.range(offset, offset + limit - 1);
      }

      const { data, error, count } = await request;
      if (error) throw error;

      console.log(`✅ Fetched ${data?.length || 0} clients.`);
      res.json({
        data: data || [],
        total: count ?? (data?.length || 0),
        page,
        limit,
        pages: isAll ? 1 : Math.ceil((count ?? 0) / limit)
      });
    } catch (err: any) {
      console.error('🔥 GET /api/clients Error:', err.message);
      res.status(500).json({ error: err.message });
    }
  });

  apiRouter.post('/clients', async (req, res) => {
    console.log('📝 Attempting to create client in DB:', SUPABASE_URL?.substring(0, 25));
    console.log('📦 Client Data:', req.body);
    try {
      const { full_name, phone, organisation, email } = req.body;
      
      // Convert empty strings to null to prevent DB constraint issues
      const payload = {
        full_name,
        phone: phone?.trim() || null,
        organisation: organisation?.trim() || null,
        email: email?.trim() || null
      };

      const { data, error } = await supabase.from('mii_clients').insert([payload]).select();
      
      if (error) {
        console.error('❌ Supabase client insert error details:', JSON.stringify(error, null, 2));
        // If it's a primary key violation, give a clearer message
        if (error.code === '23505') {
          return res.status(409).json({ error: 'Database counter mismatch. Please run the SQL sequence fix in Supabase dashboard.', details: error.details });
        }
        return res.status(400).json({ error: error.message });
      }

      const insertedData = data ?? [];
      const insertedId = Array.isArray(insertedData) && insertedData.length ? (insertedData as any[])[0]?.id ?? null : null;
      console.log('✅ Client created successfully with ID:', insertedId);
      res.json({ id: insertedId });
    } catch (err: any) {
      console.error('🔥 Unexpected Server Error:', err);
      res.status(500).json({ error: err.message });
    }
  });

  apiRouter.get('/statuses', async (req, res) => {
    try {
      const { data, error } = await supabase.from('mii_order_status').select('*').order('position');
      if (error) throw error;
      res.json(data || []);
    } catch (err: any) {
      console.error('🔥 GET /api/statuses Error:', err.message);
      res.status(500).json({ error: err.message });
    }
  });

  apiRouter.get('/units', async (req, res) => {
    try {
      const { data, error } = await supabase.from('mii_quantity_unit').select('*');
      if (error) throw error;
      res.json(data || []);
    } catch (err: any) {
      console.error('🔥 GET /api/units Error:', err.message);
      res.status(500).json({ error: err.message });
    }
  });

  apiRouter.get('/services', async (req, res) => {
    try {
      const search = (req.query.search as string || '').trim();
      const isAll = req.query.all === 'true';
      const page = parseInt(req.query.page as string) || 1;
      const limit = PAGE_LIMIT;
      const offset = (page - 1) * limit;

      let request = supabase.from('mii_services').select('*', { count: 'exact' }).order('name', { ascending: true });
      if (search) {
        request = request.ilike('name', `%${search}%`);
      }
      if (!isAll) {
        request = request.range(offset, offset + limit - 1);
      }

      const { data, error, count } = await request;
      if (error) throw error;

      res.json({
        data: data || [],
        total: count ?? (data?.length || 0),
        page,
        limit,
        pages: isAll ? 1 : Math.ceil((count ?? 0) / limit)
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  apiRouter.post('/services', async (req, res) => {
    try {
      const { name, rate, unit } = req.body;
      const { data, error } = await supabase.from('mii_services').insert([{ name, rate, unit }]).select();
      if (error) throw error;
      const insertedData = data ?? [];
      const insertedId = Array.isArray(insertedData) && insertedData.length ? (insertedData as any[])[0]?.id ?? null : null;
      res.json({ id: insertedId });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  apiRouter.patch('/services/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const { name, rate, unit } = req.body;
      const { error } = await supabase.from('mii_services').update({ name, rate, unit }).eq('id', Number(id));
      if (error) throw error;
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  apiRouter.delete('/services/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const { error } = await supabase.from('mii_services').delete().eq('id', Number(id));
      if (error) throw error;
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  apiRouter.get('/orders/:orderId/services', async (req, res) => {
    try {
      const { orderId } = req.params;
      const { data, error } = await supabase
        .from('mii_orders_services')
        .select(`
          *,
          service:mii_services(name),
          unit:mii_quantity_unit(name)
        `)
        .eq('orders_id', Number(orderId));

      if (error) {
        console.error(`❌ Supabase Fetch Error (Order #${orderId}):`, error.message);
        return res.status(500).json({ error: error.message });
      }

      const services = (data || []).map((row: any) => ({
        ...row,
        // Use ?? to ensure 0 stays 0, and only null/undefined becomes default
        quantity: Number(row.quantity ?? 1),
        rate: Number(row.rate ?? 0),
        amount: Number(row.amount ?? 0),
        service_name: row.service?.name || 'Unknown Service',
        unit_name: row.unit?.name || 'Unit'
      }));
      res.json(services);
    } catch (err: any) {
      console.error(`🔥 GET /api/orders/${req.params.orderId}/services Crash:`, err);
      res.status(500).json({ error: err.message });
    }
  });

  apiRouter.post('/orders/:orderId/services', async (req, res) => {
    try {
      const { orderId } = req.params;
      const { services_id, quantity, rate, quantity_unit, description, amount, pricing_type } = req.body;

      const { finalRate, finalAmount } = await normalizeOrderServiceEntry(
        Number(services_id),
        quantity_unit ? Number(quantity_unit) : null,
        Number(pricing_type),
        Number(quantity),
        Number(rate),
        Number(amount)
      );

      const { data, error } = await supabase.from('mii_orders_services').insert([
        {
          orders_id: Number(orderId),
          services_id: Number(services_id),
          quantity: Number(quantity),
          rate: finalRate,
          quantity_unit: quantity_unit ? Number(quantity_unit) : null,
          description,
          amount: finalAmount,
          pricing_type: Number(pricing_type)
        }
      ]).select();
      if (error) throw error;

      await recalculateOrderTotals(Number(orderId));
      const insertedData = data ?? [];
      const insertedId = Array.isArray(insertedData) && insertedData.length ? (insertedData as any[])[0]?.id ?? null : null;
      res.json({ id: insertedId, rate: finalRate, amount: finalAmount });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  apiRouter.patch('/orders/services/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const { services_id, quantity, rate, quantity_unit, description, amount, pricing_type } = req.body;
      const { data: existing, error: existingError } = await supabase
        .from('mii_orders_services')
        .select('orders_id')
        .eq('id', Number(id))
        .single();
      if (existingError) throw existingError;

      const orderId = existing?.orders_id;
      const { finalRate, finalAmount } = await normalizeOrderServiceEntry(
        Number(services_id),
        quantity_unit ? Number(quantity_unit) : null,
        Number(pricing_type),
        Number(quantity),
        Number(rate),
        Number(amount)
      );

      const { error } = await supabase.from('mii_orders_services').update({
        services_id: Number(services_id),
        quantity: Number(quantity),
        rate: finalRate,
        quantity_unit: quantity_unit ? Number(quantity_unit) : null,
        description,
        amount: finalAmount,
        pricing_type: Number(pricing_type)
      }).eq('id', Number(id));
      if (error) throw error;

      await recalculateOrderTotals(Number(orderId));
      res.json({ success: true, rate: finalRate, amount: finalAmount });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  apiRouter.delete('/orders/services/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const { data: service, error: serviceError } = await supabase
        .from('mii_orders_services')
        .select('orders_id')
        .eq('id', Number(id))
        .single();
      if (serviceError) throw serviceError;

      const { error } = await supabase.from('mii_orders_services').delete().eq('id', Number(id));
      if (error) throw error;

      await recalculateOrderTotals(Number(service.orders_id));
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  apiRouter.get('/orders', async (req, res) => {
    try {
      const shop_no = req.query.shop_no as string | undefined;
      const search = req.query.search as string | undefined;
      const statusFilter = req.query.statuses as string | undefined; // comma separated ids
      const timeFilter = req.query.time as string | undefined;
      const fromDate = req.query.from as string | undefined;
      const toDate = req.query.to as string | undefined;

      const page = parseInt(req.query.page as string) || 1;
      const limit = PAGE_LIMIT;
      const offset = (page - 1) * limit;

      // Base query for both data and totals
      const buildBaseQuery = () => {
        let query = supabase.from('mii_orders').select('*');
        
        if (shop_no) query = query.eq('shop_no', Number(shop_no));
        
        if (search) {
          query = query.or(`id.eq.${parseInt(search) || 0},client_full_name.ilike.%${search}%,client_phone.ilike.%${search}%`);
        }

        if (statusFilter) {
          const ids = statusFilter.split(',').map(Number);
          query = query.in('overall_order_status', ids);
        }

        // Date filtering
        const now = new Date();
        if (timeFilter && timeFilter !== 'All') {
          let start = new Date();
          let end = new Date();
          if (timeFilter === 'Today') { start.setHours(0,0,0,0); end.setHours(23,59,59,999); }
          else if (timeFilter === 'Yesterday') { start.setDate(start.getDate()-1); start.setHours(0,0,0,0); end = new Date(start); end.setHours(23,59,59,999); }
          // ... apply other time filters
          query = query.gte('order_date', start.toISOString()).lte('order_date', end.toISOString());
        } else if (fromDate && toDate) {
          query = query.gte('order_date', fromDate).lte('order_date', toDate);
        }

        return query;
      };

      // 1. Get Totals for the Filtered set
      const statsQuery = buildBaseQuery().select('amount, advance, balance', { count: 'exact' });
      const { data: statsData, error: statsError, count: totalCount } = await statsQuery;
      if (statsError) throw statsError;

      const totals = (statsData || []).reduce((acc, curr) => ({
        totalBilled: acc.totalBilled + (Number(curr.amount) || 0),
        totalAdvance: acc.totalAdvance + (Number(curr.advance) || 0),
        totalBalance: acc.totalBalance + (Number(curr.balance) || 0)
      }), { totalBilled: 0, totalAdvance: 0, totalBalance: 0 });

      // 2. Get Paginated Data
      let dataRequest = buildBaseQuery()
        .select('*, client_data:mii_clients!client(id,full_name), status_data:mii_order_status!overall_order_status(id,name,color)')
        .order('order_date', { ascending: false })
        .range(offset, offset + limit - 1);

      const { data, error: dataError, count } = await dataRequest;
      if (dataError) throw dataError;

      const parsedOrders = (data || []).map((o: any) => ({
        ...o,
        client_id: o.client,
        client_name: o.client_data?.full_name || 'N/A',
        status_id: o.overall_order_status,
        status_name: o.status_data?.name || 'Pending',
        client: o.client_data,
        status: o.status_data,
      }));

      res.json({
        data: parsedOrders,
        total: totalCount ?? (statsData?.length || 0),
        stats: totals,
        page,
        limit,
        pages: Math.max(1, Math.ceil((statsData?.length || 0) / limit))
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // New Endpoint for Correct KPI Totals
  apiRouter.get('/orders/stats/:shop_no', async (req, res) => {
    try {
      const { shop_no } = req.params;
      console.log(`📊 Fetching stats for shop: ${shop_no}`);
      
      const { data, error } = await supabase
        .from('mii_orders')
        .select('amount, advance, balance')
        .eq('shop_no', Number(shop_no));

      if (error) {
        console.error('❌ Stats Fetch Error:', error);
        throw error;
      }

      const stats = (data || []).reduce((acc, curr) => ({
        totalBilled: acc.totalBilled + (parseFloat(curr.amount) || 0),
        totalAdvance: acc.totalAdvance + (parseFloat(curr.advance) || 0),
        totalBalance: acc.totalBalance + (parseFloat(curr.balance) || 0)
      }), { totalBilled: 0, totalAdvance: 0, totalBalance: 0 });

      res.json(stats);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  apiRouter.get('/orders/all', async (req, res) => {
    try {
      const isAll = req.query.all === 'true';
      const page = parseInt(req.query.page as string) || 1;
      const limit = PAGE_LIMIT;
      const offset = (page - 1) * limit;

      const { count, error: countError } = await supabase.from('mii_orders').select('id', { count: 'exact', head: true });
      if (countError) throw countError;

      let request = supabase
        .from('mii_orders')
        .select('*, client_data:mii_clients(id,full_name), status_data:mii_order_status(id,name,color)')
        .order('order_date', { ascending: false });
      if (!isAll) {
        request = request.range(offset, offset + limit - 1);
      }

      const { data, error } = await request;
      if (error) throw error;

      const parsedOrders = (data || []).map((o: any) => ({
        ...o,
        client_id: o.client,
        client_name: o.client_data?.full_name || '',
        status_id: o.overall_order_status,
        status_name: o.status_data?.name || '',
        client: o.client_data,
        status: o.status_data,
      }));

      res.json({
        data: parsedOrders,
        total: count ?? 0,
        page: isAll ? 1 : page,
        limit: isAll ? (count ?? 0) : limit,
        pages: isAll ? 1 : Math.ceil((count ?? 0) / limit)
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  apiRouter.post('/orders', async (req, res) => {
    try {
      const { order_date, client_id, amount, advance, due_date, design_value, status_id, shop_no } = req.body;
      const balance = Number(amount || 0) - Number(advance || 0);
      const { data, error } = await supabase.from('mii_orders').insert([
        {
          order_date,
          client: client_id,
          amount,
          advance,
          balance,
          due_date,
          design_value,
          overall_order_status: status_id,
          shop_no: shop_no || 1
        }
      ]).select();
      if (error) throw error;
      const insertedData = data ?? [];
      const insertedId = Array.isArray(insertedData) && insertedData.length ? (insertedData as any[])[0]?.id ?? null : null;
      res.json({ id: insertedId });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  apiRouter.patch('/orders/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const updates: any = { ...req.body };

      if (updates.client_id !== undefined) {
        updates.client = updates.client_id;
        delete updates.client_id;
      }
      if (updates.status_id !== undefined) {
        updates.overall_order_status = updates.status_id;
        delete updates.status_id;
      }

      if (updates.amount !== undefined || updates.advance !== undefined) {
        const { data: existing, error: existingError } = await supabase.from('mii_orders').select('amount, advance').eq('id', Number(id)).single();
        if (existingError) throw existingError;
        const newAmount = updates.amount !== undefined ? updates.amount : existing.amount;
        const newAdvance = updates.advance !== undefined ? updates.advance : existing.advance;
        updates.balance = Number(newAmount || 0) - Number(newAdvance || 0);
      }

      if (updates.items !== undefined) {
        updates.items = JSON.stringify(updates.items);
      }

      console.log(`📝 Updating Order #${id} with:`, updates);
      const { error } = await supabase.from('mii_orders').update(updates).eq('id', Number(id));
      if (error) {
        console.error('❌ Update Error:', error.message);
        throw error;
      }
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  apiRouter.delete('/orders/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const [{ error: deleteServicesError }, { error: deletePaymentsError }, { error: deleteOrderError }] = await Promise.all([
        supabase.from('mii_orders_services').delete().eq('orders_id', Number(id)),
        supabase.from('mii_payments_received').delete().eq('order_id', Number(id)),
        supabase.from('mii_orders').delete().eq('id', Number(id))
      ] as any);
      if (deleteServicesError || deletePaymentsError || deleteOrderError) {
        throw deleteServicesError || deletePaymentsError || deleteOrderError;
      }
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  apiRouter.get('/reports/overall', async (req, res) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = PAGE_LIMIT;
      const offset = (page - 1) * limit;
      const selectedStatusId = Number(req.query.status_id) || null;

      let countRequest = supabase
        .from('mii_orders')
        .select('id', { count: 'exact', head: true });
        
      let dataRequest = supabase
        .from('mii_orders')
        .select('*, client_data:mii_clients(id,full_name,email,phone,organisation), status_data:mii_order_status(id,name,color)');

      if (selectedStatusId) {
        countRequest = countRequest.eq('overall_order_status', selectedStatusId);
        dataRequest = dataRequest.eq('overall_order_status', selectedStatusId);
      }

      const [{ count, error: countError }, { data: orders, error: ordersError }] = await Promise.all([
        countRequest as any,
        dataRequest
          .order('overall_order_status', { ascending: false })
          .order('due_date', { ascending: true })
          .range(offset, offset + limit - 1) as any
      ] as any);
      if (countError) throw countError;
      if (ordersError) throw ordersError;

      const orderIds = (orders || []).map((order: any) => order.id).filter(Boolean);
      const { data: serviceRows, error: serviceError } = await (orderIds.length > 0 ? supabase
        .from('mii_orders_services')
        .select('orders_id, service:mii_services(name)')
        .in('orders_id', orderIds) : Promise.resolve({ data: [], error: null }));
      if (serviceError) throw serviceError;

      const itemsByOrder: Record<number, string[]> = {};
      (serviceRows || []).forEach((row: any) => {
        const orderId = row.orders_id;
        itemsByOrder[orderId] = itemsByOrder[orderId] || [];
        if (row.service && (row.service as any).name) {
          itemsByOrder[orderId].push((row.service as any).name);
        }
      });

      const { data: statuses, error: statusesError } = await supabase
        .from('mii_order_status')
        .select('id,name,color')
        .order('position');
      if (statusesError) throw statusesError;

      const statusCounts = await Promise.all(
        (statuses || [])
          .map(async (status: any) => {
            const { count: statusCount, error: statusError } = await supabase
              .from('mii_orders')
              .select('id', { count: 'exact', head: true })
              .eq('overall_order_status', status.id);
            if (statusError) throw statusError;
            return {
              status_id: status.id,
              status_name: status.name,
              status_color: status.color,
              count: statusCount || 0
            };
          })
      );

      const parsed = (orders || []).map((row: any) => ({
        ...row,
        items: itemsByOrder[row.id] || [],
        client_full_name: row.client_data?.full_name || '',
        client_email: row.client_data?.email || '',
        client_phone: row.client_data?.phone || '',
        organisation: row.client_data?.organisation || '',
        status_name: row.status_data?.name || '',
        status_color: row.status_data?.color || '',
        client: row.client_data,
        status: row.status_data
      }));

      res.json({
        data: parsed,
        total: count ?? 0,
        page,
        limit,
        pages: Math.max(1, Math.ceil((count ?? 0) / limit)),
        statusCounts
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  apiRouter.get('/payments', async (req, res) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = PAGE_LIMIT;
      const offset = (page - 1) * limit;

      const [{ count, error: countError }, { data: payments, error: paymentsError }] = await Promise.all([
        supabase.from('mii_payments_received').select('id', { count: 'exact', head: true }),
        supabase
          .from('mii_payments_received')
          .select('*, order_details:mii_orders(id, client_data:mii_clients(full_name, organisation)), receiver:mii_users!received_by(full_name)')
          .order('date', { ascending: false })
          .range(offset, offset + limit - 1)
      ] as any);
      if (countError) throw countError;
      if (paymentsError) throw paymentsError;

      const normalizedPayments = (payments || []).map((payment: any) => ({
        ...payment,
        received_by_name: payment.receiver?.full_name || 'System',
        client_name: payment.order_details?.client_data?.full_name || 'N/A',
        client_organisation: payment.order_details?.client_data?.organisation || ''
      }));

      res.json({
        data: normalizedPayments,
        total: count ?? 0,
        page,
        limit,
        pages: Math.ceil((count ?? 0) / limit)
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  apiRouter.get('/orders/:orderId/payments', async (req, res) => {
    try {
      const { orderId } = req.params;
      const { data, error } = await supabase
        .from('mii_payments_received')
        .select('*, order_details:mii_orders(id, client_data:mii_clients(full_name, organisation)), receiver:mii_users!received_by(full_name)')
        .eq('order_id', Number(orderId))
        .order('date', { ascending: false });
      if (error) throw error;

      const payments = (data || []).map((payment: any) => ({
        ...payment,
        received_by_name: payment.receiver?.full_name || 'System',
        client_name: payment.order_details?.client_data?.full_name || 'N/A',
        client_organisation: payment.order_details?.client_data?.organisation || ''
      }));
      res.json(payments);
    } catch (err: any) {
      console.error(`🔥 GET /api/orders/${req.params.orderId}/services Crash:`, err);
      res.status(500).json({ error: err.message });
    }
  });

  apiRouter.post('/payments', async (req, res) => {
    try {
      const { order_id, amount, date, received_by, description } = req.body;
      const { data, error } = await supabase.from('mii_payments_received').insert([
        { order_id, amount, date, received_by, description }
      ]).select();
      if (error) throw error;

      await recalculateOrderTotals(Number(order_id));
      const insertedData = data ?? [];
      const insertedId = Array.isArray(insertedData) && insertedData.length ? (insertedData as any[])[0]?.id ?? null : null;
      res.json({ id: insertedId });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  apiRouter.delete('/payments/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const { data: payment, error: paymentError } = await supabase
        .from('mii_payments_received')
        .select('order_id')
        .eq('id', Number(id))
        .single();
      if (paymentError) throw paymentError;

      const { error } = await supabase.from('mii_payments_received').delete().eq('id', Number(id));
      if (error) throw error;

      await recalculateOrderTotals(Number(payment.order_id));
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  apiRouter.get('/users', async (req, res) => {
    try {
      const { data, error } = await supabase.from('mii_users').select('*');
      if (error) throw error;
      console.log(`✅ Fetched ${data?.length || 0} users.`);
      res.json(data || []);
    } catch (err: any) {
      console.error('🔥 GET /api/users Error:', err.message);
      res.status(500).json({ error: err.message });
    }
  });

  apiRouter.post('/users/sync', async (req, res) => {
    try {
      const { username, full_name } = req.body;
      if (!username) {
        return res.status(400).json({ error: 'username is required' });
      }

      const { data: existing, error: existingError } = await supabase
        .from('mii_users')
        .select('*')
        .eq('username', username)
        .single();
      if (existingError && existingError.code !== 'PGRST116') throw existingError;

      if (existing) {
        const { error: updateError } = await supabase.from('mii_users').update({ full_name }).eq('username', username);
        if (updateError) throw updateError;
        return res.json({ success: true, id: existing.id });
      }

      const { data, error } = await supabase.from('mii_users').insert([{ username, full_name: full_name || username }]).select();
      if (error) throw error;
      const insertedData = data ?? [];
      const insertedId = Array.isArray(insertedData) && insertedData.length ? (insertedData as any[])[0]?.id ?? null : null;
      res.json({ success: true, id: insertedId });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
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
    } catch (err: any) {
      console.error('Dashboard stats error:', err);
      res.status(500).json({ error: err.message });
    }
  });

  apiRouter.get('/dashboard/summary', async (req, res) => {
    try {
      const [payRes, orderRes, clientRes] = await Promise.all([
        supabase.from('mii_payments_received').select('amount'),
        supabase.from('mii_orders').select('balance'),
        supabase.from('mii_clients').select('id', { count: 'exact' })
      ]);
      if (payRes.error) throw payRes.error;
      if (orderRes.error) throw orderRes.error;
      if (clientRes.error) throw clientRes.error;

      const total_revenue = (payRes.data || []).reduce((sum: number, p: any) => sum + Number(p.amount || 0), 0);
      const total_pending = (orderRes.data || []).reduce((sum: number, o: any) => sum + Number(o.balance || 0), 0);
      const total_orders = (orderRes.data || []).length;
      const total_clients = clientRes.count || 0;

      res.json({ total_revenue, total_pending, total_orders, total_clients });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  apiRouter.get('/dashboard/top-clients', async (req, res) => {
    try {
      const { data: clients, error: clientsError } = await supabase.from('mii_clients').select('id,full_name,organisation');
      if (clientsError) throw clientsError;

      const { data: orders, error: ordersError } = await supabase.from('mii_orders').select('client,amount');
      if (ordersError) throw ordersError;

      const clientMap: Record<string, any> = {};
      (clients || []).forEach((client: any) => {
        clientMap[client.id] = {
          id: client.id,
          full_name: client.full_name,
          organisation: client.organisation,
          order_count: 0,
          total_spent: 0
        };
      });

      (orders || []).forEach((order: any) => {
        const row = clientMap[order.client];
        if (row) {
          row.order_count += 1;
          row.total_spent += Number(order.amount || 0);
        }
      });

      const topClients = Object.values(clientMap)
        .filter((client: any) => client.order_count > 0)
        .sort((a: any, b: any) => b.total_spent - a.total_spent)
        .slice(0, 5);

      res.json(topClients);
    } catch (err: any) {
      console.error('Top clients error:', err);
      res.status(500).json({ error: err.message });
    }
  });

  apiRouter.get('/dashboard/revenue-chart', async (req, res) => {
    try {
      const { data: payments, error } = await supabase.from('mii_payments_received').select('amount,date');
      if (error) throw error;

      const months = Array.from({ length: 6 }, (_, idx) => {
        const current = new Date();
        const month = new Date(current.getFullYear(), current.getMonth() - 5 + idx, 1);
        return {
          month,
          label: month.toLocaleString('default', { month: 'short', year: 'numeric' })
        };
      });

      const chartData = months.map(({ month, label }) => {
        const revenue = (payments || [])
          .filter((payment: any) => {
            const paymentDate = new Date(payment.date || '');
            return (
              paymentDate.getFullYear() === month.getFullYear() &&
              paymentDate.getMonth() === month.getMonth()
            );
          })
          .reduce((sum: number, payment: any) => sum + Number(payment.amount || 0), 0);
        return { month: label, revenue };
      });

      res.json(chartData);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  apiRouter.get('/dashboard/overdue', async (req, res) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = PAGE_LIMIT;
      const offset = (page - 1) * limit;
      const today = new Date().toISOString().split('T')[0];

      const [{ count, error: countError }, { data: overdue, error: overdueError }] = await Promise.all([
        supabase
          .from('mii_orders')
          .select('id', { count: 'exact', head: true })
          .lt('due_date', today)
          .not('overall_order_status', 'eq', 6),
        supabase
          .from('mii_orders')
          .select('*, client_data:mii_clients(id,full_name,organisation,phone,email), status_data:mii_order_status(id,name,color)')
          .lt('due_date', today)
          .not('overall_order_status', 'eq', 6)
          .order('due_date', { ascending: true })
          .range(offset, offset + limit - 1)
      ] as any);
      if (countError) throw countError;
      if (overdueError) throw overdueError;

      const parsedOverdue = (overdue || []).map((o: any) => ({
        ...o,
        client_id: o.client,
        status_id: o.overall_order_status,
        client_name: o.client_data?.full_name || '',
        client_organisation: o.client_data?.organisation || '',
        client_phone: o.client_data?.phone || '',
        client_email: o.client_data?.email || '',
        status: o.status_data,
        client: o.client_data
      }));

      res.json({
        data: parsedOverdue,
        total: count ?? 0,
        page,
        limit,
        pages: Math.max(1, Math.ceil((count ?? 0) / limit))
      });
    } catch (err: any) {
      console.error('Overdue orders error:', err);
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/favicon.ico', (req, res) => {
    res.status(204).send();
  });

  // Mount the API router
  app.use('/api', apiRouter);

  // API 404 Guard: Catches all unmatched /api routes and returns JSON.
  app.all('/api/*', (req, res) => {
    res.status(404).json({ error: `API Route ${req.originalUrl} not found` });
  });

  app.use(express.static(path.join(process.cwd(), 'public')));

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({ server: { middlewareMode: true }, appType: 'spa' });
    app.use(vite.middlewares);
  } else {
    // Use process.cwd() for reliable pathing in Vercel
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    console.error('🔥 SERVER ERROR:', err);
    console.error('🔥 Server Error Details:', err.message || err);
    res.status(500).json({ error: err.message || 'Internal Server Error' });
  });

  // Permanent Port Conflict Fix
  if (!process.env.VERCEL) {
    const args = process.argv.slice(2);
    const portArgIdx = args.indexOf('--port');
    const cliPort = portArgIdx !== -1 ? parseInt(args[portArgIdx + 1], 10) : NaN;
    const initialPort = !isNaN(cliPort) ? cliPort : (process.env.PORT ? Number(process.env.PORT) : 0);

    const startListening = (port: number) => {
      const server = app.listen(port, '0.0.0.0')
        .on('listening', () => {
          const addr = server.address();
          const actualPort = typeof addr === 'object' ? addr?.port : port;
          console.log(`✅ Server running on port ${actualPort} [${process.env.NODE_ENV}]`);
        })
        .on('error', (err: any) => {
          if (err.code === 'EADDRINUSE' && process.env.NODE_ENV !== 'production') {
            console.warn(`⚠️ Port ${port} is in use, trying ${port + 1}...`);
            startListening(port + 1);
          } else {
            console.error('🔥 Server start error:', err);
            if (process.env.NODE_ENV === 'production') process.exit(1);
          }
        });
    };
    startListening(initialPort);
  }

  return app;
}

const serverPromise = startServer().catch(err => {
  console.error("🔥 CRITICAL: Failed to initialize Express app:", err);
  return null;
});

export default async (req: any, res: any) => {
  // Mandatory Vercel Heartbeat for Debugging - Check Logs tab in Vercel
  console.log(`[VERCEL] Received ${req.method} ${req.url}`);

  const app = await serverPromise;
  if (!app) {
    return res.status(500).json({ error: "Express server failed to start." });
  }

  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseKey) {
    console.error("🔥 ERROR: Supabase credentials missing in Vercel environment!");
    return res.status(500).json({ 
      error: "Missing Configuration", 
      details: "Ensure SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are set in Vercel Project Settings." 
    });
  }

  return app(req, res);
};
