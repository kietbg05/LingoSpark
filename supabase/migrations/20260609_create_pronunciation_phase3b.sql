-- AI English Learning Module - Phase 3B pronunciation readiness practice
-- Run this in: Supabase Dashboard -> SQL Editor -> New query -> Run
-- Do NOT run supabase db push in production.

-- Pronunciation readiness fields are separate from learner_profiles.cefr_level.
-- This practice must not lower placement, change listening results, or unlock voice conversation.

ALTER TABLE learner_profiles
  ADD COLUMN IF NOT EXISTS pronunciation_readiness_score INTEGER,
  ADD COLUMN IF NOT EXISTS pronunciation_readiness_updated_at TIMESTAMPTZ;


-- learner_pronunciation_sessions
-- One row per pronunciation readiness practice attempt owned by a learner.

CREATE TABLE IF NOT EXISTS learner_pronunciation_sessions (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status          TEXT        NOT NULL DEFAULT 'in_progress'
                              CHECK (status IN ('in_progress', 'completed', 'abandoned')),
  total_items     INTEGER     NOT NULL DEFAULT 0,
  total_rating    INTEGER     NOT NULL DEFAULT 0,
  readiness_score INTEGER,
  completed_at    TIMESTAMPTZ,
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE learner_pronunciation_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "learner_pronunciation_sessions: select own"
  ON learner_pronunciation_sessions;
CREATE POLICY "learner_pronunciation_sessions: select own"
  ON learner_pronunciation_sessions FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "learner_pronunciation_sessions: insert own"
  ON learner_pronunciation_sessions;
CREATE POLICY "learner_pronunciation_sessions: insert own"
  ON learner_pronunciation_sessions FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "learner_pronunciation_sessions: update own"
  ON learner_pronunciation_sessions;
CREATE POLICY "learner_pronunciation_sessions: update own"
  ON learner_pronunciation_sessions FOR UPDATE USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_learner_pronunciation_sessions_user_id
  ON learner_pronunciation_sessions(user_id);

CREATE INDEX IF NOT EXISTS idx_learner_pronunciation_sessions_user_status
  ON learner_pronunciation_sessions(user_id, status);


-- learner_pronunciation_attempts
-- Stores phrase metadata and the learner's self-rating only. Audio is never uploaded or stored.

CREATE TABLE IF NOT EXISTS learner_pronunciation_attempts (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id   UUID        NOT NULL REFERENCES learner_pronunciation_sessions(id) ON DELETE CASCADE,
  user_id      UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  item_id      TEXT        NOT NULL,
  cefr_band    TEXT        NOT NULL CHECK (cefr_band IN ('A1', 'A2')),
  phrase_text  TEXT        NOT NULL,
  focus_text   TEXT        NOT NULL,
  self_rating  INTEGER     NOT NULL CHECK (self_rating BETWEEN 1 AND 5),
  answered_at  TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT learner_pronunciation_attempts_session_item_unique UNIQUE (session_id, item_id)
);

ALTER TABLE learner_pronunciation_attempts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "learner_pronunciation_attempts: select own"
  ON learner_pronunciation_attempts;
CREATE POLICY "learner_pronunciation_attempts: select own"
  ON learner_pronunciation_attempts FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "learner_pronunciation_attempts: insert own session"
  ON learner_pronunciation_attempts;
CREATE POLICY "learner_pronunciation_attempts: insert own session"
  ON learner_pronunciation_attempts FOR INSERT WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM learner_pronunciation_sessions s
      WHERE s.id = session_id AND s.user_id = auth.uid()
    )
  );

CREATE INDEX IF NOT EXISTS idx_learner_pronunciation_attempts_session_id
  ON learner_pronunciation_attempts(session_id);

CREATE INDEX IF NOT EXISTS idx_learner_pronunciation_attempts_user_id
  ON learner_pronunciation_attempts(user_id);


-- Note on service role
-- API routes use SUPABASE_SERVICE_ROLE_KEY which bypasses RLS by design.
-- Browser/client access remains scoped by the policies above.
