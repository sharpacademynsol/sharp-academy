# Sharp Academy — Subjective Syllabus & Question Bank Database Schema

Extracted directly from the project SQLite/D1 database (`.wrangler/state/v3/d1/miniflare-D1DatabaseObject/...sqlite`).

---

## 1. Subjective & Course Syllabus Schema

### 1.1 `subjects` (8 active rows: `PHY`, `MATH`, `ENG`, `URD`, `CS`, `GSB`, `VR`, `NVR`)
```sql
CREATE TABLE subjects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  description TEXT,
  color TEXT NOT NULL DEFAULT 'blue',
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
```

### 1.2 `subject_chapters` (49 rows)
```sql
CREATE TABLE subject_chapters (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  subject_id INTEGER NOT NULL,
  chapter_number INTEGER NOT NULL DEFAULT 1,
  title TEXT NOT NULL,
  summary TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  direction_group_code TEXT,
  subtype_code TEXT,
  title_ur TEXT,
  FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
);
```

### 1.3 `subject_topics` (171 rows)
```sql
CREATE TABLE subject_topics (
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
```

### 1.4 Course Syllabus & Lesson Delivery (`course_subjects`, `course_modules`, `lessons`, `course_intelligence_units`)
```sql
CREATE TABLE course_subjects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  course_id INTEGER NOT NULL,
  subject_id INTEGER NOT NULL,
  is_compulsory INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE,
  FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE,
  UNIQUE(course_id, subject_id)
);

CREATE TABLE course_modules (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  course_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  summary TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE
);

CREATE TABLE lessons (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  module_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  slug TEXT NOT NULL,
  lesson_type TEXT NOT NULL CHECK (lesson_type IN ('video', 'document', 'live_stream', 'quiz')),
  content_markdown TEXT,
  video_url TEXT,
  duration_minutes INTEGER NOT NULL DEFAULT 45,
  is_preview_allowed INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  direction_group_code TEXT,
  subject_topic_id INTEGER,
  practice_question_count INTEGER DEFAULT 10,
  mastery_threshold_pct INTEGER DEFAULT 70,
  is_published INTEGER NOT NULL DEFAULT 1,
  FOREIGN KEY (module_id) REFERENCES course_modules(id) ON DELETE CASCADE
);

CREATE TABLE course_intelligence_units (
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
```

### 1.5 Learning Notes, Subtopics & Guided Worked Examples (`vl_*`)
```sql
CREATE TABLE vl_sub_types (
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

CREATE TABLE vl_direction_groups (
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

CREATE TABLE vl_teaching_topics (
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

CREATE TABLE vl_examples (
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

CREATE TABLE vl_example_options (
  option_id TEXT PRIMARY KEY,
  example_id TEXT NOT NULL,
  option_key TEXT NOT NULL,
  label_en TEXT,
  label_ur TEXT,
  value_json TEXT,
  sort_order INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE vl_example_solutions (
  example_id TEXT PRIMARY KEY,
  correct_option_key TEXT NOT NULL,
  explanation_en TEXT,
  explanation_ur TEXT,
  solution_json TEXT
);
```

---

## 2. Question Bank & Taxonomy Schema

### 2.1 `question_types` (10 rows)
```sql
CREATE TABLE question_types (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL,
  label_ur TEXT,
  category TEXT NOT NULL DEFAULT 'academic',
  description TEXT,
  has_subtypes INTEGER NOT NULL DEFAULT 0,
  is_system INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
```

### 2.2 `question_subtypes` (40 rows)
```sql
CREATE TABLE question_subtypes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  parent_type TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL,
  label_ur TEXT,
  description TEXT,
  icon TEXT,
  is_system INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
```

### 2.3 `question_direction_groups` (167 rows)
```sql
CREATE TABLE question_direction_groups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  parent_type TEXT NOT NULL,
  subtype_code TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  title_ur TEXT,
  directions_en TEXT NOT NULL,
  directions_ur TEXT,
  hint_en TEXT,
  hint_ur TEXT,
  example_json TEXT,
  requires_stem INTEGER NOT NULL DEFAULT 1,
  is_system INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
```

