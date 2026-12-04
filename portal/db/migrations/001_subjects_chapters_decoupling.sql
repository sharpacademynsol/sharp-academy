-- =============================================================
-- Migration 001: Subjects, Units/Chapters, Course-Subject Mapping
-- & Decoupling Verbal/Non-Verbal Intelligence Banks from Courses
-- =============================================================

-- 1. Academic Subjects (Reusable across Courses/Classes)
CREATE TABLE IF NOT EXISTS subjects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  description TEXT,
  color TEXT NOT NULL DEFAULT 'blue',
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 2. Units / Chapters inside each Subject
CREATE TABLE IF NOT EXISTS subject_chapters (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  subject_id INTEGER NOT NULL,
  chapter_number INTEGER NOT NULL DEFAULT 1,
  title TEXT NOT NULL,
  summary TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_subject_chapters_subject ON subject_chapters(subject_id, sort_order);

-- 3. Course <-> Subject Assignment (A Course/Class has multiple Subjects)
CREATE TABLE IF NOT EXISTS course_subjects (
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

-- 4. Rebuild question_bank with nullable course_id + subject_id & chapter_id
PRAGMA foreign_keys = OFF;

CREATE TABLE IF NOT EXISTS question_bank_new (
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
  FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE SET NULL,
  FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE SET NULL,
  FOREIGN KEY (chapter_id) REFERENCES subject_chapters(id) ON DELETE SET NULL,
  FOREIGN KEY (created_by) REFERENCES users(id)
);

INSERT INTO question_bank_new (
  id, course_id, subject_id, chapter_id, topic, difficulty, question_text, question_type,
  marks, options_json, correct_answer, explanation, tags, usage_count, created_by, created_at, updated_at
)
SELECT
  id, course_id, NULL, NULL, topic, difficulty, question_text, question_type,
  marks, options_json, correct_answer, explanation, tags, usage_count, created_by, created_at, updated_at
FROM question_bank;

DROP TABLE question_bank;
ALTER TABLE question_bank_new RENAME TO question_bank;

CREATE INDEX IF NOT EXISTS idx_qb_course_type ON question_bank(course_id, question_type);
CREATE INDEX IF NOT EXISTS idx_qb_subject_chapter ON question_bank(subject_id, chapter_id, question_type);
CREATE INDEX IF NOT EXISTS idx_qb_type ON question_bank(question_type);
CREATE INDEX IF NOT EXISTS idx_qb_difficulty ON question_bank(difficulty);

PRAGMA foreign_keys = ON;

-- 5. Decouple Verbal & Non-Verbal Intelligence questions from any course
UPDATE question_bank
SET course_id = NULL, subject_id = NULL, chapter_id = NULL
WHERE question_type IN ('verbal_reasoning', 'non_verbal');

-- 6. Preserve & Normalize all 5,006 Verbal Reasoning sub_type codes
UPDATE question_bank
SET options_json = json_set(options_json, '$.sub_type', 'analogy_tests')
WHERE question_type = 'verbal_reasoning' AND json_extract(options_json, '$.sub_type') = 'analogy';

UPDATE question_bank
SET options_json = json_set(options_json, '$.sub_type', 'coding_decoding')
WHERE question_type = 'verbal_reasoning' AND json_extract(options_json, '$.sub_type') = 'coding';

UPDATE question_bank
SET options_json = json_set(options_json, '$.sub_type', 'classification_odd_man_out')
WHERE question_type = 'verbal_reasoning' AND json_extract(options_json, '$.sub_type') = 'odd_one_out';

UPDATE question_bank
SET options_json = json_set(options_json, '$.sub_type', 'sequence_test')
WHERE question_type = 'verbal_reasoning' AND json_extract(options_json, '$.sub_type') = 'series';

-- 7. Seed Default Academic Subjects & Initial Chapters
INSERT OR IGNORE INTO subjects (id, name, code, description, color) VALUES
  (1, 'Physics', 'PHY', 'Mechanics, Optics, Electromagnetism & Modern Physics', 'indigo'),
  (2, 'Mathematics', 'MATH', 'Algebra, Geometry, Trigonometry, Calculus & Quantitative Reasoning', 'blue'),
  (3, 'English', 'ENG', 'Grammar, Comprehension, Vocabulary & Essay Composition', 'emerald'),
  (4, 'Urdu', 'URD', 'Urdu Grammar, Nasr, Nazm & Comprehension', 'amber'),
  (5, 'Computer Science', 'CS', 'Programming, Data Structures, Web & Computing Fundamentals', 'violet'),
  (6, 'General Science & Biology', 'GSB', 'Chemistry, Biology & Everyday General Science', 'teal');

INSERT OR IGNORE INTO subject_chapters (id, subject_id, chapter_number, title, summary, sort_order) VALUES
  (1, 1, 1, 'Unit 1: Physical Quantities & Measurement', 'SI units, scalars, vectors, and measurement precision', 1),
  (2, 1, 2, 'Unit 2: Kinematics & Dynamics', 'Motion, Newtons laws, momentum, and forces', 2),
  (3, 2, 1, 'Unit 1: Number Systems & Algebra', 'Real numbers, equations, polynomials, and ratios', 1),
  (4, 2, 2, 'Unit 2: Geometry & Trigonometry', 'Angles, triangles, circles, and trigonometric identities', 2),
  (5, 3, 1, 'Unit 1: Parts of Speech & Tenses', 'Core English grammar, sentence correction, and usage', 1),
  (6, 4, 1, 'Unit 1: Qawaid-o-Insha (قواعد و انشاء)', 'Urdu grammar, idioms, and comprehension', 1),
  (7, 5, 1, 'Unit 1: Computing & Web Foundations', 'Algorithms, networking, HTTP, and databases', 1),
  (8, 6, 1, 'Unit 1: Foundations of Life & Matter', 'Cell biology, atomic structure, and chemical reactions', 1);

-- Assign existing non-intelligence academic questions to matching Subjects & Chapters
UPDATE question_bank SET subject_id = 5, chapter_id = 7 WHERE course_id = 1 AND question_type NOT IN ('verbal_reasoning', 'non_verbal');
UPDATE question_bank SET subject_id = 2, chapter_id = 3 WHERE course_id = 4 AND question_type NOT IN ('verbal_reasoning', 'non_verbal');
UPDATE question_bank SET subject_id = 6, chapter_id = 8 WHERE subject_id IS NULL AND question_type NOT IN ('verbal_reasoning', 'non_verbal');

-- Link existing courses to default subjects
INSERT OR IGNORE INTO course_subjects (course_id, subject_id, is_compulsory, sort_order) VALUES
  (1, 5, 1, 1),
  (2, 6, 1, 1),
  (2, 1, 1, 2),
  (2, 3, 1, 3),
  (4, 1, 1, 1),
  (4, 2, 1, 2),
  (4, 3, 1, 3),
  (4, 4, 1, 4),
  (5, 5, 1, 1);
