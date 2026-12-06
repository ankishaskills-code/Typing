-- TypeMaster Pro: initial schema (MySQL 8+/MariaDB 10.6+)
-- All tables use utf8mb4 so Devanagari (Hindi) content is stored correctly.

CREATE TABLE users (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(120) NOT NULL,
  username VARCHAR(60) NOT NULL,
  email VARCHAR(190) NULL,
  password_hash VARCHAR(100) NOT NULL,
  role ENUM('admin','teacher','student') NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  last_login_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_username (username),
  UNIQUE KEY uq_users_email (email),
  KEY idx_users_role (role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE teachers (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT UNSIGNED NOT NULL,
  phone VARCHAR(30) NULL,
  department VARCHAR(120) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_teachers_user (user_id),
  CONSTRAINT fk_teachers_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE students (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT UNSIGNED NOT NULL,
  teacher_id INT UNSIGNED NULL,
  roll_no VARCHAR(40) NULL,
  batch VARCHAR(80) NULL,
  phone VARCHAR(30) NULL,
  daily_goal_minutes SMALLINT UNSIGNED NOT NULL DEFAULT 15,
  target_wpm SMALLINT UNSIGNED NOT NULL DEFAULT 30,
  target_accuracy TINYINT UNSIGNED NOT NULL DEFAULT 95,
  preferred_layout VARCHAR(30) NOT NULL DEFAULT 'en-qwerty',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_students_user (user_id),
  KEY idx_students_teacher (teacher_id),
  KEY idx_students_batch (batch),
  CONSTRAINT fk_students_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_students_teacher FOREIGN KEY (teacher_id) REFERENCES teachers(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE keyboard_layouts (
  code VARCHAR(30) NOT NULL,
  name VARCHAR(80) NOT NULL,
  language ENUM('en','hi') NOT NULL,
  input_method VARCHAR(30) NOT NULL,
  description VARCHAR(255) NULL,
  is_enabled TINYINT(1) NOT NULL DEFAULT 1,
  sort_order SMALLINT NOT NULL DEFAULT 0,
  PRIMARY KEY (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE lessons (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  slug VARCHAR(80) NOT NULL,
  title VARCHAR(150) NOT NULL,
  level ENUM('beginner','intermediate','advanced') NOT NULL,
  layout VARCHAR(30) NOT NULL DEFAULT 'en-qwerty',
  sort_order SMALLINT NOT NULL DEFAULT 0,
  instructions TEXT NOT NULL,
  focus_keys VARCHAR(255) NULL,
  min_accuracy TINYINT UNSIGNED NOT NULL DEFAULT 90,
  min_wpm SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  stop_on_error TINYINT(1) NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_by INT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_lessons_slug (slug),
  KEY idx_lessons_layout_level (layout, level, sort_order),
  CONSTRAINT fk_lessons_layout FOREIGN KEY (layout) REFERENCES keyboard_layouts(code),
  CONSTRAINT fk_lessons_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE lesson_contents (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  lesson_id INT UNSIGNED NOT NULL,
  sort_order SMALLINT NOT NULL DEFAULT 0,
  title VARCHAR(150) NULL,
  content TEXT NOT NULL,
  PRIMARY KEY (id),
  KEY idx_lc_lesson (lesson_id, sort_order),
  CONSTRAINT fk_lc_lesson FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE typing_passages (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  title VARCHAR(150) NOT NULL,
  layout VARCHAR(30) NOT NULL DEFAULT 'en-qwerty',
  difficulty ENUM('easy','medium','hard') NOT NULL DEFAULT 'medium',
  category VARCHAR(60) NOT NULL DEFAULT 'general',
  content MEDIUMTEXT NOT NULL,
  word_count INT UNSIGNED NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_by INT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_passages_layout (layout, difficulty, is_active),
  CONSTRAINT fk_passages_layout FOREIGN KEY (layout) REFERENCES keyboard_layouts(code),
  CONSTRAINT fk_passages_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE typing_tests (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  title VARCHAR(150) NOT NULL,
  description VARCHAR(500) NULL,
  layout VARCHAR(30) NOT NULL DEFAULT 'en-qwerty',
  duration_seconds INT UNSIGNED NOT NULL,
  passage_id INT UNSIGNED NULL COMMENT 'NULL = random passage each attempt',
  difficulty ENUM('easy','medium','hard') NULL,
  allow_backspace TINYINT(1) NOT NULL DEFAULT 1,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_by INT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_tests_active (is_active, layout),
  CONSTRAINT fk_tests_layout FOREIGN KEY (layout) REFERENCES keyboard_layouts(code),
  CONSTRAINT fk_tests_passage FOREIGN KEY (passage_id) REFERENCES typing_passages(id) ON DELETE SET NULL,
  CONSTRAINT fk_tests_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- One row per finished typing activity of any kind (lesson exercise, practice, game, test).
CREATE TABLE typing_statistics (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id INT UNSIGNED NOT NULL,
  activity ENUM('lesson','practice','game','test') NOT NULL,
  mode VARCHAR(60) NULL,
  layout VARCHAR(30) NOT NULL,
  lesson_id INT UNSIGNED NULL,
  duration_ms INT UNSIGNED NOT NULL,
  total_keystrokes INT UNSIGNED NOT NULL DEFAULT 0,
  correct_keystrokes INT UNSIGNED NOT NULL DEFAULT 0,
  incorrect_keystrokes INT UNSIGNED NOT NULL DEFAULT 0,
  backspaces INT UNSIGNED NOT NULL DEFAULT 0,
  typed_chars INT UNSIGNED NOT NULL DEFAULT 0,
  correct_chars INT UNSIGNED NOT NULL DEFAULT 0,
  gross_wpm DECIMAL(6,2) NOT NULL DEFAULT 0,
  net_wpm DECIMAL(6,2) NOT NULL DEFAULT 0,
  cpm DECIMAL(7,2) NOT NULL DEFAULT 0,
  accuracy DECIMAL(5,2) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_stats_student_date (student_id, created_at),
  KEY idx_stats_activity (activity, created_at),
  CONSTRAINT fk_stats_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  CONSTRAINT fk_stats_lesson FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE test_attempts (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id INT UNSIGNED NOT NULL,
  test_id INT UNSIGNED NULL,
  statistic_id BIGINT UNSIGNED NULL,
  layout VARCHAR(30) NOT NULL,
  title VARCHAR(150) NOT NULL,
  duration_seconds INT UNSIGNED NOT NULL,
  elapsed_ms INT UNSIGNED NOT NULL,
  -- Raw keystroke statistics (every key press counts, even if later corrected)
  total_keystrokes INT UNSIGNED NOT NULL,
  correct_keystrokes INT UNSIGNED NOT NULL,
  incorrect_keystrokes INT UNSIGNED NOT NULL,
  backspaces INT UNSIGNED NOT NULL,
  -- Final (corrected) text statistics
  typed_chars INT UNSIGNED NOT NULL,
  correct_chars INT UNSIGNED NOT NULL,
  incorrect_chars INT UNSIGNED NOT NULL,
  correct_words INT UNSIGNED NOT NULL,
  incorrect_words INT UNSIGNED NOT NULL,
  total_errors INT UNSIGNED NOT NULL,
  gross_wpm DECIMAL(6,2) NOT NULL,
  net_wpm DECIMAL(6,2) NOT NULL,
  cpm DECIMAL(7,2) NOT NULL,
  accuracy DECIMAL(5,2) NOT NULL,
  text_accuracy DECIMAL(5,2) NOT NULL,
  grade VARCHAR(3) NOT NULL,
  target_text MEDIUMTEXT NOT NULL,
  typed_text MEDIUMTEXT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_attempts_student (student_id, created_at),
  KEY idx_attempts_test (test_id),
  KEY idx_attempts_netwpm (net_wpm),
  CONSTRAINT fk_attempts_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  CONSTRAINT fk_attempts_test FOREIGN KEY (test_id) REFERENCES typing_tests(id) ON DELETE SET NULL,
  CONSTRAINT fk_attempts_stat FOREIGN KEY (statistic_id) REFERENCES typing_statistics(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE student_progress (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id INT UNSIGNED NOT NULL,
  lesson_id INT UNSIGNED NOT NULL,
  status ENUM('in_progress','completed') NOT NULL DEFAULT 'in_progress',
  exercises_done SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  best_wpm DECIMAL(6,2) NOT NULL DEFAULT 0,
  best_accuracy DECIMAL(5,2) NOT NULL DEFAULT 0,
  attempts INT UNSIGNED NOT NULL DEFAULT 0,
  completed_at DATETIME NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_progress (student_id, lesson_id),
  KEY idx_progress_lesson (lesson_id),
  CONSTRAINT fk_progress_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  CONSTRAINT fk_progress_lesson FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE key_performance (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id INT UNSIGNED NOT NULL,
  layout VARCHAR(30) NOT NULL,
  key_char VARCHAR(8) NOT NULL COLLATE utf8mb4_bin,
  hits INT UNSIGNED NOT NULL DEFAULT 0,
  errors INT UNSIGNED NOT NULL DEFAULT 0,
  total_latency_ms BIGINT UNSIGNED NOT NULL DEFAULT 0,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_keyperf (student_id, layout, key_char),
  CONSTRAINT fk_keyperf_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE achievements (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  code VARCHAR(60) NOT NULL,
  name VARCHAR(100) NOT NULL,
  description VARCHAR(255) NOT NULL,
  icon VARCHAR(16) NOT NULL,
  criteria_type VARCHAR(40) NOT NULL,
  criteria_value INT NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_achievements_code (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE student_achievements (
  student_id INT UNSIGNED NOT NULL,
  achievement_id INT UNSIGNED NOT NULL,
  earned_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (student_id, achievement_id),
  CONSTRAINT fk_sa_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  CONSTRAINT fk_sa_achievement FOREIGN KEY (achievement_id) REFERENCES achievements(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE certificates (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  certificate_no VARCHAR(40) NOT NULL,
  student_id INT UNSIGNED NOT NULL,
  attempt_id INT UNSIGNED NOT NULL,
  issued_by INT UNSIGNED NULL,
  is_revoked TINYINT(1) NOT NULL DEFAULT 0,
  issued_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_cert_no (certificate_no),
  UNIQUE KEY uq_cert_attempt (attempt_id),
  KEY idx_cert_student (student_id),
  CONSTRAINT fk_cert_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  CONSTRAINT fk_cert_attempt FOREIGN KEY (attempt_id) REFERENCES test_attempts(id) ON DELETE CASCADE,
  CONSTRAINT fk_cert_issuer FOREIGN KEY (issued_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE assignments (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  assigned_by INT UNSIGNED NOT NULL,
  student_id INT UNSIGNED NOT NULL,
  type ENUM('lesson','test','practice_target') NOT NULL,
  lesson_id INT UNSIGNED NULL,
  test_id INT UNSIGNED NULL,
  target_wpm SMALLINT UNSIGNED NULL,
  target_accuracy TINYINT UNSIGNED NULL,
  target_minutes SMALLINT UNSIGNED NULL,
  notes VARCHAR(500) NULL,
  due_date DATE NULL,
  status ENUM('pending','completed') NOT NULL DEFAULT 'pending',
  completed_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_assign_student (student_id, status),
  KEY idx_assign_by (assigned_by),
  CONSTRAINT fk_assign_by FOREIGN KEY (assigned_by) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_assign_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  CONSTRAINT fk_assign_lesson FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON DELETE CASCADE,
  CONSTRAINT fk_assign_test FOREIGN KEY (test_id) REFERENCES typing_tests(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE game_scores (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id INT UNSIGNED NOT NULL,
  game VARCHAR(30) NOT NULL,
  score INT UNSIGNED NOT NULL,
  level SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  wpm DECIMAL(6,2) NOT NULL DEFAULT 0,
  accuracy DECIMAL(5,2) NOT NULL DEFAULT 0,
  play_date DATE NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_games_student (student_id, game),
  KEY idx_games_daily (game, play_date, score),
  CONSTRAINT fk_games_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE application_settings (
  setting_key VARCHAR(80) NOT NULL,
  setting_value MEDIUMTEXT NOT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (setting_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE login_attempts (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  identifier VARCHAR(190) NOT NULL,
  ip VARCHAR(64) NOT NULL,
  success TINYINT(1) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_login_ident (identifier, created_at),
  KEY idx_login_ip (ip, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
