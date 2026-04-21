-- ============================================================
-- SEQUENCE RESET SCRIPT — run once in Supabase SQL Editor
-- Fixes: duplicate key value violates unique constraint *_pkey
-- Root cause: sequences fell behind actual max IDs
-- ============================================================

-- mii_orders
SELECT setval(
  pg_get_serial_sequence('mii_orders', 'id'),
  COALESCE((SELECT MAX(id) FROM mii_orders), 1)
);

-- mii_clients
SELECT setval(
  pg_get_serial_sequence('mii_clients', 'id'),
  COALESCE((SELECT MAX(id) FROM mii_clients), 1)
);

-- mii_payments_received
SELECT setval(
  pg_get_serial_sequence('mii_payments_received', 'id'),
  COALESCE((SELECT MAX(id) FROM mii_payments_received), 1)
);

-- mii_orders_services
SELECT setval(
  pg_get_serial_sequence('mii_orders_services', 'id'),
  COALESCE((SELECT MAX(id) FROM mii_orders_services), 1)
);

-- mii_services (items master)
SELECT setval(
  pg_get_serial_sequence('mii_services', 'id'),
  COALESCE((SELECT MAX(id) FROM mii_services), 1)
);

-- mii_order_status
SELECT setval(
  pg_get_serial_sequence('mii_order_status', 'id'),
  COALESCE((SELECT MAX(id) FROM mii_order_status), 1)
);

-- mii_quantity_unit
SELECT setval(
  pg_get_serial_sequence('mii_quantity_unit', 'id'),
  COALESCE((SELECT MAX(id) FROM mii_quantity_unit), 1)
);

-- mii_users (if it uses a serial id)
SELECT setval(
  pg_get_serial_sequence('mii_users', 'id'),
  COALESCE((SELECT MAX(id) FROM mii_users), 1)
);

-- ============================================================
-- VERIFY: run this after to confirm sequences are correct
-- Each "setval" column should be >= the "max_id" column
-- ============================================================
SELECT
  'mii_orders'           AS tbl, MAX(id) AS max_id FROM mii_orders
UNION ALL SELECT
  'mii_clients',          MAX(id) FROM mii_clients
UNION ALL SELECT
  'mii_payments_received', MAX(id) FROM mii_payments_received
UNION ALL SELECT
  'mii_orders_services',  MAX(id) FROM mii_orders_services
UNION ALL SELECT
  'mii_services',         MAX(id) FROM mii_services;
