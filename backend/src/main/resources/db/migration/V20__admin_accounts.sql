-- MySQL mirror of db/migration-postgres/V22__admin_accounts.sql (DDL only; the
-- data copy from users/user_roles runs only in the PostgreSQL chain).
--
-- Separate admin account store: operator sign-in uses admin_users with its own
-- JWT type (typ=admin); users-table ADMIN/SUPER_ADMIN roles no longer grant
-- admin API access. Column conventions follow V1 (users).

CREATE TABLE IF NOT EXISTS admin_users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  public_id VARCHAR(36) NOT NULL UNIQUE,
  email VARCHAR(190) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100) NOT NULL,
  role VARCHAR(20) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
  email_verified_at DATETIME NULL,
  last_login_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_admin_users_email (email),
  INDEX idx_admin_users_role (role),
  INDEX idx_admin_users_status (status),
  CONSTRAINT chk_admin_users_role CHECK (role IN ('ADMIN', 'SUPER_ADMIN'))
) ENGINE=InnoDB;
