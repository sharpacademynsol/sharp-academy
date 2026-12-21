-- Migration 003: Verbal Intelligence Learning Layer & Progressive Training Tables
-- Non-destructive layer joining to question_bank via sub_type_code and direction_group_code.

CREATE TABLE IF NOT EXISTS vl_sub_types (
  sub_type_code TEXT PRIMARY KEY,
  category_code TEXT NOT NULL DEFAULT 'verbal_tests',
  sort_order INTEGER NOT NULL DEFAULT 0,
  title_en TEXT NOT NULL,
  title_ur TEXT,
  description_en TEXT,
  description_ur TEXT,
  learning_objectives_json_en TEXT,
  learning_objectives_json_ur TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS vl_direction_groups (
  direction_group_code TEXT PRIMARY KEY,
  sub_type_code TEXT NOT NULL,
  curriculum_id TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  title_en TEXT NOT NULL,
  title_ur TEXT,
  description_en TEXT,
  description_ur TEXT,
  directions_en TEXT NOT NULL,
  directions_ur TEXT,
  prompt_en TEXT,
  prompt_ur TEXT,
  rules_json_en TEXT,
  rules_json_ur TEXT,
  objectives_json_en TEXT,
  objectives_json_ur TEXT,
  pitfalls_json_en TEXT,
  pitfalls_json_ur TEXT,
  payload_kind TEXT,
  payload_fields_json TEXT,
  language_mode TEXT DEFAULT 'english_tokens_ltr',
  default_marks INTEGER DEFAULT 10,
  default_difficulty TEXT DEFAULT 'medium',
  content_version INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'published',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS vl_reference_assets (
  reference_id TEXT PRIMARY KEY,
  title_en TEXT NOT NULL,
  title_ur TEXT,
  asset_type TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS vl_group_references (
  link_id INTEGER PRIMARY KEY AUTOINCREMENT,
  direction_group_code TEXT NOT NULL,
  reference_id TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 1,
  UNIQUE(direction_group_code, reference_id)
);

CREATE TABLE IF NOT EXISTS vl_relationship_taxonomy (
  relationship_code TEXT PRIMARY KEY,
  title_en TEXT NOT NULL,
  title_ur TEXT,
  description_en TEXT,
  description_ur TEXT,
  example_pair TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS vl_examples (
  example_id TEXT PRIMARY KEY,
  direction_group_code TEXT NOT NULL,
  example_kind TEXT NOT NULL DEFAULT 'supplementary',
  relationship_code TEXT,
  stimulus_en TEXT,
  stimulus_ur TEXT,
  payload_json TEXT,
  sort_order INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS vl_example_options (
  option_id TEXT PRIMARY KEY,
  example_id TEXT NOT NULL,
  option_key TEXT NOT NULL,
  label_en TEXT,
  label_ur TEXT,
  value_json TEXT,
  sort_order INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS vl_example_solutions (
  example_id TEXT PRIMARY KEY,
  correct_option_key TEXT NOT NULL,
  explanation_en TEXT,
  explanation_ur TEXT,
  solution_json TEXT
);

-- Course Registration & Progressive Training Tables
CREATE TABLE IF NOT EXISTS course_intelligence_units (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  course_id INTEGER NOT NULL,
  sub_type_code TEXT NOT NULL,
  direction_group_code TEXT NOT NULL,
  unit_order INTEGER NOT NULL DEFAULT 1,
  practice_question_count INTEGER NOT NULL DEFAULT 10,
  mastery_threshold_pct INTEGER NOT NULL DEFAULT 70,
  is_required INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(course_id, direction_group_code)
);

CREATE TABLE IF NOT EXISTS learner_group_progress (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL,
  course_id INTEGER NOT NULL,
  direction_group_code TEXT NOT NULL,
  lesson_status TEXT NOT NULL DEFAULT 'not_started',
  attempted_count INTEGER NOT NULL DEFAULT 0,
  correct_count INTEGER NOT NULL DEFAULT 0,
  best_score_pct REAL NOT NULL DEFAULT 0,
  last_attempt_at TEXT,
  completed_at TEXT,
  UNIQUE(student_id, course_id, direction_group_code)
);

CREATE TABLE IF NOT EXISTS learner_practice_attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL,
  course_id INTEGER NOT NULL,
  direction_group_code TEXT NOT NULL,
  question_bank_id INTEGER,
  example_id TEXT,
  selected_option_key TEXT NOT NULL,
  is_correct INTEGER NOT NULL DEFAULT 0,
  mode TEXT NOT NULL DEFAULT 'practice',
  duration_ms INTEGER,
  language TEXT DEFAULT 'en',
  submitted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
