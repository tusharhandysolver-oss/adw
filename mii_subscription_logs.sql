-- Create the mii_subscription_logs table to track manual and automatic status changes
CREATE TABLE IF NOT EXISTS mii_subscription_logs (
    id BIGINT PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    status_before BOOLEAN NOT NULL,
    status_after BOOLEAN NOT NULL,
    change_type TEXT NOT NULL, -- Value will be 'Automatic' or 'Manual'
    performed_by TEXT NOT NULL, -- Value will be 'System' or Admin Email
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index for faster searching by created_at (useful for logs)
CREATE INDEX IF NOT EXISTS idx_subscription_logs_created_at ON mii_subscription_logs(created_at DESC);

-- Enable Row Level Security
ALTER TABLE mii_subscription_logs ENABLE ROW LEVEL SECURITY;

-- Policy to allow authenticated users (Admins) to read logs
CREATE POLICY "Allow authenticated users to read logs" 
ON mii_subscription_logs FOR SELECT 
TO authenticated 
USING (true);

-- Policy to allow inserts (for the system and admin app)
CREATE POLICY "Allow authenticated inserts" 
ON mii_subscription_logs FOR INSERT 
TO authenticated, anon
WITH CHECK (true);