### 2.4 `question_bank` (27,539 rows)
```sql
CREATE TABLE "question_bank" (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  course_id INTEGER,
  subject_id INTEGER,
  chapter_id INTEGER,
  topic TEXT,
  difficulty TEXT NOT NULL DEFAULT 'medium' CHECK (difficulty IN ('easy', 'medium', 'hard')),
  question_text TEXT NOT NULL,
  question_type TEXT NOT NULL,
  marks INTEGER NOT NULL DEFAULT 10,
  options_json TEXT,
  correct_answer TEXT NOT NULL,
  explanation TEXT,
  tags TEXT,
  usage_count INTEGER NOT NULL DEFAULT 0,
  created_by INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  question_text_ur TEXT,
  explanation_ur TEXT,
  FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE SET NULL,
  FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE SET NULL,
  FOREIGN KEY (chapter_id) REFERENCES subject_chapters(id) ON DELETE SET NULL,
  FOREIGN KEY (created_by) REFERENCES users(id)
);
```

### 2.5 `exam_questions` (19 rows)
```sql
CREATE TABLE "exam_questions" (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  exam_id INTEGER NOT NULL,
  question_text TEXT NOT NULL,
  question_type TEXT NOT NULL,
  marks INTEGER NOT NULL DEFAULT 1,
  options_json TEXT,
  correct_answer TEXT NOT NULL,
  explanation TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  bank_question_id INTEGER REFERENCES question_bank(id) ON DELETE SET NULL,
  is_modified_from_source INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE
);
```

---

## 3. `question_bank` Payload Formats (`options_json` & `correct_answer`)

Current counts by `question_type`:
- `verbal_reasoning`: 24,398
- `non_verbal`: 3,123
- `mcq`: 9
- `fill_blank`: 2
- `short_answer`: 2
- `long_answer`: 1
- `true_false`: 1
- `numerical`: 1
- `multi_select`: 1
- `column_mapping`: 1

### Subjective & Academic Types
1. **`short_answer`**
   - `options_json`: `{"keywords": ["inertia", "rest", ...], "model_answer": "..."}`
   - `correct_answer`: `"An object at rest..."`
2. **`long_answer`**
   - `options_json`: `{"min_words": 30, "rubric": "...", "model_answer": "..."}`
   - `correct_answer`: Full derivation / model answer string (supports LaTeX `$...$`).
3. **`mcq`**
   - `options_json`: `[{"id": 1, "text": "..."}, {"id": 2, "text": "..."}, ...]`
   - `correct_answer`: `"2"` (1-based option ID)
4. **`multi_select`**
   - `options_json`: `[{"id": 1, "text": "..."}, ...]`
   - `correct_answer`: `'["1","3"]'` (JSON array of IDs)
5. **`true_false`**
   - `options_json`: `[{"id": "true", "text": "True"}, {"id": "false", "text": "False"}]`
   - `correct_answer`: `"true"` or `"false"`
6. **`fill_blank`**
   - `options_json`: `{"accepted": ["Au", "AU"], "case_sensitive": false, "placeholder": "..."}`
   - `correct_answer`: `"Au"`
7. **`numerical`**
   - `options_json`: `{"exact": 98, "tolerance": 0.5, "unit": "N"}`
   - `correct_answer`: `"98 N"`
8. **`column_mapping`**
   - `options_json`: `{"left": [{"id": "L1", "text": "..."}], "right": [{"id": "R1", "text": "..."}]}`
   - `correct_answer`: `'{"L1":"R1","L2":"R2","L3":"R3"}'`

### Intelligence Types (`verbal_reasoning`, `non_verbal`)
- **`verbal_reasoning`**: `options_json` stores `sub_type`, `group_code`, `options` (A–E), and type-specific fields (e.g. `pair1_left`, `series_tokens`, `words`, `diagram_image`). `correct_answer` is `"1"`–`"5"`.
- **`non_verbal`**: `options_json` stores `sub_type`, `group_code`, `problem_images` (array of `/uploads/non-verbal/...` URLs), optional `target_slot` + `target_placeholder: "?"`, and `options` (`[{ id, label, image_url, text }]`). `correct_answer` is `"1"`–`"5"`.
