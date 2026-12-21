-- Migration 007: Admin-Managed Per-Course Trial Configuration
ALTER TABLE courses ADD COLUMN trial_enabled INTEGER NOT NULL DEFAULT 1;
ALTER TABLE courses ADD COLUMN trial_days INTEGER NOT NULL DEFAULT 7;
ALTER TABLE courses ADD COLUMN trial_lessons_limit INTEGER NOT NULL DEFAULT 1;
ALTER TABLE courses ADD COLUMN trial_chapters_limit INTEGER NOT NULL DEFAULT 1;
ALTER TABLE courses ADD COLUMN trial_topics_limit INTEGER NOT NULL DEFAULT 2;
ALTER TABLE courses ADD COLUMN trial_allowed_topics_json TEXT;
