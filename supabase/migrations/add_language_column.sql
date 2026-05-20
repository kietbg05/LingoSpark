-- Add language column to materials and user_lessons tables for VSL support
-- Run this in Supabase SQL editor before deploying the VSL feature

ALTER TABLE materials
  ADD COLUMN IF NOT EXISTS language TEXT NOT NULL DEFAULT 'English';

ALTER TABLE user_lessons
  ADD COLUMN IF NOT EXISTS language TEXT NOT NULL DEFAULT 'English';

-- Index for cache lookup performance (topic+level+duration+sessionType+tone+language)
CREATE INDEX IF NOT EXISTS materials_language_idx ON materials (language);
