import express from 'express';
import cors from 'cors';
import Database from 'better-sqlite3';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const db = new Database('adw.db');

// Initialize tables
db.exec(`
  CREATE TABLE IF NOT EXISTS mii_clients (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by INTEGER,
    updated_by INTEGER,
    email TEXT,
    phone TEXT,
    full_name TEXT,
    organisation TEXT
  );

  CREATE TABLE IF NOT EXISTS mii_order_statuses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    color TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS mii_orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_date TEXT,
    client_id INTEGER,
    amount REAL,
    advance REAL,
    balance REAL,
    due_date TEXT,
    design_value REAL,
    status_id INTEGER,
    shop_no INTEGER DEFAULT 1,
    items TEXT, -- JSON string
    FOREIGN KEY (client_id) REFERENCES mii_clients (id),
    FOREIGN KEY (status_id) REFERENCES mii_order_statuses (id)
  );

  CREATE TABLE IF NOT EXISTS mii_payments_received (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by INTEGER,
    updated_by INTEGER,
    "order" INTEGER,
    amount REAL,
    date TEXT,
    received_by INTEGER,
    description TEXT,
    FOREIGN KEY ("order") REFERENCES mii_orders (id)
  );

  CREATE TABLE IF NOT EXISTS mii_quantity_unit (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS mii_services (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by INTEGER,
    updated_by INTEGER,
    name TEXT,
    rate REAL,
    unit INTEGER,
    FOREIGN KEY (unit) REFERENCES mii_quantity_unit (id)
  );

  CREATE TABLE IF NOT EXISTS mii_orders_services (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by INTEGER,
    updated_by INTEGER,
    orders_id INTEGER,
    services_id INTEGER,
    quantity REAL,
    rate REAL,
    quantity_unit INTEGER,
    description TEXT,
    amount REAL,
    pricing_type INTEGER,
    FOREIGN KEY (orders_id) REFERENCES mii_orders (id),
    FOREIGN KEY (services_id) REFERENCES mii_services (id),
    FOREIGN KEY (quantity_unit) REFERENCES mii_quantity_unit (id)
  );

  CREATE TABLE IF NOT EXISTS user (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE,
    full_name TEXT
  );
`);

// Seed default users if empty
const userCount = db.prepare('SELECT count(*) as count FROM user').get() as { count: number };
if (userCount.count === 0) {
  const insertUser = db.prepare('INSERT INTO user (username, full_name) VALUES (?, ?)');
  const defaultUsers = [
    { username: 'admin', full_name: 'Administrator' },
    { username: 'tushar', full_name: 'Tushar' },
    { username: 'staff', full_name: 'Staff Member' }
  ];
  for (const u of defaultUsers) {
    insertUser.run(u.username, u.full_name);
  }
}

// Migration for existing tables to ensure new columns exist
const migrateTable = (tableName: string, columnDef: string) => {
  const info = db.prepare(`PRAGMA table_info(${tableName})`).all() as any[];
  const columnName = columnDef.split(' ')[0];
  if (!info.some(col => col.name === columnName)) {
    console.log(`Migrating ${tableName}: Adding ${columnName}`);
    db.exec(`ALTER TABLE ${tableName} ADD COLUMN ${columnDef}`);
  }
};

migrateTable('mii_orders', 'shop_no INTEGER DEFAULT 1');
migrateTable('mii_orders', 'items TEXT');
migrateTable('mii_orders', 'advance REAL DEFAULT 0');
migrateTable('mii_orders', 'balance REAL DEFAULT 0');
migrateTable('mii_order_statuses', 'position INTEGER DEFAULT 0');
migrateTable('mii_clients', 'organisation TEXT');

// Seed default statuses if empty
const statusCount = db.prepare('SELECT count(*) as count FROM mii_order_statuses').get() as { count: number };
if (statusCount.count === 0) {
  const insertStatus = db.prepare('INSERT INTO mii_order_statuses (name, color, position) VALUES (?, ?, ?)');
  const defaultStatuses = [
    { name: 'Pending', color: '#6366f1', position: 1 },
    { name: 'Assigned', color: '#f59e0b', position: 2 },
    { name: 'Under Process', color: '#8b5cf6', position: 3 },
    { name: 'Work Completed', color: '#059669', position: 4 },
    { name: 'Billed', color: '#3b82f6', position: 5 },
    { name: 'All Paid', color: '#10b981', position: 6 },
    { name: 'On Hold', color: '#6b7280', position: 7 },
    { name: 'Cancelled', color: '#ef4444', position: 8 }
  ];
  for (const s of defaultStatuses) {
    insertStatus.run(s.name, s.color, s.position);
  }
}

