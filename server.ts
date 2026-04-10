import express from 'express';
import cors from 'cors';
import mysql from 'mysql2/promise';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let db: any;

// MySQL connection pool
const pool = mysql.createPool({
  host: 'localhost',
  user: 'root',
  password: '',
  database: 'adw',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// Initialize tables
async function initializeDatabase() {
  const connection = await pool.getConnection();
  try {
    await connection.query(`
      CREATE TABLE IF NOT EXISTS mii_clients (
        id INT PRIMARY KEY AUTO_INCREMENT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        created_by INT,
        updated_by INT,
        email VARCHAR(255),
        phone VARCHAR(20),
        full_name VARCHAR(255),
        organisation VARCHAR(255)
      )
    `);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS mii_order_statuses (
        id INT PRIMARY KEY AUTO_INCREMENT,
        name VARCHAR(100) NOT NULL,
        color VARCHAR(20) NOT NULL,
        position INT DEFAULT 0
      )
    `);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS mii_orders (
        id INT PRIMARY KEY AUTO_INCREMENT,
        order_date VARCHAR(20),
        client_id INT,
        amount DECIMAL(10, 2),
        advance DECIMAL(10, 2),
        balance DECIMAL(10, 2),
        due_date VARCHAR(20),
        design_value DECIMAL(10, 2),
        status_id INT,
        shop_no INT DEFAULT 1,
        items LONGTEXT,
        FOREIGN KEY (client_id) REFERENCES mii_clients (id),
        FOREIGN KEY (status_id) REFERENCES mii_order_statuses (id)
      )
    `);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS mii_payments_received (
        id INT PRIMARY KEY AUTO_INCREMENT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        created_by INT,
        updated_by INT,
        \`order\` INT,
        amount DECIMAL(10, 2),
        date VARCHAR(20),
        received_by INT,
        description TEXT,
        FOREIGN KEY (\`order\`) REFERENCES mii_orders (id)
      )
    `);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS mii_quantity_unit (
        id INT PRIMARY KEY AUTO_INCREMENT,
        name VARCHAR(50) NOT NULL
      )
    `);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS mii_services (
        id INT PRIMARY KEY AUTO_INCREMENT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        created_by INT,
        updated_by INT,
        name VARCHAR(255),
        rate DECIMAL(10, 2),
        unit INT,
        FOREIGN KEY (unit) REFERENCES mii_quantity_unit (id)
      )
    `);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS mii_orders_services (
        id INT PRIMARY KEY AUTO_INCREMENT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        created_by INT,
        updated_by INT,
        orders_id INT,
        services_id INT,
        quantity DECIMAL(10, 2),
        rate DECIMAL(10, 2),
        quantity_unit INT,
        description TEXT,
        amount DECIMAL(10, 2),
        pricing_type INT,
        FOREIGN KEY (orders_id) REFERENCES mii_orders (id),
        FOREIGN KEY (services_id) REFERENCES mii_services (id),
        FOREIGN KEY (quantity_unit) REFERENCES mii_quantity_unit (id)
      )
    `);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS user (
        id INT PRIMARY KEY AUTO_INCREMENT,
        username VARCHAR(100) UNIQUE,
        full_name VARCHAR(255)
      )
    `);

    // Seed default users
    const [users]: any = await connection.query('SELECT COUNT(*) as count FROM user');
    if (users[0].count === 0) {
      const defaultUsers = [
        ['admin', 'Administrator'],
        ['tushar', 'Tushar'],
        ['staff', 'Staff Member']
      ];
      for (const u of defaultUsers) {
        await connection.query('INSERT INTO user (username, full_name) VALUES (?, ?)', u);
      }
    }

    // Seed default statuses
    const [statuses]: any = await connection.query('SELECT COUNT(*) as count FROM mii_order_statuses');
    if (statuses[0].count === 0) {
      const defaultStatuses = [
        ['Pending', '#6366f1', 1],
        ['Assigned', '#f59e0b', 2],
        ['Under Process', '#8b5cf6', 3],
        ['Work Completed', '#059669', 4],
        ['Billed', '#3b82f6', 5],
        ['All Paid', '#10b981', 6],
        ['On Hold', '#6b7280', 7],
        ['Cancelled', '#ef4444', 8]
      ];
      for (const s of defaultStatuses) {
        await connection.query('INSERT INTO mii_order_statuses (name, color, position) VALUES (?, ?, ?)', s as any);
      }
    }

    // Seed default units
    const [units]: any = await connection.query('SELECT COUNT(*) as count FROM mii_quantity_unit');
    if (units[0].count === 0) {
      const defaultUnits = [['Pcs'], ['Mtr'], ['Sqft'], ['Kg'], ['Ltr'], ['Set'], ['Box']];
      for (const u of defaultUnits) {
        await connection.query('INSERT INTO mii_quantity_unit (name) VALUES (?)', u);
      }
    }

    console.log('Database initialized successfully');
    
    // Add indexes for better performance (skip errors if they already exist)
    try {
      await connection.query('CREATE INDEX IF NOT EXISTS idx_orders_order_date ON mii_orders(order_date)');
      await connection.query('CREATE INDEX IF NOT EXISTS idx_orders_client ON mii_orders(client)');
      await connection.query('CREATE INDEX IF NOT EXISTS idx_orders_status ON mii_orders(overall_order_status)');
      await connection.query('CREATE INDEX IF NOT EXISTS idx_orders_shop ON mii_orders(shop_no)');
      await connection.query('CREATE INDEX IF NOT EXISTS idx_clients_name ON mii_clients(full_name)');
      await connection.query('CREATE INDEX IF NOT EXISTS idx_services_name ON mii_services(name)');
      await connection.query('CREATE INDEX IF NOT EXISTS idx_payments_order ON mii_payments_received(`order`)');
      await connection.query('CREATE INDEX IF NOT EXISTS idx_orders_services_order ON mii_orders_services(orders_id)');
    } catch (indexErr) {
      console.log('Indexes already exist or error creating indexes (this is okay)');
    }
  } finally {
    connection.release();
  }
}

