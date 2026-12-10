-- ============================================================================
-- SPK-PSB SD Luqman Al-Hakim Surabaya — MySQL 8 Schema (Aiven Compatible)
-- All tables declare explicit PRIMARY KEYs (required by Aiven MySQL).
-- ============================================================================

SET NAMES utf8mb4;
SET time_zone = '+07:00';

-- 1. Staff & Admin Accounts (store scrypt/bcrypt hashes only — never plaintext)
CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(64) NOT NULL,
  email VARCHAR(191) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  display_name VARCHAR(120) NOT NULL,
  initials VARCHAR(4) NOT NULL,
  role ENUM('admin', 'staff') NOT NULL DEFAULT 'staff',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Master Criteria SMART (C1 - C4)
CREATE TABLE IF NOT EXISTS criteria (
  id VARCHAR(16) NOT NULL,
  code VARCHAR(8) NOT NULL,
  sort_order TINYINT UNSIGNED NOT NULL,
  name VARCHAR(120) NOT NULL,
  short_name VARCHAR(60) NOT NULL,
  range_column_label VARCHAR(120) NOT NULL,
  input_label VARCHAR(120) NOT NULL,
  input_placeholder VARCHAR(120) NOT NULL,
  weight DECIMAL(5,2) NOT NULL,
  accent_tone ENUM('primary', 'secondary', 'tertiary', 'success') NOT NULL DEFAULT 'primary',
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_criteria_code (code),
  CONSTRAINT chk_criteria_weight CHECK (weight >= 0 AND weight <= 100)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Sub-Criteria Conversion Table (1 - 100 utility values)
CREATE TABLE IF NOT EXISTS sub_criteria (
  id VARCHAR(64) NOT NULL,
  criterion_id VARCHAR(16) NOT NULL,
  label VARCHAR(120) NOT NULL,
  short_label VARCHAR(80) NOT NULL,
  score TINYINT UNSIGNED NOT NULL,
  category VARCHAR(60) NOT NULL,
  tone ENUM('primary', 'secondary', 'tertiary', 'success', 'neutral', 'error') NOT NULL DEFAULT 'neutral',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_sub_criteria_criterion (criterion_id),
  CONSTRAINT fk_sub_criteria_criterion
    FOREIGN KEY (criterion_id) REFERENCES criteria (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT chk_sub_criteria_score CHECK (score BETWEEN 1 AND 100)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Prospective Students, Document Verification, Schedule & SMART Results
CREATE TABLE IF NOT EXISTS students (
  id VARCHAR(64) NOT NULL,
  full_name VARCHAR(160) NOT NULL,
  observation_schedule DATETIME NOT NULL,
  doc_biodata TINYINT(1) NOT NULL DEFAULT 0,
  doc_akta_kelahiran TINYINT(1) NOT NULL DEFAULT 0,
  doc_kartu_keluarga TINYINT(1) NOT NULL DEFAULT 0,
  doc_surat_lulus_tk TINYINT(1) NOT NULL DEFAULT 0,
  observed TINYINT(1) NOT NULL DEFAULT 0,
  c1_sub_id VARCHAR(64) NULL,
  c2_sub_id VARCHAR(64) NULL,
  c3_sub_id VARCHAR(64) NULL,
  c4_sub_id VARCHAR(64) NULL,
  smart_score DECIMAL(5,2) NULL,
  class_group ENUM('Kelas A', 'Kelas B', 'Kelas C', 'Kelas D', 'Proses', 'Belum Memenuhi') NOT NULL DEFAULT 'Proses',
  admission_status ENUM('Diterima', 'Cadangan', 'Proses') NOT NULL DEFAULT 'Proses',
  academic_year VARCHAR(20) NOT NULL DEFAULT '2026/2027',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_students_year_score (academic_year, smart_score),
  KEY idx_students_schedule (observation_schedule),
  KEY idx_students_class (class_group),
  CONSTRAINT fk_students_c1 FOREIGN KEY (c1_sub_id) REFERENCES sub_criteria (id) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_students_c2 FOREIGN KEY (c2_sub_id) REFERENCES sub_criteria (id) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_students_c3 FOREIGN KEY (c3_sub_id) REFERENCES sub_criteria (id) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_students_c4 FOREIGN KEY (c4_sub_id) REFERENCES sub_criteria (id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4b. Extensible Student Criterion Scores (supports dynamically added criteria C5, C6, ...)
CREATE TABLE IF NOT EXISTS student_scores (
  student_id VARCHAR(64) NOT NULL,
  criterion_id VARCHAR(16) NOT NULL,
  sub_criterion_id VARCHAR(64) NOT NULL,
  PRIMARY KEY (student_id, criterion_id),
  KEY idx_student_scores_sub (sub_criterion_id),
  CONSTRAINT fk_student_scores_student
    FOREIGN KEY (student_id) REFERENCES students (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_student_scores_criterion
    FOREIGN KEY (criterion_id) REFERENCES criteria (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_student_scores_sub
    FOREIGN KEY (sub_criterion_id) REFERENCES sub_criteria (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Academic Year & Quota Settings
CREATE TABLE IF NOT EXISTS app_settings (
  setting_key VARCHAR(64) NOT NULL,
  setting_value VARCHAR(255) NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (setting_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Admission Notifications
CREATE TABLE IF NOT EXISTS notifications (
  id VARCHAR(64) NOT NULL,
  title VARCHAR(191) NOT NULL,
  detail TEXT NOT NULL,
  target_route VARCHAR(32) NOT NULL DEFAULT 'dashboard',
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_notifications_read_created (is_read, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- Seed Data: Criteria, Sub-Criteria, Settings & Sample Students
-- ============================================================================

INSERT INTO app_settings (setting_key, setting_value) VALUES
  ('school_name', 'SD Luqman Al-Hakim Surabaya'),
  ('academic_year', 'TA 2026/2027'),
  ('total_quota', '120')
ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value);

INSERT INTO criteria (id, code, sort_order, name, short_name, range_column_label, input_label, input_placeholder, weight, accent_tone) VALUES
  ('c1', 'C1', 1, 'Rata-rata Tes IQ', 'Tes IQ', 'Rentang Nilai Tes IQ', 'Rentang Tes IQ', 'Contoh: 90 - 99', 40.00, 'primary'),
  ('c2', 'C2', 2, 'Penghasilan Orang Tua', 'Penghasilan', 'Rentang Penghasilan Orang Tua', 'Rentang Penghasilan', 'Contoh: < Rp 1.000.000', 30.00, 'secondary'),
  ('c3', 'C3', 3, 'Relasi Keluarga', 'Relasi', 'Kategori Relasi Keluarga', 'Kategori Relasi', 'Contoh: Keluarga Guru / Yayasan', 20.00, 'tertiary'),
  ('c4', 'C4', 4, 'Prestasi Anak', 'Prestasi', 'Tingkat Prestasi Anak', 'Tingkat Prestasi', 'Contoh: Internasional', 10.00, 'success')
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  short_name = VALUES(short_name),
  weight = VALUES(weight),
  accent_tone = VALUES(accent_tone);

INSERT INTO sub_criteria (id, criterion_id, label, short_label, score, category, tone) VALUES
  ('c1-100', 'c1', '>= 140', '>= 140', 100, 'Sangat Tinggi', 'success'),
  ('c1-80',  'c1', '130 - 139', '130-139', 80, 'Tinggi', 'secondary'),
  ('c1-60',  'c1', '120 - 129', '120-129', 60, 'Cukup Tinggi', 'secondary'),
  ('c1-40',  'c1', '110 - 119', '110-119', 40, 'Sedang', 'tertiary'),
  ('c1-20',  'c1', '100 - 109', '100-109', 20, 'Standar', 'neutral'),

  ('c2-100', 'c2', '>= Rp 4.000.000', '>= Rp 4.000.000', 100, 'Sangat Tinggi', 'success'),
  ('c2-80',  'c2', 'Rp 3.000.000 - 3.999.999', 'Rp 3.0-3.9 Jt', 80, 'Tinggi', 'secondary'),
  ('c2-60',  'c2', 'Rp 2.000.000 - 2.999.999', 'Rp 2.0-2.9 Jt', 60, 'Cukup Tinggi', 'secondary'),
  ('c2-40',  'c2', 'Rp 1.000.000 - 1.999.999', 'Rp 1.0-1.9 Jt', 40, 'Sedang', 'tertiary'),

  ('c3-100', 'c3', 'Saudara Kandung / Alumni', 'Saudara / Alumni', 100, 'Sangat Tinggi', 'success'),
  ('c3-50',  'c3', 'Tidak Ada', 'Tidak Ada', 50, 'Sedang', 'tertiary'),

  ('c4-100', 'c4', 'Nasional', 'Nasional', 100, 'Sangat Tinggi', 'success'),
  ('c4-60',  'c4', 'Provinsi / Kota', 'Provinsi / Kota', 60, 'Cukup Tinggi', 'secondary'),
  ('c4-40',  'c4', 'Tingkat TK / Partisipasi', 'Tingkat TK', 40, 'Sedang', 'tertiary'),
  ('c4-20',  'c4', 'Belum Ada', 'Belum Ada', 20, 'Standar', 'neutral')
ON DUPLICATE KEY UPDATE
  label = VALUES(label),
  short_label = VALUES(short_label),
  score = VALUES(score),
  category = VALUES(category),
  tone = VALUES(tone);

INSERT INTO students (
  id, full_name, observation_schedule,
  doc_biodata, doc_akta_kelahiran, doc_kartu_keluarga, doc_surat_lulus_tk, observed,
  c1_sub_id, c2_sub_id, c3_sub_id, c4_sub_id,
  smart_score, class_group, admission_status, academic_year
) VALUES
  ('siswa-1', 'Calon Siswa 1', '2026-03-13 08:30:00', 1, 1, 1, 1, 1, 'c1-40',  'c2-80',  'c3-100', 'c4-40',  64.00, 'Kelas C', 'Diterima', '2026/2027'),
  ('siswa-2', 'Calon Siswa 2', '2026-03-14 09:00:00', 1, 1, 1, 1, 1, 'c1-100', 'c2-100', 'c3-50',  'c4-100', 85.00, 'Kelas B', 'Diterima', '2026/2027'),
  ('siswa-3', 'Calon Siswa 3', '2026-03-14 10:00:00', 1, 1, 1, 1, 1, 'c1-100', 'c2-100', 'c3-50',  'c4-60',  70.60, 'Kelas B', 'Diterima', '2026/2027'),
  ('siswa-4', 'Calon Siswa 4', '2026-03-15 09:30:00', 1, 1, 1, 1, 1, 'c1-20',  'c2-100', 'c3-50',  'c4-100', 58.00, 'Kelas D', 'Diterima', '2026/2027'),
  ('siswa-5', 'Calon Siswa 5', '2026-03-16 10:30:00', 1, 1, 0, 0, 0, 'c1-60',  'c2-80',  'c3-50',  'c4-40',  NULL,  'Proses',  'Proses',   '2026/2027')
ON DUPLICATE KEY UPDATE
  full_name = VALUES(full_name),
  observation_schedule = VALUES(observation_schedule),
  smart_score = VALUES(smart_score),
  class_group = VALUES(class_group),
  admission_status = VALUES(admission_status);
