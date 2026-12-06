-- Programming lessons skip leading indentation automatically after Enter.
ALTER TABLE lessons ADD COLUMN auto_indent TINYINT(1) NOT NULL DEFAULT 0 AFTER stop_on_error;
-- Lessons can optionally carry a passage category for "paragraph" style exercises.
ALTER TABLE typing_passages ADD COLUMN language ENUM('en','hi') NOT NULL DEFAULT 'en' AFTER layout;
UPDATE typing_passages SET language = IF(layout LIKE 'hi-%', 'hi', 'en');
CREATE INDEX idx_passages_language ON typing_passages (language, is_active);
