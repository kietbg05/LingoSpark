-- Admin Audit Logs
-- Tracks every sensitive admin action for security forensics

CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id           UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  admin_email  TEXT NOT NULL,
  action       TEXT NOT NULL,  -- e.g. 'admin_login', 'pricing_updated', 'subscription_fixed'
  resource     TEXT,           -- e.g. 'model_pricing', 'subscriptions', 'admin_panel'
  metadata     JSONB DEFAULT '{}',
  ip           TEXT,
  created_at   TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS admin_audit_logs_created_at_idx ON admin_audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS admin_audit_logs_admin_email_idx ON admin_audit_logs (admin_email);
CREATE INDEX IF NOT EXISTS admin_audit_logs_action_idx ON admin_audit_logs (action);

ALTER TABLE admin_audit_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "service_role_only" ON admin_audit_logs USING (false);

-- Anomaly flags table: tracks users with suspicious activity
CREATE TABLE IF NOT EXISTS anomaly_flags (
  id          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id     UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  flag_type   TEXT NOT NULL,   -- 'high_usage', 'rapid_requests', 'unusual_pattern'
  count       INTEGER,
  window_h    INTEGER,         -- time window in hours
  resolved    BOOLEAN DEFAULT false,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE anomaly_flags ENABLE ROW LEVEL SECURITY;
CREATE POLICY "service_role_only" ON anomaly_flags USING (false);
