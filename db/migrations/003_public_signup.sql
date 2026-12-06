-- Public sign-up: students who create their own account are marked, and their certificates
-- start as requests that the institute (admin) approves and hands over.
ALTER TABLE students ADD COLUMN self_registered TINYINT(1) NOT NULL DEFAULT 0 AFTER preferred_layout;
ALTER TABLE certificates ADD COLUMN status ENUM('issued','pending') NOT NULL DEFAULT 'issued' AFTER issued_by;
CREATE INDEX idx_cert_status ON certificates (status, issued_at);
