-- Decrement usage counter — used as rollback when Gemini API call fails
-- after the slot was atomically reserved by increment_usage().
-- Run this in: Supabase Dashboard → SQL Editor → New query → Run

CREATE OR REPLACE FUNCTION decrement_usage(p_user_id uuid)
RETURNS int
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_new_count int;
BEGIN
  UPDATE usage
  SET count = GREATEST(count - 1, 0)  -- never go negative
  WHERE user_id = p_user_id
  RETURNING count INTO v_new_count;

  RETURN v_new_count;
END;
$$;
