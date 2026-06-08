-- AI English Learning Module - Phase 2 tutor chat tables
-- Run this in: Supabase Dashboard -> SQL Editor -> New query -> Run
-- Do NOT run supabase db push in production.

-- tutor_threads
-- One row per tutor conversation owned by a learner.

CREATE TABLE IF NOT EXISTS tutor_threads (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title      TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE tutor_threads ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tutor_threads: select own"
  ON tutor_threads FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "tutor_threads: insert own"
  ON tutor_threads FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "tutor_threads: update own"
  ON tutor_threads FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "tutor_threads: delete own"
  ON tutor_threads FOR DELETE USING (auth.uid() = user_id);

CREATE INDEX idx_tutor_threads_user_id
  ON tutor_threads(user_id);

CREATE INDEX idx_tutor_threads_user_created_at
  ON tutor_threads(user_id, created_at DESC);


-- tutor_messages
-- Stores user and AI messages. user_id is required for direct ownership checks.

CREATE TABLE IF NOT EXISTS tutor_messages (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id  UUID        NOT NULL REFERENCES tutor_threads(id) ON DELETE CASCADE,
  user_id    UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role       TEXT        NOT NULL CHECK (role IN ('user', 'assistant')),
  content    TEXT        NOT NULL CHECK (length(trim(content)) > 0),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE tutor_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tutor_messages: select own"
  ON tutor_messages FOR SELECT USING (auth.uid() = user_id);

-- Also verifies that thread_id belongs to the inserting user.
CREATE POLICY "tutor_messages: insert own thread"
  ON tutor_messages FOR INSERT WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM tutor_threads t
      WHERE t.id = thread_id AND t.user_id = auth.uid()
    )
  );

CREATE POLICY "tutor_messages: delete own"
  ON tutor_messages FOR DELETE USING (auth.uid() = user_id);

CREATE INDEX idx_tutor_messages_thread_id
  ON tutor_messages(thread_id);

CREATE INDEX idx_tutor_messages_user_id
  ON tutor_messages(user_id);

CREATE INDEX idx_tutor_messages_thread_created_at
  ON tutor_messages(thread_id, created_at);


-- Note on service role
-- API routes use SUPABASE_SERVICE_ROLE_KEY which bypasses RLS by design.
-- Browser/client access remains scoped by the policies above.
