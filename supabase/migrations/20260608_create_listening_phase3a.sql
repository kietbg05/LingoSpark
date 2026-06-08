-- AI English Learning Module - Phase 3A listening comprehension scaffold
-- Run this in: Supabase Dashboard -> SQL Editor -> New query -> Run
-- Do NOT run supabase db push in production.

-- Listening fields are separate from learner_profiles.cefr_level.
-- Initial listening comprehension must not overwrite global reading/grammar CEFR.

ALTER TABLE learner_profiles
  ADD COLUMN IF NOT EXISTS listening_cefr TEXT,
  ADD COLUMN IF NOT EXISTS listening_score INTEGER,
  ADD COLUMN IF NOT EXISTS listening_updated_at TIMESTAMPTZ;


-- learner_listening_sessions
-- One row per listening comprehension attempt owned by a learner.

CREATE TABLE IF NOT EXISTS learner_listening_sessions (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status          TEXT        NOT NULL DEFAULT 'in_progress'
                              CHECK (status IN ('in_progress', 'completed', 'abandoned')),
  total_asked     INTEGER     NOT NULL DEFAULT 0,
  total_correct   INTEGER     NOT NULL DEFAULT 0,
  listening_cefr  TEXT,
  listening_score INTEGER,
  completed_at    TIMESTAMPTZ,
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE learner_listening_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "learner_listening_sessions: select own"
  ON learner_listening_sessions;
CREATE POLICY "learner_listening_sessions: select own"
  ON learner_listening_sessions FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "learner_listening_sessions: insert own"
  ON learner_listening_sessions;
CREATE POLICY "learner_listening_sessions: insert own"
  ON learner_listening_sessions FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "learner_listening_sessions: update own"
  ON learner_listening_sessions;
CREATE POLICY "learner_listening_sessions: update own"
  ON learner_listening_sessions FOR UPDATE USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_learner_listening_sessions_user_id
  ON learner_listening_sessions(user_id);

CREATE INDEX IF NOT EXISTS idx_learner_listening_sessions_user_status
  ON learner_listening_sessions(user_id, status);


-- learner_listening_answers
-- One row per answered listening item. A listening item can be answered once per session.

CREATE TABLE IF NOT EXISTS learner_listening_answers (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id  UUID        NOT NULL REFERENCES learner_listening_sessions(id) ON DELETE CASCADE,
  user_id     UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  item_id     TEXT        NOT NULL,
  cefr_band   TEXT        NOT NULL,
  is_correct  BOOLEAN     NOT NULL,
  answered_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT learner_listening_answers_session_item_unique UNIQUE (session_id, item_id)
);

ALTER TABLE learner_listening_answers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "learner_listening_answers: select own"
  ON learner_listening_answers;
CREATE POLICY "learner_listening_answers: select own"
  ON learner_listening_answers FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "learner_listening_answers: insert own session"
  ON learner_listening_answers;
CREATE POLICY "learner_listening_answers: insert own session"
  ON learner_listening_answers FOR INSERT WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM learner_listening_sessions s
      WHERE s.id = session_id AND s.user_id = auth.uid()
    )
  );

CREATE INDEX IF NOT EXISTS idx_learner_listening_answers_session_id
  ON learner_listening_answers(session_id);

CREATE INDEX IF NOT EXISTS idx_learner_listening_answers_user_id
  ON learner_listening_answers(user_id);


-- Note on service role
-- API routes use SUPABASE_SERVICE_ROLE_KEY which bypasses RLS by design.
-- Browser/client access remains scoped by the policies above.
