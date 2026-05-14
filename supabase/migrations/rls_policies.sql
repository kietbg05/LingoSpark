-- Row Level Security (RLS) for LingoSpark
-- Run this in: Supabase Dashboard → SQL Editor → New query → Run
--
-- Purpose: ensures each user can only read and write their own data.
-- Without RLS, any authenticated user could query another user's lessons.

-- ── user_lessons ─────────────────────────────────────────────────────────────

ALTER TABLE user_lessons ENABLE ROW LEVEL SECURITY;

-- Users can only see their own lessons
CREATE POLICY "user_lessons: select own"
  ON user_lessons FOR SELECT
  USING (auth.uid() = user_id);

-- Users can only insert lessons for themselves
CREATE POLICY "user_lessons: insert own"
  ON user_lessons FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Users can only update their own lessons
CREATE POLICY "user_lessons: update own"
  ON user_lessons FOR UPDATE
  USING (auth.uid() = user_id);

-- Users can only delete their own lessons
CREATE POLICY "user_lessons: delete own"
  ON user_lessons FOR DELETE
  USING (auth.uid() = user_id);


-- ── usage ────────────────────────────────────────────────────────────────────

ALTER TABLE usage ENABLE ROW LEVEL SECURITY;

-- Users can only see their own usage record
CREATE POLICY "usage: select own"
  ON usage FOR SELECT
  USING (auth.uid() = user_id);

-- Users can only insert a usage record for themselves
CREATE POLICY "usage: insert own"
  ON usage FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Users can only update their own usage record
CREATE POLICY "usage: update own"
  ON usage FOR UPDATE
  USING (auth.uid() = user_id);

-- Users can only delete their own usage record
CREATE POLICY "usage: delete own"
  ON usage FOR DELETE
  USING (auth.uid() = user_id);


-- ── Note on service role ─────────────────────────────────────────────────────
-- The SUPABASE_SERVICE_ROLE_KEY used in the backend API bypasses RLS by design.
-- This is intentional — it allows the delete-account endpoint to clean up a
-- user's data even after their auth session has been invalidated.
