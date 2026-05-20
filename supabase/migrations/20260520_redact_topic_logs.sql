-- Phase 1 hardening: avoid storing full pasted text or fetched article bodies
-- in API usage logs, while preserving enough context for admin debugging.

ALTER TABLE api_usage_logs
  ADD COLUMN IF NOT EXISTS topic_hash TEXT,
  ADD COLUMN IF NOT EXISTS topic_preview TEXT;

ALTER TABLE api_usage_logs DROP CONSTRAINT IF EXISTS api_usage_logs_api_type_check;
ALTER TABLE api_usage_logs ADD CONSTRAINT api_usage_logs_api_type_check
  CHECK (api_type IN ('gemini', 'stripe', 'email'));

CREATE UNIQUE INDEX IF NOT EXISTS api_usage_logs_welcome_email_once_idx
  ON api_usage_logs (user_id)
  WHERE event_type = 'welcome_email_sent' AND user_id IS NOT NULL;
