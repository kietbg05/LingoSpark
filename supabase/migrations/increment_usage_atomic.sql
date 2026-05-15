-- Atomic usage increment with limit enforcement.
-- Run this in: Supabase Dashboard → SQL Editor → New query → Run
--
-- Returns the new count if increment succeeded, or NULL if the limit was already reached.

CREATE OR REPLACE FUNCTION increment_usage(p_user_id uuid, p_limit int)
RETURNS int
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_new_count int;
BEGIN
  UPDATE usage
  SET count = count + 1
  WHERE user_id = p_user_id
    AND count < p_limit
  RETURNING count INTO v_new_count;

  RETURN v_new_count; -- NULL if no row was updated (limit reached)
END;
$$;
