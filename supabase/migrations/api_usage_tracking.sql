-- API Usage Tracking
-- Tracks every Gemini AI and Stripe API call with token counts and cost

CREATE TABLE IF NOT EXISTS api_usage_logs (
  id                  UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id             UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  api_type            TEXT NOT NULL CHECK (api_type IN ('gemini', 'stripe')),
  event_type          TEXT NOT NULL,
  -- Gemini fields
  model_name          TEXT,
  input_tokens        INTEGER,
  output_tokens       INTEGER,
  total_tokens        INTEGER,
  estimated_cost_usd  NUMERIC(12, 8) DEFAULT 0,
  -- Stripe fields
  stripe_event        TEXT,
  -- Shared
  topic               TEXT,
  metadata            JSONB DEFAULT '{}',
  created_at          TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS api_usage_logs_created_at_idx ON api_usage_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS api_usage_logs_user_id_idx    ON api_usage_logs (user_id);
CREATE INDEX IF NOT EXISTS api_usage_logs_api_type_idx   ON api_usage_logs (api_type);

-- RLS: only service role can read/write (admin API uses service role)
ALTER TABLE api_usage_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "service_role_only" ON api_usage_logs USING (false);

-- Model pricing configuration (admin updates manually)
CREATE TABLE IF NOT EXISTS model_pricing (
  model_name              TEXT PRIMARY KEY,
  input_price_per_1m      NUMERIC(10, 6) DEFAULT 0,
  output_price_per_1m     NUMERIC(10, 6) DEFAULT 0,
  is_free                 BOOLEAN DEFAULT true,
  notes                   TEXT,
  updated_at              TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE model_pricing ENABLE ROW LEVEL SECURITY;
CREATE POLICY "service_role_only" ON model_pricing USING (false);

-- Seed current model
INSERT INTO model_pricing (model_name, input_price_per_1m, output_price_per_1m, is_free, notes)
VALUES ('gemini-3.1-flash-lite', 0, 0, true, 'Free tier as of 2026 — update prices when billing starts')
ON CONFLICT (model_name) DO NOTHING;
