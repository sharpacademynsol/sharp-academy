-- Migration 004: Verbal Learning V2 (Teaching Topics & Independent Checkpoints)

CREATE TABLE IF NOT EXISTS vl_teaching_topics (
  topic_id TEXT PRIMARY KEY,
  direction_group_code TEXT NOT NULL,
  unit_code TEXT NOT NULL,
  title_en TEXT NOT NULL,
  title_ur TEXT,
  concept_en TEXT NOT NULL,
  concept_ur TEXT,
  demo_en TEXT,
  demo_ur TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_vl_topics_group ON vl_teaching_topics(direction_group_code, sort_order);

CREATE TABLE IF NOT EXISTS vl_checkpoints (
  checkpoint_id TEXT PRIMARY KEY,
  direction_group_code TEXT NOT NULL UNIQUE,
  unit_code TEXT NOT NULL,
  prompt_en TEXT NOT NULL,
  prompt_ur TEXT,
  stimulus_text TEXT NOT NULL,
  options_json TEXT NOT NULL,
  correct_option_key TEXT NOT NULL,
  explanation_en TEXT,
  explanation_ur TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_vl_checkpoints_group ON vl_checkpoints(direction_group_code);
