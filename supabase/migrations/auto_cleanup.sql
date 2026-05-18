-- Auto-cleanup function: delete api_usage_logs older than 90 days
-- Called by Vercel cron job daily

CREATE OR REPLACE FUNCTION cleanup_old_usage_logs()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  deleted_count INTEGER;
BEGIN
  DELETE FROM api_usage_logs
  WHERE created_at < NOW() - INTERVAL '90 days';

  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$;
