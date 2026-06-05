-- AI English Learning Module — Phase 1 tables
-- Run this in: Supabase Dashboard → SQL Editor → New query → Run
-- Do NOT run supabase db push in production.

-- ── learner_profiles ─────────────────────────────────────────────────────────
-- One row per user. Stores the learner's current CEFR level and onboarding state.

CREATE TABLE IF NOT EXISTS learner_profiles (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  cefr_level   TEXT        NOT NULL DEFAULT 'A1',  -- 'A1'|'A2'|'B1'|'B2'|'C1'
  onboarded_at TIMESTAMPTZ,                         -- NULL = not yet onboarded
  created_at   TIMESTAMPTZ DEFAULT NOW(),
  updated_at   TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id)
);

ALTER TABLE learner_profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "learner_profiles: select own"
  ON learner_profiles FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "learner_profiles: insert own"
  ON learner_profiles FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "learner_profiles: update own"
  ON learner_profiles FOR UPDATE USING (auth.uid() = user_id);


-- ── assessment_sessions ──────────────────────────────────────────────────────
-- One row per assessment attempt. Tracks overall progress and final result.

CREATE TABLE IF NOT EXISTS assessment_sessions (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status        TEXT        NOT NULL DEFAULT 'in_progress',  -- 'in_progress'|'completed'|'abandoned'
  total_asked   INTEGER     NOT NULL DEFAULT 0,
  total_correct INTEGER     NOT NULL DEFAULT 0,
  cefr_result   TEXT,                                        -- set on completion
  completed_at  TIMESTAMPTZ,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE assessment_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "assessment_sessions: select own"
  ON assessment_sessions FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "assessment_sessions: insert own"
  ON assessment_sessions FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "assessment_sessions: update own"
  ON assessment_sessions FOR UPDATE USING (auth.uid() = user_id);

CREATE INDEX idx_assessment_sessions_user_id
  ON assessment_sessions(user_id);

CREATE INDEX idx_assessment_sessions_user_status
  ON assessment_sessions(user_id, status);


-- ── assessment_answers ───────────────────────────────────────────────────────
-- One row per answered question. Enables per-skill analytics in later phases.

CREATE TABLE IF NOT EXISTS assessment_answers (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id   UUID        NOT NULL REFERENCES assessment_sessions(id) ON DELETE CASCADE,
  user_id      UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  question_id  TEXT        NOT NULL,  -- stable key e.g. "v1_vocab_A1_01"
  skill_area   TEXT        NOT NULL,  -- 'vocabulary'|'grammar'|'listening'
  cefr_band    TEXT        NOT NULL,  -- 'A1'|'A2'|'B1'|'B2'|'C1'
  is_correct   BOOLEAN     NOT NULL,
  answered_at  TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE assessment_answers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "assessment_answers: select own"
  ON assessment_answers FOR SELECT USING (auth.uid() = user_id);

-- Tightened: also verifies that session_id references a session owned by the
-- inserting user, preventing answers being injected into another user's session.
CREATE POLICY "assessment_answers: insert own"
  ON assessment_answers FOR INSERT WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM assessment_sessions s
      WHERE s.id = session_id AND s.user_id = auth.uid()
    )
  );

CREATE INDEX idx_assessment_answers_session_id
  ON assessment_answers(session_id);

CREATE INDEX idx_assessment_answers_user_id
  ON assessment_answers(user_id);


-- ── Note on service role ──────────────────────────────────────────────────────
-- API routes use SUPABASE_SERVICE_ROLE_KEY which bypasses RLS by design.
-- This is consistent with the existing pattern for user_lessons, usage, etc.
