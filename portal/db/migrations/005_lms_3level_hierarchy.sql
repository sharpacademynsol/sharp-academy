-- Migration 005: 3-Level LMS Hierarchy (Subject -> Chapter [subtype] -> Topic [direction_group])

-- Add subtype_code to subject_chapters if not already present (handled safely in sync script for SQLite)
CREATE TABLE IF NOT EXISTS subject_topics (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  chapter_id INTEGER NOT NULL,
  topic_number INTEGER NOT NULL DEFAULT 1,
  title TEXT NOT NULL,
  title_ur TEXT,
  summary TEXT,
  direction_group_code TEXT,
  sort_order INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_subject_topics_chapter ON subject_topics(chapter_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_subject_topics_group ON subject_topics(direction_group_code);
