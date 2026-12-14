-- Owner: Member 10 / Member 11 | Tables: regions, cities, provider_profiles, provider_documents, provider_verifications, provider_portfolio, provider_locations, provider_hours
--
-- FILLED (booking-management repair): this migration was previously a comment-only
-- placeholder, which made fresh installations fail (V9 references provider_profiles).
-- Content follows docs/database/handygrid_db.sql with normalized column sizes
-- (NVARCHAR(n) -> VARCHAR(sane width)) and INT UNSIGNED identifiers to match V1.
-- The live database was baselined at V8, so this migration has never been applied there.

CREATE TABLE regions (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  country_code CHAR(3) NOT NULL DEFAULT 'GH',
  name VARCHAR(80) NOT NULL,
  UNIQUE KEY uq_region_country_name (country_code, name)
) ENGINE=InnoDB;

CREATE TABLE cities (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  region_id INT UNSIGNED NOT NULL,
  name VARCHAR(120) NOT NULL,
  CONSTRAINT fk_cities_region FOREIGN KEY (region_id) REFERENCES regions(id),
  UNIQUE KEY uq_city_region_name (region_id, name)
) ENGINE=InnoDB;

CREATE TABLE provider_profiles (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL UNIQUE,
  display_name VARCHAR(120) NOT NULL,
  headline VARCHAR(160) NULL,
  biography TEXT NULL,
  provider_type ENUM('INDIVIDUAL','BUSINESS') NOT NULL DEFAULT 'INDIVIDUAL',
  business_name VARCHAR(160) NULL,
  years_experience INT UNSIGNED NULL,
  average_rating DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  total_reviews INT UNSIGNED NOT NULL DEFAULT 0,
  completed_jobs INT UNSIGNED NOT NULL DEFAULT 0,
  verification_status ENUM('NOT_SUBMITTED','PENDING','APPROVED','REJECTED','SUSPENDED') NOT NULL DEFAULT 'NOT_SUBMITTED',
  profile_visibility ENUM('DRAFT','PUBLIC','HIDDEN') NOT NULL DEFAULT 'DRAFT',
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_provider_profiles_user FOREIGN KEY (user_id) REFERENCES users(id),
  INDEX idx_provider_profiles_status (verification_status, profile_visibility),
  INDEX idx_provider_profiles_rating (average_rating)
) ENGINE=InnoDB;

CREATE TABLE provider_documents (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  provider_id INT UNSIGNED NOT NULL,
  document_type ENUM('GOVERNMENT_ID','PASSPORT','VOTER_ID','DRIVER_LICENCE') NOT NULL,
  document_reference VARCHAR(120) NULL,
  private_file_url VARCHAR(500) NOT NULL,
  original_file_name VARCHAR(255) NULL,
  mime_type VARCHAR(100) NULL,
  uploaded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_provider_documents_provider FOREIGN KEY (provider_id) REFERENCES provider_profiles(id),
  INDEX idx_provider_documents_provider (provider_id)
) ENGINE=InnoDB;

CREATE TABLE provider_verifications (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  provider_id INT UNSIGNED NOT NULL,
  submitted_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reviewed_by INT UNSIGNED NULL,
  reviewed_at DATETIME NULL,
  decision ENUM('PENDING','APPROVED','REJECTED','MORE_INFORMATION_REQUIRED') NOT NULL DEFAULT 'PENDING',
  reviewer_notes TEXT NULL,
  CONSTRAINT fk_provider_verifications_provider FOREIGN KEY (provider_id) REFERENCES provider_profiles(id),
  CONSTRAINT fk_provider_verifications_reviewer FOREIGN KEY (reviewed_by) REFERENCES users(id),
  INDEX idx_provider_verifications_decision (decision, submitted_at)
) ENGINE=InnoDB;

CREATE TABLE provider_portfolio (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  provider_id INT UNSIGNED NOT NULL,
  media_url VARCHAR(500) NOT NULL,
  caption VARCHAR(160) NULL,
  media_type ENUM('IMAGE','VIDEO') NOT NULL DEFAULT 'IMAGE',
  display_order INT UNSIGNED NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_provider_portfolio_provider FOREIGN KEY (provider_id) REFERENCES provider_profiles(id),
  INDEX idx_provider_portfolio_provider (provider_id, display_order)
) ENGINE=InnoDB;

CREATE TABLE provider_locations (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  provider_id INT UNSIGNED NOT NULL,
  label VARCHAR(60) NOT NULL,
  address_line_1 VARCHAR(255) NOT NULL,
  address_line_2 VARCHAR(255) NULL,
  area VARCHAR(120) NULL,
  city_id INT UNSIGNED NOT NULL,
  country_code VARCHAR(3) NOT NULL DEFAULT 'GH',
  latitude DECIMAL(10,7) NOT NULL,
  longitude DECIMAL(10,7) NOT NULL,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_provider_locations_provider FOREIGN KEY (provider_id) REFERENCES users(id),
  CONSTRAINT fk_provider_locations_city FOREIGN KEY (city_id) REFERENCES cities(id),
  INDEX idx_provider_locations_provider (provider_id),
  INDEX idx_provider_locations_city (city_id)
) ENGINE=InnoDB;

CREATE TABLE provider_hours (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  provider_id INT UNSIGNED NOT NULL,
  day_of_week TINYINT UNSIGNED NOT NULL COMMENT '1=Monday ... 7=Sunday',
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  is_closed BOOLEAN NOT NULL DEFAULT FALSE,
  CONSTRAINT fk_provider_hours_provider FOREIGN KEY (provider_id) REFERENCES provider_profiles(id),
  UNIQUE KEY uq_provider_hours_day (provider_id, day_of_week)
) ENGINE=InnoDB;
