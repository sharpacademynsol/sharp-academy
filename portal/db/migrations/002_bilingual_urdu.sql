-- Migration 002: Optional side-by-side Urdu fields for bilingual questions
ALTER TABLE question_bank ADD COLUMN question_text_ur TEXT;
ALTER TABLE question_bank ADD COLUMN explanation_ur TEXT;
