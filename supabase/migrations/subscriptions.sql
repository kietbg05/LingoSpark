-- Stripe subscriptions table for LingoSpark
-- Run this in: Supabase Dashboard → SQL Editor → New query → Run

CREATE TABLE IF NOT EXISTS subscriptions (
  id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id                UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  stripe_customer_id     TEXT,
  stripe_subscription_id TEXT,
  status                 TEXT NOT NULL DEFAULT 'inactive',
  plan                   TEXT,           -- 'monthly' | 'yearly'
  current_period_end     TIMESTAMPTZ,
  created_at             TIMESTAMPTZ DEFAULT NOW(),
  updated_at             TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id),
  UNIQUE(stripe_customer_id),
  UNIQUE(stripe_subscription_id)
);

ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;

-- Users can read their own subscription
CREATE POLICY "subscriptions: select own"
  ON subscriptions FOR SELECT
  USING (auth.uid() = user_id);

-- Only the service role (backend) can insert/update/delete subscriptions
-- (webhooks run with SUPABASE_SERVICE_ROLE_KEY which bypasses RLS)
