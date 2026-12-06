-- Owner: Member 10 / Member 11 | Tables: categories, services, service_images, service_pricing, service_areas, provider_availability
--
-- FILLED (booking-management repair): previously a comment-only placeholder. Content
-- follows docs/database/handygrid_db.sql with normalized sizes and INT UNSIGNED ids.
-- service_pricing is defined EXACTLY as in V9__booking_management.sql so that V9's
-- CREATE TABLE IF NOT EXISTS service_pricing is a no-op on fresh installations and no
-- schema drift is hidden between the two definitions.

CREATE TABLE categories (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  parent_id INT UNSIGNED NULL,
  name VARCHAR(100) NOT NULL,
  slug VARCHAR(190) NOT NULL UNIQUE,
  description VARCHAR(255) NULL,
  icon_url VARCHAR(500) NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  display_order INT UNSIGNED NOT NULL DEFAULT 0,
  CONSTRAINT fk_categories_parent FOREIGN KEY (parent_id) REFERENCES categories(id),
  INDEX idx_categories_parent (parent_id, is_active)
) ENGINE=InnoDB;

CREATE TABLE services (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  provider_id INT UNSIGNED NOT NULL,
  category_id INT UNSIGNED NOT NULL,
  title VARCHAR(150) NOT NULL,
  slug VARCHAR(190) NOT NULL UNIQUE,
  description TEXT NOT NULL,
  service_mode ENUM('ON_SITE','CUSTOMER_LOCATION','REMOTE','BOTH') NOT NULL DEFAULT 'CUSTOMER_LOCATION',
  pricing_type ENUM('FIXED') NOT NULL DEFAULT 'FIXED',
  base_price DECIMAL(10,2) NULL,
  currency VARCHAR(3) NOT NULL DEFAULT 'GHS',
  estimated_duration_minutes INT UNSIGNED NULL,
  instant_booking_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  status ENUM('DRAFT','PENDING_REVIEW','PUBLISHED','PAUSED','REJECTED','ARCHIVED') NOT NULL DEFAULT 'DRAFT',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_services_provider FOREIGN KEY (provider_id) REFERENCES provider_profiles(id),
  CONSTRAINT fk_services_category FOREIGN KEY (category_id) REFERENCES categories(id),
  INDEX idx_services_provider_status (provider_id, status),
  INDEX idx_services_category_status (category_id, status),
  INDEX idx_services_price (base_price)
) ENGINE=InnoDB;

CREATE TABLE service_images (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  service_id INT UNSIGNED NOT NULL,
  image_url VARCHAR(500) NOT NULL,
  alt_text VARCHAR(255) NULL,
  display_order INT UNSIGNED NOT NULL DEFAULT 0,
  CONSTRAINT fk_service_images_service FOREIGN KEY (service_id) REFERENCES services(id),
  INDEX idx_service_images_service (service_id, display_order)
) ENGINE=InnoDB;

CREATE TABLE service_pricing (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  service_id INT UNSIGNED NOT NULL,
  name VARCHAR(120) NOT NULL,
  description VARCHAR(100) NULL,
  price DECIMAL(10,2) NOT NULL,
  currency VARCHAR(3) NOT NULL DEFAULT 'GHS',
  unit_label VARCHAR(15) NULL,
  estimated_duration_minutes INT UNSIGNED NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  CONSTRAINT fk_service_pricing_service
      FOREIGN KEY (service_id) REFERENCES services(id),
  INDEX idx_service_pricing_service (service_id, is_active)
) ENGINE=InnoDB;

CREATE TABLE service_areas (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  service_id INT UNSIGNED NOT NULL,
  city_id INT UNSIGNED NOT NULL,
  area_name VARCHAR(120) NULL,
  CONSTRAINT fk_service_areas_service FOREIGN KEY (service_id) REFERENCES services(id),
  CONSTRAINT fk_service_areas_city FOREIGN KEY (city_id) REFERENCES cities(id),
  INDEX idx_service_areas_city (city_id),
  UNIQUE KEY uq_service_area (service_id, city_id, area_name)
) ENGINE=InnoDB;

CREATE TABLE provider_availability (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  provider_id INT UNSIGNED NOT NULL,
  service_id INT UNSIGNED NULL,
  starts_at DATETIME NOT NULL,
  ends_at DATETIME NOT NULL,
  availability_status ENUM('AVAILABLE','UNAVAILABLE','BLOCKED') NOT NULL DEFAULT 'AVAILABLE',
  note VARCHAR(100) NULL,
  CONSTRAINT fk_provider_availability_provider FOREIGN KEY (provider_id) REFERENCES provider_profiles(id),
  CONSTRAINT fk_provider_availability_service FOREIGN KEY (service_id) REFERENCES services(id),
  INDEX idx_provider_availability_window (provider_id, starts_at, ends_at)
) ENGINE=InnoDB;