async function startServer() {
  const app = express();
  app.use(cors());
  app.use(express.json());

  const PORT = 3000;

  // Initialize database
  await initializeDatabase();

  // Helper function to recalculate order totals
  const recalculateOrderTotals = async (orderId: number) => {
    const connection = await pool.getConnection();
    try {
      const [serviceTotals]: any = await connection.query(
        'SELECT SUM(rate * quantity) as total FROM mii_orders_services WHERE orders_id = ?',
        [orderId]
      );
      const totalAmount = serviceTotals[0]?.total || 0;

      const [paymentTotals]: any = await connection.query(
        'SELECT SUM(amount) as total FROM mii_payments_received WHERE `order` = ?',
        [orderId]
      );
      const totalPaid = paymentTotals[0]?.total || 0;

      const balance = totalAmount - totalPaid;

      await connection.query(
        'UPDATE mii_orders SET amount = ?, advance = ?, balance = ? WHERE id = ?',
        [totalAmount, totalPaid, balance, orderId]
      );
    } finally {
      connection.release();
    }
  };

  const normalizeOrderServiceEntry = async (
    connection: any,
    serviceId: number,
    quantityUnit: number | null,
    pricingType: number,
    quantity: number,
    rate: number,
    amount: number
  ) => {
    const [serviceMaster]: any = await connection.query(
      'SELECT rate, unit FROM mii_services WHERE id = ?',
      [serviceId]
    );
    const master = serviceMaster[0] || { rate: 0, unit: null };

    let finalRate = Number(rate || 0);
    let finalAmount = Number(amount || 0);
    const qty = Number(quantity || 0);

    if (quantityUnit && master && !master.unit) {
      await connection.query('UPDATE mii_services SET unit = ? WHERE id = ?', [quantityUnit, serviceId]);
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

    if (finalRate && master && !master.rate) {
      await connection.query('UPDATE mii_services SET rate = ? WHERE id = ?', [finalRate, serviceId]);
    }

    return {
      finalRate: Math.max(0, finalRate),
      finalAmount: Math.max(0, finalAmount)
    };
  };

  // Clients endpoints
  app.get('/api/clients', async (req, res) => {
    try {
      const search = (req.query.search as string || '').trim();
      const isAll = req.query.all === 'true';
      const page = parseInt(req.query.page as string) || 1;
      const limit = 15;
      const offset = (page - 1) * limit;
      const connection = await pool.getConnection();

      let whereClause = '';
      const params: any[] = [];
      if (search) {
        whereClause = 'WHERE full_name LIKE ? OR organisation LIKE ? OR email LIKE ? OR phone LIKE ?';
        const like = `%${search}%`;
        params.push(like, like, like, like);
      }

      const [countResult]: any = await connection.query(`SELECT COUNT(*) as total FROM mii_clients ${whereClause}`, params);
      const total = countResult[0].total || 0;
      const query = `SELECT * FROM mii_clients ${whereClause} ORDER BY full_name${isAll ? '' : ' LIMIT ? OFFSET ?'}`;
      if (!isAll) params.push(limit, offset);

      const [clients]: any = await connection.query(query, params);
      connection.release();

      res.json({
        data: clients,
        total,
        page,
        limit,
        pages: Math.ceil(total / limit)
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/clients', async (req, res) => {
    try {
      const { full_name, phone, organisation, email } = req.body;
      const connection = await pool.getConnection();
      const [result]: any = await connection.query(
        'INSERT INTO mii_clients (full_name, phone, organisation, email, created_at, updated_at) VALUES (?, ?, ?, ?, NOW(), NOW())',
        [full_name, phone, organisation, email]
      );
      connection.release();
      res.json({ id: result.insertId });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Statuses endpoints
  app.get('/api/statuses', async (req, res) => {
    try {
      const connection = await pool.getConnection();
      const [statuses]: any = await connection.query('SELECT * FROM mii_order_statuses ORDER BY position');
      connection.release();
      res.json(statuses);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Units endpoints
  app.get('/api/units', async (req, res) => {
    try {
      const connection = await pool.getConnection();
      const [units]: any = await connection.query('SELECT * FROM mii_quantity_unit');
      connection.release();
      res.json(units);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Services endpoints
  app.get('/api/services', async (req, res) => {
    try {
      const search = (req.query.search as string || '').trim();
      const isAll = req.query.all === 'true';
      const page = parseInt(req.query.page as string) || 1;
      const limit = 15;
      const offset = (page - 1) * limit;
      
      const connection = await pool.getConnection();

      let whereClause = '';
      const params: any[] = [];
      if (search) {
        whereClause = 'WHERE name LIKE ?';
        params.push(`%${search}%`);
      }

      const [countResult]: any = await connection.query(`SELECT COUNT(*) as total FROM mii_services ${whereClause}`, params);
      const total = countResult[0].total || 0;
      const query = `SELECT * FROM mii_services ${whereClause} ORDER BY name${isAll ? '' : ' LIMIT ? OFFSET ?'}`;
      if (!isAll) params.push(limit, offset);

      const [services]: any = await connection.query(query, params);
      connection.release();
      
      res.json({
        data: services,
        total,
        page,
        limit,
        pages: Math.ceil(total / limit)
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/services', async (req, res) => {
    try {
      const { name, rate, unit } = req.body;
      const connection = await pool.getConnection();
      const [result]: any = await connection.query(
        'INSERT INTO mii_services (name, rate, unit) VALUES (?, ?, ?)',
        [name, rate, unit]
      );
      connection.release();
      res.json({ id: result.insertId });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.patch('/api/services/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const { name, rate, unit } = req.body;
      const connection = await pool.getConnection();
      await connection.query(
        'UPDATE mii_services SET name = ?, rate = ?, unit = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [name, rate, unit, id]
      );
      connection.release();
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.delete('/api/services/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const connection = await pool.getConnection();
      await connection.query('DELETE FROM mii_services WHERE id = ?', [id]);
      connection.release();
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Order Services endpoints
  app.get('/api/orders/:orderId/services', async (req, res) => {
    try {
      const { orderId } = req.params;
      const connection = await pool.getConnection();
      const [services]: any = await connection.query(`
        SELECT os.id, os.orders_id, os.services_id, os.quantity, os.rate, os.quantity_unit, os.description, os.amount, os.pricing_type,
               s.name as service_name, u.name as unit_name
        FROM mii_orders_services os
        LEFT JOIN mii_services s ON os.services_id = s.id
        LEFT JOIN mii_quantity_unit u ON os.quantity_unit = u.id
        WHERE os.orders_id = ?
      `, [orderId]);
      connection.release();
      res.json(services);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/orders/:orderId/services', async (req, res) => {
    try {
      const { orderId } = req.params;
      const { services_id, quantity, rate, quantity_unit, description, amount, pricing_type } = req.body;

      const connection = await pool.getConnection();
      const { finalRate, finalAmount } = await normalizeOrderServiceEntry(
        connection,
        Number(services_id),
        quantity_unit ? Number(quantity_unit) : null,
        Number(pricing_type),
        Number(quantity),
        Number(rate),
        Number(amount)
      );

      const [result]: any = await connection.query(`
        INSERT INTO mii_orders_services (orders_id, services_id, quantity, rate, quantity_unit, description, amount, pricing_type)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `, [orderId, services_id, Number(quantity), finalRate, quantity_unit, description, finalAmount, pricing_type]);
      
      connection.release();
      
      await recalculateOrderTotals(Number(orderId));

      res.json({ id: result.insertId, rate: finalRate, amount: finalAmount });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.patch('/api/orders/services/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const { services_id, quantity, rate, quantity_unit, description, amount, pricing_type } = req.body;
      const connection = await pool.getConnection();
      const [existing]: any = await connection.query('SELECT orders_id FROM mii_orders_services WHERE id = ?', [id]);

      if (!existing[0]) {
        connection.release();
        return res.status(404).json({ error: 'Order service not found' });
      }

      const orderId = existing[0].orders_id;
      const { finalRate, finalAmount } = await normalizeOrderServiceEntry(
        connection,
        Number(services_id),
        quantity_unit ? Number(quantity_unit) : null,
        Number(pricing_type),
        Number(quantity),
        Number(rate),
        Number(amount)
      );

      const updates: any[] = [services_id, Number(quantity), finalRate, quantity_unit, description, finalAmount, pricing_type, id];
      await connection.query(`
        UPDATE mii_orders_services
        SET services_id = ?, quantity = ?, rate = ?, quantity_unit = ?, description = ?, amount = ?, pricing_type = ?
        WHERE id = ?
      `, updates);

      connection.release();
      await recalculateOrderTotals(Number(orderId));

      res.json({ success: true, rate: finalRate, amount: finalAmount });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.delete('/api/orders/services/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const connection = await pool.getConnection();
      const [service]: any = await connection.query('SELECT orders_id FROM mii_orders_services WHERE id = ?', [id]);
      
      if (service[0]) {
        await connection.query('DELETE FROM mii_orders_services WHERE id = ?', [id]);
        connection.release();
        await recalculateOrderTotals(service[0].orders_id);
      } else {
        connection.release();
      }
      
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Orders endpoints
  app.get('/api/orders', async (req, res) => {
    try {
      const { shop_no } = req.query;
      const page = parseInt(req.query.page as string) || 1;
      const limit = 15;
      const offset = (page - 1) * limit;
      
      const connection = await pool.getConnection();
      
      let countQuery = 'SELECT COUNT(*) as total FROM mii_orders o';
      let dataQuery = 'SELECT o.*, c.full_name as client_name FROM mii_orders o LEFT JOIN mii_clients c ON o.client = c.id';
      const params = [];
      
      if (shop_no) {
        countQuery += ' WHERE o.shop_no = ?';
        dataQuery += ' WHERE o.shop_no = ?';
        params.push(shop_no);
      }
      
      dataQuery += ' ORDER BY o.order_date DESC LIMIT ? OFFSET ?';
      params.push(limit, offset);
      
      const [orders]: any = await connection.query(dataQuery, params);
      const [countResult]: any = await connection.query(countQuery, shop_no ? [shop_no] : []);
      connection.release();
      
      const parsedOrders = orders.map((o: any) => ({
        ...o,
        client_id: o.client,
        status_id: o.overall_order_status || o.status,
        items: []
      }));
      
      res.json({
        data: parsedOrders,
        total: countResult[0].total,
        page,
        limit,
        pages: Math.ceil(countResult[0].total / limit)
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/orders/all', async (req, res) => {
    try {
      const isAll = req.query.all === 'true';
      const page = parseInt(req.query.page as string) || 1;
      const limit = 15;
      const offset = (page - 1) * limit;
      const connection = await pool.getConnection();

      const [countResult]: any = await connection.query('SELECT COUNT(*) as total FROM mii_orders');
      const total = countResult[0]?.total || 0;

      const query = 'SELECT o.*, c.full_name as client_name FROM mii_orders o LEFT JOIN mii_clients c ON o.client = c.id ORDER BY o.order_date DESC';
      const [orders]: any = isAll
        ? await connection.query(query)
        : await connection.query(`${query} LIMIT ? OFFSET ?`, [limit, offset]);

      connection.release();
      const parsedOrders = orders.map((o: any) => ({
        ...o,
        client_id: o.client,
        status_id: o.overall_order_status || o.status,
        items: []
      }));

      if (isAll) {
        return res.json({ data: parsedOrders, total, page: 1, limit: total, pages: 1 });
      }

      res.json({
        data: parsedOrders,
        total,
        page,
        limit,
        pages: Math.ceil(total / limit)
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/orders', async (req, res) => {
    try {
      const { order_date, client_id, amount, advance, due_date, design_value, status_id, shop_no } = req.body;
      const balance = (amount || 0) - (advance || 0);
      
      const connection = await pool.getConnection();
      const [result]: any = await connection.query(`
        INSERT INTO mii_orders (order_date, client, amount, advance, balance, due_date, design_value, overall_order_status, shop_no)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [order_date, client_id, amount, advance, balance, due_date, design_value, status_id, shop_no || 1]);
      
      connection.release();
      res.json({ id: result.insertId });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.patch('/api/orders/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const updates = { ...req.body };
      
      // Map client_id to client, status_id to overall_order_status
      if (updates.client_id !== undefined) {
        updates.client = updates.client_id;
        delete updates.client_id;
      }
      if (updates.status_id !== undefined) {
        updates.overall_order_status = updates.status_id;
        delete updates.status_id;
      }
      
      const connection = await pool.getConnection();
      
      if (updates.amount !== undefined || updates.advance !== undefined) {
        const [current]: any = await connection.query('SELECT amount, advance FROM mii_orders WHERE id = ?', [id]);
        if (current[0]) {
          const newAmount = updates.amount !== undefined ? updates.amount : current[0].amount;
          const newAdvance = updates.advance !== undefined ? updates.advance : current[0].advance;
          updates.balance = (newAmount || 0) - (newAdvance || 0);
        }
      }

      const keys = Object.keys(updates);
      if (keys.length === 0) {
        connection.release();
        return res.json({ success: true });
      }

      const setClause = keys.map(k => `${k} = ?`).join(', ');
      const values = keys.map(k => k === 'items' ? JSON.stringify(updates[k]) : updates[k]);

      await connection.query(`UPDATE mii_orders SET ${setClause} WHERE id = ?`, [...values, id]);
      
      connection.release();
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.delete('/api/orders/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const connection = await pool.getConnection();
      await connection.query('DELETE FROM mii_orders_services WHERE orders_id = ?', [id]);
      await connection.query('DELETE FROM mii_payments_received WHERE `order` = ?', [id]);
      await connection.query('DELETE FROM mii_orders WHERE id = ?', [id]);
      connection.release();
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/reports/overall', async (req, res) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = 15;
      const offset = (page - 1) * limit;
      const selectedStatusId = parseInt(req.query.status_id as string) || null;
      const connection = await pool.getConnection();

      const countParams: any[] = [];
      let filterClause = 'WHERE o.overall_order_status IS NOT NULL AND o.overall_order_status NOT IN (1)';
      if (selectedStatusId) {
        filterClause += ' AND o.overall_order_status = ?';
        countParams.push(selectedStatusId);
      }

      const [countResult]: any = await connection.query(
        `SELECT COUNT(DISTINCT o.id) AS total FROM mii_orders o ${filterClause}`,
        countParams
      );

      const [rows]: any = await connection.query(
        `
        SELECT 
          o.id,
          o.created_at,
          o.updated_at,
          o.created_by,
          o.updated_by,
          o.client AS client_id,
          c.full_name AS client_full_name,
          c.email AS client_email,
          c.phone AS client_phone,
          c.organisation,
          o.completed,
          o.stage,
          o.due_date_time,
          o.status,
          o.assigned_to,
          o.service,
          o.amount,
          o.title,
          o.due_date,
          o.description,
          o.quantity,
          o.rate,
          o.design_value,
          o.contact_person,
          o.order_date,
          o.paid,
          o.completed_at,
          o.assigned_at,
          o.advance,
          o.balance,
          o.email,
          o.overall_order_status,
          st.name AS status_name,
          st.color AS status_color,
          GROUP_CONCAT(DISTINCT s.name ORDER BY s.name SEPARATOR '||') AS items
        FROM mii_orders o
        LEFT JOIN mii_clients c ON c.id = o.client
        LEFT JOIN mii_orders_services os ON os.orders_id = o.id
        LEFT JOIN mii_services s ON s.id = os.services_id
        LEFT JOIN mii_order_statuses st ON st.id = o.overall_order_status
        ${filterClause}
        GROUP BY o.id
        ORDER BY o.overall_order_status DESC, o.due_date ASC
        LIMIT ? OFFSET ?
      `,
        [...countParams, limit, offset]
      );

      const [statusCounts]: any = await connection.query(
        `SELECT st.id AS status_id, st.name AS status_name, st.color AS status_color, COUNT(*) AS count
         FROM mii_orders o
         LEFT JOIN mii_order_statuses st ON st.id = o.overall_order_status
         WHERE o.overall_order_status IS NOT NULL AND o.overall_order_status NOT IN (1)
         GROUP BY st.id
         ORDER BY count DESC`
      );

      connection.release();

      const parsed = rows.map((row: any) => ({
        ...row,
        items: row.items ? String(row.items).split('||').filter(Boolean) : [],
        status_name: row.status_name || '',
        status_color: row.status_color || ''
      }));

      const total = countResult[0]?.total || 0;
      res.json({ data: parsed, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)), statusCounts });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Payments endpoints
  app.get('/api/payments', async (req, res) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = 15;
      const offset = (page - 1) * limit;
      
      const connection = await pool.getConnection();
      const [payments]: any = await connection.query(`
        SELECT p.*, u.full_name as received_by_name 
        FROM mii_payments_received p 
        LEFT JOIN user u ON p.received_by = u.id 
        ORDER BY p.date DESC
        LIMIT ? OFFSET ?
      `, [limit, offset]);
      
      const [countResult]: any = await connection.query('SELECT COUNT(*) as total FROM mii_payments_received');
      connection.release();
      
      res.json({
        data: payments,
        total: countResult[0].total,
        page,
        limit,
        pages: Math.ceil(countResult[0].total / limit)
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/orders/:orderId/payments', async (req, res) => {
    try {
      const { orderId } = req.params;
      const connection = await pool.getConnection();
      const [payments]: any = await connection.query(`
        SELECT p.*, u.full_name as received_by_name 
        FROM mii_payments_received p 
        LEFT JOIN user u ON p.received_by = u.id 
        WHERE p.\`order\` = ? 
        ORDER BY p.date DESC
      `, [orderId]);
      connection.release();
      res.json(payments);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/payments', async (req, res) => {
    try {
      const { order, amount, date, received_by, description } = req.body;
      const connection = await pool.getConnection();
      const [result]: any = await connection.query(`
        INSERT INTO mii_payments_received (\`order\`, amount, date, received_by, description)
        VALUES (?, ?, ?, ?, ?)
      `, [order, amount, date, received_by, description]);
      
      connection.release();
      
      await recalculateOrderTotals(Number(order));
      
      res.json({ id: result.insertId });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.delete('/api/payments/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const connection = await pool.getConnection();
      const [payment]: any = await connection.query('SELECT `order`, amount FROM mii_payments_received WHERE id = ?', [id]);
      
      if (payment[0]) {
        await connection.query('DELETE FROM mii_payments_received WHERE id = ?', [id]);
        connection.release();
        await recalculateOrderTotals(payment[0].order);
      } else {
        connection.release();
      }
      
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Users endpoints
  app.get('/api/users', async (req, res) => {
    try {
      const connection = await pool.getConnection();
      const [users]: any = await connection.query('SELECT * FROM user');
      connection.release();
      res.json(users);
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

      const connection = await pool.getConnection();
      const [existing]: any = await connection.query('SELECT * FROM user WHERE username = ?', [username]);
      
      if (existing[0]) {
        await connection.query('UPDATE user SET full_name = ? WHERE username = ?', [full_name, username]);
        connection.release();
        return res.json({ success: true, id: existing[0].id });
      }

      const [result]: any = await connection.query('INSERT INTO user (username, full_name) VALUES (?, ?)', [username, full_name || username]);
      connection.release();
      res.json({ success: true, id: result.insertId });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Dashboard Stats
  app.get('/api/dashboard/stats', async (req, res) => {
    try {
      const connection = await pool.getConnection();
      const [stats]: any = await connection.query(`
        SELECT 
          s.id,
          s.name,
          s.color,
          s.position,
          COUNT(o.id) as order_count,
          SUM(COALESCE(o.amount, 0)) as total_amount
        FROM mii_order_statuses s
        LEFT JOIN mii_orders o ON o.overall_order_status = s.id
        GROUP BY s.id, s.name, s.color, s.position
        ORDER BY s.position ASC, s.id ASC
      `);
      connection.release();
      res.json(stats);
    } catch (err: any) {
      console.error('Dashboard stats error:', err);
      res.status(500).json({ error: err.message });
    }
  });

  // Dashboard Summary
  app.get('/api/dashboard/summary', async (req, res) => {
    try {
      const connection = await pool.getConnection();
      const [summary]: any = await connection.query(`
        SELECT 
          (SELECT SUM(amount) FROM mii_payments_received) as total_revenue,
          (SELECT SUM(balance) FROM mii_orders) as total_pending,
          (SELECT COUNT(*) FROM mii_orders) as total_orders,
          (SELECT COUNT(*) FROM mii_clients) as total_clients
      `);
      connection.release();
      res.json(summary[0]);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Top Clients
  app.get('/api/dashboard/top-clients', async (req, res) => {
    try {
      const connection = await pool.getConnection();
      const [topClients]: any = await connection.query(`
        SELECT 
          c.id,
          c.full_name,
          c.organisation,
          COUNT(o.id) as order_count,
          COALESCE(SUM(o.amount), 0) as total_spent
        FROM mii_clients c
        LEFT JOIN mii_orders o ON o.client = c.id
        GROUP BY c.id, c.full_name, c.organisation
        HAVING COUNT(o.id) > 0
        ORDER BY total_spent DESC
        LIMIT 5
      `);
      connection.release();
      res.json(topClients || []);
    } catch (err: any) {
      console.error('Top clients error:', err);
      res.status(500).json({ error: err.message });
    }
  });

  // Revenue Chart (Last 6 months)
  app.get('/api/dashboard/revenue-chart', async (req, res) => {
    try {
      const connection = await pool.getConnection();
      const [chartData]: any = await connection.query(`
        WITH RECURSIVE months AS (
          SELECT DATE_SUB(DATE(NOW()), INTERVAL 5 MONTH) as m
          UNION ALL
          SELECT DATE_ADD(m, INTERVAL 1 MONTH) FROM months WHERE m < DATE(NOW())
        )
        SELECT 
          DATE_FORMAT(m, '%b %Y') as month,
          COALESCE((SELECT SUM(amount) FROM mii_payments_received WHERE DATE_FORMAT(date, '%Y-%m') = DATE_FORMAT(m, '%Y-%m')), 0) as revenue
        FROM months
      `);
      connection.release();
      res.json(chartData);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Overdue Orders
  app.get('/api/dashboard/overdue', async (req, res) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = 15;
      const offset = (page - 1) * limit;
      const connection = await pool.getConnection();

      const [countResult]: any = await connection.query(`
        SELECT COUNT(*) as total
        FROM mii_orders o
        WHERE (o.overall_order_status NOT IN (6) OR o.overall_order_status IS NULL)
          AND o.due_date IS NOT NULL
          AND o.due_date < DATE(NOW())
      `);

      const [overdue]: any = await connection.query(`
        SELECT 
          o.id,
          o.order_date,
          o.client,
          o.amount,
          o.advance,
          o.balance,
          o.due_date,
          o.design_value,
          o.overall_order_status,
          o.shop_no,
          c.full_name as client_name,
          c.organisation as client_organisation,
          c.phone,
          c.email
        FROM mii_orders o
        LEFT JOIN mii_clients c ON o.client = c.id
        WHERE (o.overall_order_status NOT IN (6) OR o.overall_order_status IS NULL)
          AND o.due_date IS NOT NULL 
          AND o.due_date < DATE(NOW())
        ORDER BY o.due_date ASC
        LIMIT ? OFFSET ?
      `, [limit, offset]);
      connection.release();
      
      const parsedOverdue = overdue.map((o: any) => ({
        ...o,
        client_id: o.client,
        status_id: o.overall_order_status,
        items: []
      }));
      const total = countResult[0]?.total || 0;
      res.json({ data: parsedOverdue, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) });
    } catch (err: any) {
      console.error('Overdue orders error:', err);
      res.status(500).json({ error: err.message });
    }
  });

  // Serve static files
  app.use(express.static(path.join(__dirname, 'public')));
  
  // Favicon endpoint
  app.get('/favicon.ico', (req, res) => {
    res.status(204).send(); // No content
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
