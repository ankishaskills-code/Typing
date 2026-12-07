-- Only English (QWERTY), Hindi Mangal InScript and Kruti Dev 010 are offered.
-- Mangal Remington (GAIL), Hindi Phonetic, Dvorak and Colemak are switched off (not deleted, so
-- past results keep their layout name and an admin can switch one back on under Layouts).
UPDATE keyboard_layouts SET is_enabled = 0 WHERE code IN ('hi-remington', 'hi-phonetic', 'en-dvorak', 'en-colemak');
UPDATE lessons SET is_active = 0 WHERE layout IN ('hi-remington', 'hi-phonetic', 'en-dvorak', 'en-colemak');
UPDATE typing_tests SET is_active = 0 WHERE layout IN ('hi-remington', 'hi-phonetic', 'en-dvorak', 'en-colemak');
-- move students to the closest remaining layout (Remington and Kruti Dev share key positions)
UPDATE students SET preferred_layout = 'hi-krutidev' WHERE preferred_layout = 'hi-remington';
UPDATE students SET preferred_layout = 'hi-inscript' WHERE preferred_layout = 'hi-phonetic';
UPDATE students SET preferred_layout = 'en-qwerty' WHERE preferred_layout IN ('en-dvorak', 'en-colemak');
UPDATE application_settings SET setting_value = '"en-qwerty"'
 WHERE setting_key = 'default_layout' AND setting_value IN ('"hi-remington"', '"hi-phonetic"', '"en-dvorak"', '"en-colemak"');
-- with Mangal Remington gone, "(Remington)" in the Kruti Dev name would only confuse
UPDATE keyboard_layouts SET name = 'Hindi Kruti Dev 010' WHERE code = 'hi-krutidev';
