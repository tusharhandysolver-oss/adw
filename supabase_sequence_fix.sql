-- ============================================================
-- Run this ONCE in Supabase → SQL Editor
-- After this, the frontend auto-heals sequences forever via RPC.
-- ============================================================

-- Step 1: Reset all sequences to MAX(id) right now
SELECT setval(pg_get_serial_sequence('mii_orders',           'id'), COALESCE((SELECT MAX(id) FROM mii_orders),           1));
SELECT setval(pg_get_serial_sequence('mii_clients',          'id'), COALESCE((SELECT MAX(id) FROM mii_clients),          1));
SELECT setval(pg_get_serial_sequence('mii_payments_received','id'), COALESCE((SELECT MAX(id) FROM mii_payments_received),1));
SELECT setval(pg_get_serial_sequence('mii_orders_services',  'id'), COALESCE((SELECT MAX(id) FROM mii_orders_services),  1));
SELECT setval(pg_get_serial_sequence('mii_services',         'id'), COALESCE((SELECT MAX(id) FROM mii_services),         1));

-- Step 2: Create the RPC function the frontend calls automatically
-- whenever a 23505 error is caught (self-healing, no manual steps ever again).
CREATE OR REPLACE FUNCTION reset_all_sequences()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  PERFORM setval(pg_get_serial_sequence('mii_orders',           'id'), COALESCE((SELECT MAX(id) FROM mii_orders),           1));
  PERFORM setval(pg_get_serial_sequence('mii_clients',          'id'), COALESCE((SELECT MAX(id) FROM mii_clients),          1));
  PERFORM setval(pg_get_serial_sequence('mii_payments_received','id'), COALESCE((SELECT MAX(id) FROM mii_payments_received),1));
  PERFORM setval(pg_get_serial_sequence('mii_orders_services',  'id'), COALESCE((SELECT MAX(id) FROM mii_orders_services),  1));
  PERFORM setval(pg_get_serial_sequence('mii_services',         'id'), COALESCE((SELECT MAX(id) FROM mii_services),         1));
END;
$$;

-- Step 3: Allow the anon / authenticated role to call it
GRANT EXECUTE ON FUNCTION reset_all_sequences() TO anon;
GRANT EXECUTE ON FUNCTION reset_all_sequences() TO authenticated;

-- Step 4: Verify — each max_id should be <= current sequence value
SELECT 'mii_orders'            AS tbl, MAX(id) AS max_id FROM mii_orders
UNION ALL SELECT 'mii_clients',          MAX(id) FROM mii_clients
UNION ALL SELECT 'mii_payments_received',MAX(id) FROM mii_payments_received
UNION ALL SELECT 'mii_orders_services',  MAX(id) FROM mii_orders_services
UNION ALL SELECT 'mii_services',         MAX(id) FROM mii_services;
