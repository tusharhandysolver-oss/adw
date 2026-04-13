import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import { createClient } from '@supabase/supabase-js';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in environment variables');
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
const PAGE_LIMIT = 15;

async function startServer() {
  const app = express();
  app.use(cors());
  app.use(express.json());

  const PORT = 3000;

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
      .eq('order', orderId);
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
      if (!finalRate && master.rate) {
        finalRate = Number(master.rate);
      }
      if (!finalAmount && finalRate && qty) {
        finalAmount = Math.round(finalRate * qty * 100) / 100;
      }
    } else if (pricingType === 2) {
      if (!finalRate && finalAmount && qty) {
        finalRate = Math.round((finalAmount / qty) * 100) / 100;
      }
      if (!finalAmount && finalRate && qty) {
        finalAmount = Math.round(finalRate * qty * 100) / 100;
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

  app.get('/api/clients', async (req, res) => {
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

  app.post('/api/clients', async (req, res) => {
    try {
      const { full_name, phone, organisation, email } = req.body;
      const { data, error } = await supabase.from('mii_clients').insert([{ full_name, phone, organisation, email }]);
      if (error) throw error;
      const insertedData = data ?? [];
      const insertedId = Array.isArray(insertedData) && insertedData.length ? (insertedData as any[])[0]?.id ?? null : null;
      res.json({ id: insertedId });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/statuses', async (req, res) => {
    try {
      const { data, error } = await supabase.from('mii_order_statuses').select('*').order('position');
      if (error) throw error;
      res.json(data || []);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/units', async (req, res) => {
    try {
      const { data, error } = await supabase.from('mii_quantity_unit').select('*');
      if (error) throw error;
      res.json(data || []);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/services', async (req, res) => {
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

  app.post('/api/services', async (req, res) => {
    try {
      const { name, rate, unit } = req.body;
      const { data, error } = await supabase.from('mii_services').insert([{ name, rate, unit }]);
      if (error) throw error;
      const insertedData = data ?? [];
      const insertedId = Array.isArray(insertedData) && insertedData.length ? (insertedData as any[])[0]?.id ?? null : null;
      res.json({ id: insertedId });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.patch('/api/services/:id', async (req, res) => {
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

  app.delete('/api/services/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const { error } = await supabase.from('mii_services').delete().eq('id', Number(id));
      if (error) throw error;
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/orders/:orderId/services', async (req, res) => {
    try {
      const { orderId } = req.params;
      const { data, error } = await supabase
        .from('mii_orders_services')
        .select('id, orders_id, services_id, quantity, rate, quantity_unit, description, amount, pricing_type, mii_services(name), mii_quantity_unit(name)')
        .eq('orders_id', Number(orderId));
      if (error) throw error;

      const services = (data || []).map((row: any) => ({
        ...row,
        service_name: row.mii_services?.name || '',
        unit_name: row.mii_quantity_unit?.name || ''
      }));
      res.json(services);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/orders/:orderId/services', async (req, res) => {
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
      ]);
      if (error) throw error;

      await recalculateOrderTotals(Number(orderId));
      const insertedData = data ?? [];
      const insertedId = Array.isArray(insertedData) && insertedData.length ? (insertedData as any[])[0]?.id ?? null : null;
      res.json({ id: insertedId, rate: finalRate, amount: finalAmount });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.patch('/api/orders/services/:id', async (req, res) => {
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

  app.delete('/api/orders/services/:id', async (req, res) => {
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

  app.get('/api/orders', async (req, res) => {
    try {
      const shop_no = req.query.shop_no as string | undefined;
      const page = parseInt(req.query.page as string) || 1;
      const limit = PAGE_LIMIT;
      const offset = (page - 1) * limit;

      let countRequest = supabase.from('mii_orders').select('id', { count: 'exact', head: true });
      let dataRequest = supabase
        .from('mii_orders')
        .select('*, mii_clients(id,full_name)')
        .order('order_date', { ascending: false });

      if (shop_no) {
        countRequest = countRequest.eq('shop_no', Number(shop_no));
        dataRequest = dataRequest.eq('shop_no', Number(shop_no));
      }

      const [{ count, error: countError }, { data, error: dataError }] = await Promise.all([
        countRequest,
        dataRequest.range(offset, offset + limit - 1)
      ] as any);
      if (countError) throw countError;
      if (dataError) throw dataError;

      const parsedOrders = (data || []).map((o: any) => ({
        ...o,
        client_id: o.client,
        client_name: o.mii_clients?.full_name || '',
        status_id: o.overall_order_status,
        items: []
      }));

      res.json({
        data: parsedOrders,
        total: count ?? 0,
        page,
        limit,
        pages: Math.ceil((count ?? 0) / limit)
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/orders/all', async (req, res) => {
    try {
      const isAll = req.query.all === 'true';
      const page = parseInt(req.query.page as string) || 1;
      const limit = PAGE_LIMIT;
      const offset = (page - 1) * limit;

      const { count, error: countError } = await supabase.from('mii_orders').select('id', { count: 'exact', head: true });
      if (countError) throw countError;

      let request = supabase
        .from('mii_orders')
        .select('*, mii_clients(id,full_name)')
        .order('order_date', { ascending: false });
      if (!isAll) {
        request = request.range(offset, offset + limit - 1);
      }

      const { data, error } = await request;
      if (error) throw error;

      const parsedOrders = (data || []).map((o: any) => ({
        ...o,
        client_id: o.client,
        client_name: o.mii_clients?.full_name || '',
        status_id: o.overall_order_status,
        items: []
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

  app.post('/api/orders', async (req, res) => {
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
      ]);
      if (error) throw error;
      const insertedData = data ?? [];
      const insertedId = Array.isArray(insertedData) && insertedData.length ? (insertedData as any[])[0]?.id ?? null : null;
      res.json({ id: insertedId });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.patch('/api/orders/:id', async (req, res) => {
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

      const { error } = await supabase.from('mii_orders').update(updates).eq('id', Number(id));
      if (error) throw error;
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.delete('/api/orders/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const [{ error: deleteServicesError }, { error: deletePaymentsError }, { error: deleteOrderError }] = await Promise.all([
        supabase.from('mii_orders_services').delete().eq('orders_id', Number(id)),
        supabase.from('mii_payments_received').delete().eq('order', Number(id)),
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

  app.get('/api/reports/overall', async (req, res) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = PAGE_LIMIT;
      const offset = (page - 1) * limit;
      const selectedStatusId = Number(req.query.status_id) || null;

      let countRequest = supabase
        .from('mii_orders')
        .select('id', { count: 'exact', head: true })
        .neq('overall_order_status', 1)
        .not('overall_order_status', 'is', null);
      let dataRequest = supabase
        .from('mii_orders')
        .select('*, mii_clients(id,full_name,email,phone,organisation), mii_order_statuses(name,color)')
        .neq('overall_order_status', 1)
        .not('overall_order_status', 'is', null)
        .order('overall_order_status', { ascending: false })
        .order('due_date', { ascending: true });

      if (selectedStatusId) {
        countRequest = countRequest.eq('overall_order_status', selectedStatusId);
        dataRequest = dataRequest.eq('overall_order_status', selectedStatusId);
      }

      const [{ count, error: countError }, { data: orders, error: ordersError }] = await Promise.all([
        countRequest,
        dataRequest.range(offset, offset + limit - 1)
      ] as any);
      if (countError) throw countError;
      if (ordersError) throw ordersError;

      const orderIds = (orders || []).map((order: any) => order.id).filter(Boolean);
      const { data: serviceRows, error: serviceError } = await supabase
        .from('mii_orders_services')
        .select('orders_id, mii_services(name)')
        .in('orders_id', orderIds);
      if (serviceError) throw serviceError;

      const itemsByOrder: Record<number, string[]> = {};
      (serviceRows || []).forEach((row: any) => {
        const orderId = row.orders_id;
        itemsByOrder[orderId] = itemsByOrder[orderId] || [];
        if (row.mii_services?.name) {
          itemsByOrder[orderId].push(row.mii_services.name);
        }
      });

      const { data: statuses, error: statusesError } = await supabase
        .from('mii_order_statuses')
        .select('id,name,color')
        .order('position');
      if (statusesError) throw statusesError;

      const statusCounts = await Promise.all(
        (statuses || [])
          .filter((status: any) => status.id !== 1)
          .map(async (status: any) => {
            const { count: statusCount, error: statusError } = await supabase
              .from('mii_orders')
              .select('id', { count: 'exact', head: true })
              .eq('overall_order_status', status.id)
              .neq('overall_order_status', 1)
              .not('overall_order_status', 'is', null);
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
        client_full_name: row.mii_clients?.full_name || '',
        client_email: row.mii_clients?.email || '',
        client_phone: row.mii_clients?.phone || '',
        organisation: row.mii_clients?.organisation || '',
        status_name: row.mii_order_statuses?.name || '',
        status_color: row.mii_order_statuses?.color || ''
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

  app.get('/api/payments', async (req, res) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = PAGE_LIMIT;
      const offset = (page - 1) * limit;

      const [{ count, error: countError }, { data: payments, error: paymentsError }] = await Promise.all([
        supabase.from('mii_payments_received').select('id', { count: 'exact', head: true }),
        supabase
          .from('mii_payments_received')
          .select('*, user(full_name)')
          .order('date', { ascending: false })
          .range(offset, offset + limit - 1)
      ] as any);
      if (countError) throw countError;
      if (paymentsError) throw paymentsError;

      const normalizedPayments = (payments || []).map((payment: any) => ({
        ...payment,
        received_by_name: payment.user?.full_name || ''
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

  app.get('/api/orders/:orderId/payments', async (req, res) => {
    try {
      const { orderId } = req.params;
      const { data, error } = await supabase
        .from('mii_payments_received')
        .select('*, user(full_name)')
        .eq('order', Number(orderId))
        .order('date', { ascending: false });
      if (error) throw error;

      const payments = (data || []).map((payment: any) => ({
        ...payment,
        received_by_name: payment.user?.full_name || ''
      }));
      res.json(payments);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/payments', async (req, res) => {
    try {
      const { order, amount, date, received_by, description } = req.body;
      const { data, error } = await supabase.from('mii_payments_received').insert([
        { order, amount, date, received_by, description }
      ]);
      if (error) throw error;

      await recalculateOrderTotals(Number(order));
      const insertedData = data ?? [];
      const insertedId = Array.isArray(insertedData) && insertedData.length ? (insertedData as any[])[0]?.id ?? null : null;
      res.json({ id: insertedId });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.delete('/api/payments/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const { data: payment, error: paymentError } = await supabase
        .from('mii_payments_received')
        .select('order')
        .eq('id', Number(id))
        .single();
      if (paymentError) throw paymentError;

      const { error } = await supabase.from('mii_payments_received').delete().eq('id', Number(id));
      if (error) throw error;

      await recalculateOrderTotals(Number(payment.order));
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/users', async (req, res) => {
    try {
      const { data, error } = await supabase.from('user').select('*');
      if (error) throw error;
      res.json(data || []);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/users/sync', async (req, res) => {
    try {
      const { username, full_name } = req.body;
      if (!username) {
        return res.status(400).json({ error: 'username is required' });
      }

      const { data: existing, error: existingError } = await supabase
        .from('user')
        .select('*')
        .eq('username', username)
        .single();
      if (existingError && existingError.code !== 'PGRST116') throw existingError;

      if (existing) {
        const { error: updateError } = await supabase.from('user').update({ full_name }).eq('username', username);
        if (updateError) throw updateError;
        return res.json({ success: true, id: existing.id });
      }

      const { data, error } = await supabase.from('user').insert([{ username, full_name: full_name || username }]);
      if (error) throw error;
      const insertedData = data ?? [];
      const insertedId = Array.isArray(insertedData) && insertedData.length ? (insertedData as any[])[0]?.id ?? null : null;
      res.json({ success: true, id: insertedId });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/dashboard/stats', async (req, res) => {
    try {
      const { data: statuses, error: statusesError } = await supabase
        .from('mii_order_statuses')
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

  app.get('/api/dashboard/summary', async (req, res) => {
    try {
      const [{ data: payments, error: paymentError }, { data: orders, error: orderError }, { data: clients, error: clientError }] = await Promise.all([
        supabase.from('mii_payments_received').select('amount'),
        supabase.from('mii_orders').select('balance'),
        supabase.from('mii_clients').select('id', { count: 'exact', head: true })
      ] as any);
      if (paymentError) throw paymentError;
      if (orderError) throw orderError;
      if (clientError) throw clientError;

      const total_revenue = (payments || []).reduce((sum: number, payment: any) => sum + Number(payment.amount || 0), 0);
      const total_pending = (orders || []).reduce((sum: number, order: any) => sum + Number(order.balance || 0), 0);
      const total_orders = (orders || []).length;
      const total_clients = clients?.length ?? 0;

      res.json({ total_revenue, total_pending, total_orders, total_clients });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/dashboard/top-clients', async (req, res) => {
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

  app.get('/api/dashboard/revenue-chart', async (req, res) => {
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

  app.get('/api/dashboard/overdue', async (req, res) => {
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
          .select('*, mii_clients(id,full_name,organisation,phone,email)')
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
        client_name: o.mii_clients?.full_name || '',
        client_organisation: o.mii_clients?.organisation || '',
        client_phone: o.mii_clients?.phone || '',
        client_email: o.mii_clients?.email || '',
        items: []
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

  app.use(express.static(path.join(__dirname, 'public')));

  app.get('/favicon.ico', (req, res) => {
    res.status(204).send();
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({ server: { middlewareMode: true }, appType: 'spa' });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    console.error(err.stack);
    res.status(500).json({ error: err.message || 'Internal Server Error' });
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