// Seed default units if empty
const unitCount = db.prepare('SELECT count(*) as count FROM mii_quantity_unit').get() as { count: number };
if (unitCount.count === 0) {
  const insertUnit = db.prepare('INSERT INTO mii_quantity_unit (name) VALUES (?)');
  const defaultUnits = ['Pcs', 'Mtr', 'Sqft', 'Kg', 'Ltr', 'Set', 'Box'];
  for (const u of defaultUnits) {
    insertUnit.run(u);
  }
}

async function startServer() {
  const app = express();
  app.use(cors());
  app.use(express.json());

  const PORT = 3000;

  // API Routes
  
  // Clients
  app.get('/api/clients', (req, res) => {
    const clients = db.prepare('SELECT * FROM mii_clients ORDER BY full_name').all();
    res.json(clients);
  });

  app.post('/api/clients', (req, res) => {
    const { full_name, phone, organisation, email } = req.body;
    const info = db.prepare('INSERT INTO mii_clients (full_name, phone, organisation, email) VALUES (?, ?, ?, ?)').run(full_name, phone, organisation, email);
    res.json({ id: info.lastInsertRowid });
  });

  // Statuses
  app.get('/api/statuses', (req, res) => {
    const statuses = db.prepare('SELECT * FROM mii_order_statuses').all();
    res.json(statuses);
  });

  // Units
  app.get('/api/units', (req, res) => {
    const units = db.prepare('SELECT * FROM mii_quantity_unit').all();
    res.json(units);
  });

  // Services (Items)
  app.get('/api/services', (req, res) => {
    const services = db.prepare('SELECT * FROM mii_services ORDER BY name').all();
    res.json(services);
  });

  app.post('/api/services', (req, res) => {
    const { name, rate, unit } = req.body;
    const info = db.prepare('INSERT INTO mii_services (name, rate, unit) VALUES (?, ?, ?)').run(name, rate, unit);
    res.json({ id: info.lastInsertRowid });
  });

  app.patch('/api/services/:id', (req, res) => {
    const { id } = req.params;
    const { name, rate, unit } = req.body;
    db.prepare('UPDATE mii_services SET name = ?, rate = ?, unit = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(name, rate, unit, id);
    res.json({ success: true });
  });

  app.delete('/api/services/:id', (req, res) => {
    const { id } = req.params;
    db.prepare('DELETE FROM mii_services WHERE id = ?').run(id);
    res.json({ success: true });
  });

  // Order Services (Breakdown)
  const recalculateOrderTotals = (orderId: number) => {
    // Total from services: SUM(rate * quantity)
    const serviceTotals = db.prepare('SELECT SUM(rate * quantity) as total FROM mii_orders_services WHERE orders_id = ?').get(orderId) as { total: number };
    const totalAmount = serviceTotals.total || 0;

    // Total from payments: SUM(amount)
    const paymentTotals = db.prepare('SELECT SUM(amount) as total FROM mii_payments_received WHERE "order" = ?').get(orderId) as { total: number };
    const totalPaid = paymentTotals.total || 0;

    const balance = totalAmount - totalPaid;

    db.prepare('UPDATE mii_orders SET amount = ?, advance = ?, balance = ? WHERE id = ?').run(totalAmount, totalPaid, balance, orderId);
  };

  app.get('/api/orders/:orderId/services', (req, res) => {
    const { orderId } = req.params;
    const services = db.prepare(`
      SELECT os.*, s.name as service_name, u.name as unit_name
      FROM mii_orders_services os
      LEFT JOIN mii_services s ON os.services_id = s.id
      LEFT JOIN mii_quantity_unit u ON os.quantity_unit = u.id
      WHERE os.orders_id = ?
    `).all(orderId);
    res.json(services);
  });

  app.post('/api/orders/:orderId/services', (req, res) => {
    const { orderId } = req.params;
    const { services_id, quantity, rate, quantity_unit, description, amount, pricing_type } = req.body;
    
    let finalRate = parseFloat(rate || 0);
    let finalAmount = parseFloat(amount || 0);
    const qty = parseFloat(quantity || 0);

    const serviceMaster = db.prepare('SELECT rate, unit FROM mii_services WHERE id = ?').get(services_id) as any;

    // Unit Sync: If unit provided but empty in master, update master
    if (quantity_unit && serviceMaster && !serviceMaster.unit) {
      db.prepare('UPDATE mii_services SET unit = ? WHERE id = ?').run(quantity_unit, services_id);
    }

    // Rate Sync: If rate provided but empty in master, update master
    if (finalRate > 0 && serviceMaster && !serviceMaster.rate) {
      db.prepare('UPDATE mii_services SET rate = ? WHERE id = ?').run(finalRate, services_id);
    }

    if (parseInt(pricing_type) === 1) { // Flat Amount
      if (!finalRate && serviceMaster?.rate) {
        finalRate = serviceMaster.rate;
      }
      if (!finalAmount && finalRate && qty) {
        finalAmount = Math.round(finalRate * qty * 100) / 100;
      }
    } else if (parseInt(pricing_type) === 2) { // Service Based
      if (!finalRate && finalAmount && qty) {
        finalRate = Math.round((finalAmount / qty) * 100) / 100;
      }
      if (!finalAmount && finalRate && qty) {
        finalAmount = Math.round(finalRate * qty * 100) / 100;
      }
    }

    finalRate = Math.max(0, finalRate);
    finalAmount = Math.max(0, finalAmount);

    const info = db.prepare(`
      INSERT INTO mii_orders_services (orders_id, services_id, quantity, rate, quantity_unit, description, amount, pricing_type)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(orderId, services_id, qty, finalRate, quantity_unit, description, finalAmount, pricing_type);
    
    recalculateOrderTotals(Number(orderId));

    res.json({ id: info.lastInsertRowid, rate: finalRate, amount: finalAmount });
  });

  app.delete('/api/orders/services/:id', (req, res) => {
    const { id } = req.params;
    const service = db.prepare('SELECT orders_id FROM mii_orders_services WHERE id = ?').get(id) as { orders_id: number };
    if (service) {
      db.prepare('DELETE FROM mii_orders_services WHERE id = ?').run(id);
      recalculateOrderTotals(service.orders_id);
    }
    res.json({ success: true });
  });

  // Orders
  app.get('/api/orders', (req, res) => {
    const { shop_no } = req.query;
    let query = 'SELECT * FROM mii_orders';
    const params = [];
    if (shop_no) {
      query += ' WHERE shop_no = ?';
      params.push(shop_no);
    }
    query += ' ORDER BY order_date DESC';
    const orders = db.prepare(query).all(...params);
    // Parse items JSON
    const parsedOrders = orders.map((o: any) => ({
      ...o,
      items: JSON.parse(o.items || '[]')
    }));
    res.json(parsedOrders);
  });

  app.post('/api/orders', (req, res) => {
    const { order_date, client_id, amount, advance, due_date, design_value, status_id, items, shop_no } = req.body;
    const balance = (amount || 0) - (advance || 0);
    const info = db.prepare(`
      INSERT INTO mii_orders (order_date, client_id, amount, advance, balance, due_date, design_value, status_id, items, shop_no)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(order_date, client_id, amount, advance, balance, due_date, design_value, status_id, JSON.stringify(items || []), shop_no || 1);
    res.json({ id: info.lastInsertRowid });
  });

  app.patch('/api/orders/:id', (req, res) => {
    const { id } = req.params;
    const updates = { ...req.body };
    
    // Recalculate balance if amount or advance changes
    if (updates.amount !== undefined || updates.advance !== undefined) {
      const current = db.prepare('SELECT amount, advance FROM mii_orders WHERE id = ?').get(id) as any;
      const newAmount = updates.amount !== undefined ? updates.amount : current.amount;
      const newAdvance = updates.advance !== undefined ? updates.advance : current.advance;
      updates.balance = (newAmount || 0) - (newAdvance || 0);
    }

    const keys = Object.keys(updates);
    if (keys.length === 0) return res.json({ success: true });

    const setClause = keys.map(k => `${k} = ?`).join(', ');
    const values = keys.map(k => k === 'items' ? JSON.stringify(updates[k]) : updates[k]);

    db.prepare(`UPDATE mii_orders SET ${setClause} WHERE id = ?`).run(...values, id);
    res.json({ success: true });
  });

  // Payments
  app.get('/api/payments', (req, res) => {
    const payments = db.prepare('SELECT p.*, u.full_name as received_by_name FROM mii_payments_received p LEFT JOIN user u ON p.received_by = u.id ORDER BY p.date DESC').all();
    res.json(payments);
  });

  app.get('/api/orders/:orderId/payments', (req, res) => {
    const { orderId } = req.params;
    const payments = db.prepare('SELECT p.*, u.full_name as received_by_name FROM mii_payments_received p LEFT JOIN user u ON p.received_by = u.id WHERE p."order" = ? ORDER BY p.date DESC').all(orderId);
    res.json(payments);
  });

  app.post('/api/payments', (req, res) => {
    const { order, amount, date, received_by, description } = req.body;
    const info = db.prepare(`
      INSERT INTO mii_payments_received ("order", amount, date, received_by, description)
      VALUES (?, ?, ?, ?, ?)
    `).run(order, amount, date, received_by, description);
    
    recalculateOrderTotals(Number(order));
    
    res.json({ id: info.lastInsertRowid });
  });

  app.delete('/api/payments/:id', (req, res) => {
    const { id } = req.params;
    const payment = db.prepare('SELECT "order", amount FROM mii_payments_received WHERE id = ?').get(id) as { order: number, amount: number };
    if (payment) {
      db.prepare('DELETE FROM mii_payments_received WHERE id = ?').run(id);
      recalculateOrderTotals(payment.order);
    }
    res.json({ success: true });
  });

  // Users
  app.get('/api/users', (req, res) => {
    const users = db.prepare('SELECT * FROM user').all();
    res.json(users);
  });

  // Dashboard Stats
  app.get('/api/dashboard/stats', (req, res) => {
    const stats = db.prepare(`
      SELECT 
        s.id,
        s.name,
        s.color,
        COUNT(o.id) as order_count,
        SUM(COALESCE(o.amount, 0)) as total_amount
      FROM mii_order_statuses s
      LEFT JOIN mii_orders o ON o.status_id = s.id
      GROUP BY s.id
      ORDER BY s.position ASC, s.id ASC
    `).all();
    res.json(stats);
  });

  // Dashboard Summary
  app.get('/api/dashboard/summary', (req, res) => {
    const summary = db.prepare(`
      SELECT 
        (SELECT SUM(amount) FROM mii_payments_received) as total_revenue,
        (SELECT SUM(balance) FROM mii_orders) as total_pending,
        (SELECT COUNT(*) FROM mii_orders) as total_orders,
        (SELECT COUNT(*) FROM mii_clients) as total_clients
    `).get();
    res.json(summary);
  });

  // Top Clients
  app.get('/api/dashboard/top-clients', (req, res) => {
    const topClients = db.prepare(`
      SELECT 
        c.id,
        c.full_name,
        c.organisation,
        COUNT(o.id) as order_count,
        SUM(o.amount) as total_spent
      FROM mii_clients c
      JOIN mii_orders o ON o.client_id = c.id
      GROUP BY c.id
      ORDER BY total_spent DESC
      LIMIT 5
    `).all();
    res.json(topClients);
  });

  // Revenue Chart (Last 6 months)
  app.get('/api/dashboard/revenue-chart', (req, res) => {
    const chartData = db.prepare(`
      WITH RECURSIVE months(m) AS (
        SELECT date('now', 'start of month', '-5 months')
        UNION ALL
        SELECT date(m, '+1 month') FROM months WHERE m < date('now', 'start of month')
      )
      SELECT 
        strftime('%b %Y', m) as month,
        COALESCE((SELECT SUM(amount) FROM mii_payments_received WHERE strftime('%Y-%m', date) = strftime('%Y-%m', m)), 0) as revenue
      FROM months
    `).all();
    res.json(chartData);
  });

  // Overdue Orders
  app.get('/api/dashboard/overdue', (req, res) => {
    const overdue = db.prepare(`
      SELECT 
        o.*,
        c.full_name as client_name,
        c.organisation as client_organisation
      FROM mii_orders o
      LEFT JOIN mii_clients c ON o.client_id = c.id
      WHERE o.status_id NOT IN (1, 2) -- Assuming 1 and 2 are 'Completed' or 'Paid' statuses
        AND o.due_date IS NOT NULL 
        AND o.due_date < date('now')
      ORDER BY o.due_date ASC
    `).all();
    
    const parsedOverdue = overdue.map((o: any) => ({
      ...o,
      items: JSON.parse(o.items || '[]')
    }));
    res.json(parsedOverdue);
  });

  app.post('/api/payments', (req, res) => {
    const { order, amount, date, received_by, description } = req.body;
    const info = db.prepare(`
      INSERT INTO mii_payments_received ("order", amount, date, received_by, description)
      VALUES (?, ?, ?, ?, ?)
    `).run(order, amount, date, received_by, description);
    
    // Update order balance
    db.prepare('UPDATE mii_orders SET advance = advance + ?, balance = balance - ? WHERE id = ?').run(amount, amount, order);
    
    res.json({ id: info.lastInsertRowid });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  // Error handler
  app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    console.error(err.stack);
    res.status(500).json({ error: err.message || 'Internal Server Error' });
  });

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
