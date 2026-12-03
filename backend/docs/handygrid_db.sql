develop

      

CREATE DATABASE IF NOT EXISTS locallink_db
  CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE locallink_db;

CREATE DATABASE IF NOT EXISTS handygrid
  CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE handygrid;
 main

SET time_zone = '+00:00';

-- ---------------------------------------------------------------------------
-- 1. IDENTITY, ACCESS CONTROL AND USER PROFILES
-- ---------------------------------------------------------------------------

CREATE TABLE users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
develop
  public_id VARCHAR(16) NOT NULL UNIQUE,
  email NVARCHAR(30) NOT NULL UNIQUE,
  phone_number NVARCHAR(15) NULL UNIQUE,
  password_hash NVARCHAR(10) NOT NULL,
  first_name NVARCHAR(10) NOT NULL,
  last_name NVARCHAR(15) NOT NULL,
  profile_image_url NVARCHAR(50) NULL,
  account_status ENUM('PENDING','ACTIVE','SUSPENDED','BANNED','DEACTIVATED') NOT NULL DEFAULT 'PENDING',
  email_verified_at DATETIME NULL,
  phone_verified_at DATETIME NULL,
  last_login_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at DATETIME NULL,
  INDEX idx_users_status (account_status),
  INDEX idx_users_name (last_name, first_name)
) ENGINE=InnoDB;

CREATE TABLE roles (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code NVARCHAR(10) NOT NULL UNIQUE,
  name NVARCHAR(20) NOT NULL,

  public_id CHAR(15) NOT NULL UNIQUE,
  email VARCHAR(25) NOT NULL UNIQUE,
  phone_number VARCHAR(14) NULL UNIQUE,
  password_hash VARCHAR(10) NOT NULL,
  first_name VARCHAR(10) NOT NULL,
  last_name VARCHAR(30) NOT NULL,
  profile_image_url VARCHAR(512) NULL,
  account_status ENUM('PENDING','ACTIVE','SUSPENDED','BANNED','DEACTIVATED') NOT NULL DEFAULT 'PENDING',
  email_verified_at DATETIME(3) NULL,
  phone_verified_at DATETIME(3) NULL,
  last_login_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  deleted_at DATETIME(3) NULL,
  INDEX idx_users_status (account_status),
  INDEX idx_users_name (last_name, first_name),
  INDEX idx_users_deleted_at (deleted_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE roles (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(10) NOT NULL UNIQUE,
  name VARCHAR(20) NOT NULL,
main
  description VARCHAR(100) NULL
) ENGINE=InnoDB;

CREATE TABLE permissions (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 develop
  code NVARCHAR(10) NOT NULL UNIQUE,
  description NVARCHAR(100) NULL

  code VARCHAR(10) NOT NULL UNIQUE,
  description VARCHAR(100) NULL
main
) ENGINE=InnoDB;

CREATE TABLE role_permissions (
  role_id INT UNSIGNED NOT NULL,
  permission_id INT UNSIGNED NOT NULL,
  PRIMARY KEY (role_id, permission_id),
  CONSTRAINT fk_role_permissions_role FOREIGN KEY (role_id) REFERENCES roles(id),
  CONSTRAINT fk_role_permissions_permission FOREIGN KEY (permission_id) REFERENCES permissions(id)
) ENGINE=InnoDB;

CREATE TABLE user_roles (
  user_id INT UNSIGNED NOT NULL,
  role_id INT UNSIGNED NOT NULL,
  assigned_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, role_id),
  CONSTRAINT fk_user_roles_user FOREIGN KEY (user_id) REFERENCES users(id),
  CONSTRAINT fk_user_roles_role FOREIGN KEY (role_id) REFERENCES roles(id)
) ENGINE=InnoDB;

CREATE TABLE user_addresses (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  label VARCHAR(60) NULL,
  recipient_name NVARCHAR(50) NULL,
  phone_number NVARCHAR(15) NULL,
  address_line_1 NVARCHAR(50) NOT NULL,
  address_line_2 NVARCHAR(50) NULL,
  area NVARCHAR(50) NULL,
  city NVARCHAR(50) NOT NULL,
  region NVARCHAR(15) NOT NULL,
  country_code CHAR(3) NOT NULL DEFAULT 'GH',
  postal_code VARCHAR(15),
  latitude DECIMAL(10,7) NULL,
  longitude DECIMAL(10,7) NULL,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_user_addresses_user FOREIGN KEY (user_id) REFERENCES users(id),
  INDEX idx_user_addresses_user (user_id)
) ENGINE=InnoDB;

CREATE TABLE user_sessions (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  refresh_token_hash INT(15) NOT NULL UNIQUE,
  device_label NVARCHAR(50) NULL,
  ip_address VARBINARY(16) NULL,
  user_agent NVARCHAR(500) NULL,
  expires_at DATETIME NOT NULL,
  revoked_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_user_sessions_user FOREIGN KEY (user_id) REFERENCES users(id),
  INDEX idx_user_sessions_user (user_id),
  INDEX idx_user_sessions_expiry (expires_at)
) ENGINE=InnoDB;

CREATE TABLE password_resets (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  token_hash INT(15) NOT NULL UNIQUE,
  expires_at DATETIME NOT NULL,
  used_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_password_resets_user FOREIGN KEY (user_id) REFERENCES users(id),
  INDEX idx_password_resets_user (user_id)
) ENGINE=InnoDB;

CREATE TABLE verification_codes (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  channel ENUM('EMAIL','SMS') NOT NULL,
  purpose ENUM('REGISTRATION','LOGIN','PHONE_CHANGE','EMAIL_CHANGE','PASSWORD_RESET') NOT NULL,
  code_hash INT(15) NOT NULL,
  expires_at DATETIME NOT NULL,
  consumed_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_verification_codes_user FOREIGN KEY (user_id) REFERENCES users(id),
  INDEX idx_verification_codes_user (user_id, purpose)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------------
-- 2. GEOGRAPHY, PROVIDERS AND VERIFICATION
-- ---------------------------------------------------------------------------

CREATE TABLE regions (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  country_code CHAR(3) NOT NULL DEFAULT 'GH',
  name NVARCHAR(15) NOT NULL,
  UNIQUE KEY uq_region_country_name (country_code, name)
) ENGINE=InnoDB;

CREATE TABLE cities (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  region_id INT UNSIGNED NOT NULL,
  name NVARCHAR(50) NOT NULL,
  CONSTRAINT fk_cities_region FOREIGN KEY (region_id) REFERENCES regions(id),
  UNIQUE KEY uq_city_region_name (region_id, name)
) ENGINE=InnoDB;

CREATE TABLE provider_profiles (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL UNIQUE,
  display_name NVARCHAR(20) NOT NULL,
  headline NVARCHAR(100) NULL,
  biography TEXT NULL,
  provider_type ENUM('INDIVIDUAL','BUSINESS') NOT NULL DEFAULT 'INDIVIDUAL',
  business_name NVARCHAR(50) NULL,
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
  document_reference NVARCHAR(20) NULL,
  private_file_url NVARCHAR(100) NOT NULL,
  original_file_name NVARCHAR(20) NULL,
  mime_type NVARCHAR(20) NULL,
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
  media_url NVARCHAR(100) NOT NULL,
  caption NVARCHAR(50) NULL,
  media_type ENUM('IMAGE','VIDEO') NOT NULL DEFAULT 'IMAGE',
  display_order INT UNSIGNED NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_provider_portfolio_provider FOREIGN KEY (provider_id) REFERENCES provider_profiles(id),
  INDEX idx_provider_portfolio_provider (provider_id, display_order)
) ENGINE=InnoDB;

CREATE TABLE provider_locations (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  provider_id INT UNSIGNED NOT NULL,
  label NVARCHAR(15) NULL,
  address_line NVARCHAR(50) NULL,
  area NVARCHAR(50) NULL,
  city_id INT UNSIGNED NULL,
  latitude DECIMAL(10,7) NULL,
  longitude DECIMAL(10,7) NULL,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_provider_locations_provider FOREIGN KEY (provider_id) REFERENCES provider_profiles(id),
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

-- ---------------------------------------------------------------------------
-- 3. SERVICE CATALOGUE, PRICING AND SERVICE AREAS
-- ---------------------------------------------------------------------------

CREATE TABLE categories (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  parent_id INT UNSIGNED NULL,
  name NVARCHAR(20) NOT NULL,
  slug NVARCHAR(100) NOT NULL UNIQUE,
  description NVARCHAR(100) NULL,
  icon_url NVARCHAR(50) NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  display_order INT UNSIGNED NOT NULL DEFAULT 0,
  CONSTRAINT fk_categories_parent FOREIGN KEY (parent_id) REFERENCES categories(id),
  INDEX idx_categories_parent (parent_id, is_active)
) ENGINE=InnoDB;

CREATE TABLE services (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  provider_id INT UNSIGNED NOT NULL,
  category_id INT UNSIGNED NOT NULL,
  title NVARCHAR(20) NOT NULL,
  slug NVARCHAR(100) NOT NULL UNIQUE,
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
  service_id BIGINT UNSIGNED NOT NULL,
  image_url NVARCHAR(200) NOT NULL,
  alt_text VARCHAR(100) NULL,
  display_order INT UNSIGNED NOT NULL DEFAULT 0,
  CONSTRAINT fk_service_images_service FOREIGN KEY (service_id) REFERENCES services(id),
  INDEX idx_service_images_service (service_id, display_order)
) ENGINE=InnoDB;

CREATE TABLE service_pricing (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  service_id INT UNSIGNED NOT NULL,
  name NVARCHAR(120) NOT NULL,
  description NVARCHAR(100) NULL,
  price DECIMAL(10,2) NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'GHS',
  unit_label NVARCHAR(15) NULL,
  estimated_duration_minutes INT UNSIGNED NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  CONSTRAINT fk_service_pricing_service FOREIGN KEY (service_id) REFERENCES services(id),
  INDEX idx_service_pricing_service (service_id, is_active)
) ENGINE=InnoDB;

CREATE TABLE service_areas (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  service_id BIGINT UNSIGNED NOT NULL,
  city_id BIGINT UNSIGNED NOT NULL,
  area_name VARCHAR(20) NULL,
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
  note NVARCHAR(100) NULL,
  CONSTRAINT fk_provider_availability_provider FOREIGN KEY (provider_id) REFERENCES provider_profiles(id),
  CONSTRAINT fk_provider_availability_service FOREIGN KEY (service_id) REFERENCES services(id),
  INDEX idx_provider_availability_window (provider_id, starts_at, ends_at)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------------
-- 4. BOOKINGS AND BOOKING LIFECYCLE
-- ---------------------------------------------------------------------------

CREATE TABLE bookings (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  public_id NVARCHAR(10) NOT NULL UNIQUE,
  booking_reference VARCHAR(20) NOT NULL UNIQUE,
  customer_id INT UNSIGNED NOT NULL,
  provider_id INT UNSIGNED NOT NULL,
  service_id INT UNSIGNED NOT NULL,
  pricing_option_id INT UNSIGNED NULL,
  booking_type ENUM('INSTANT','REQUEST') NOT NULL DEFAULT 'REQUEST',
  status ENUM('PENDING','CONFIRMED','REJECTED','CANCELLED','IN_PROGRESS','COMPLETED','DISPUTED','EXPIRED') NOT NULL DEFAULT 'PENDING',
  scheduled_start DATETIME NOT NULL,
  scheduled_end DATETIME NULL,
  service_address_snapshot TEXT NOT NULL,
  service_area NVARCHAR(20) NULL,
  service_city NVARCHAR(20) NULL,
  service_latitude DECIMAL(10,7) NULL,
  service_longitude DECIMAL(10,7) NULL,
  customer_notes TEXT NULL,
  quoted_amount DECIMAL(10,2) NOT NULL,
  final_amount DECIMAL(10,2) NULL,
  currency VARCHAR(3) NOT NULL DEFAULT 'GHS',
  cancellation_reason NVARCHAR(100) NULL,
  accepted_at DATETIME NULL,
  started_at DATETIME NULL,
  completed_at DATETIME NULL,
  customer_confirmed_at DATETIME NULL,
  cancelled_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_bookings_customer FOREIGN KEY (customer_id) REFERENCES users(id),
  CONSTRAINT fk_bookings_provider FOREIGN KEY (provider_id) REFERENCES provider_profiles(id),
  CONSTRAINT fk_bookings_service FOREIGN KEY (service_id) REFERENCES services(id),
  CONSTRAINT fk_bookings_pricing FOREIGN KEY (pricing_option_id) REFERENCES service_pricing(id),
  INDEX idx_bookings_customer (customer_id, created_at),
  INDEX idx_bookings_provider (provider_id, scheduled_start),
  INDEX idx_bookings_status (status, scheduled_start),
  INDEX idx_bookings_service (service_id, scheduled_start)
) ENGINE=InnoDB;

CREATE TABLE booking_status_history (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  booking_id INT UNSIGNED NOT NULL,
  old_status NVARCHAR(30) NULL,
  new_status NVARCHAR(30) NOT NULL,
  changed_by BIGINT UNSIGNED NULL,
  reason NVARCHAR(100) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_booking_history_booking FOREIGN KEY (booking_id) REFERENCES bookings(id),
  CONSTRAINT fk_booking_history_user FOREIGN KEY (changed_by) REFERENCES users(id),
  INDEX idx_booking_history_booking (booking_id, created_at)
) ENGINE=InnoDB;

CREATE TABLE booking_requests (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  booking_id INT UNSIGNED NOT NULL UNIQUE,
  customer_message TEXT NULL,
  provider_response TEXT NULL,
  responded_at DATETIME NULL,
  expires_at DATETIME NULL,
  CONSTRAINT fk_booking_requests_booking FOREIGN KEY (booking_id) REFERENCES bookings(id)
) ENGINE=InnoDB;

CREATE TABLE booking_items (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  booking_id INT UNSIGNED NOT NULL,
  description NVARCHAR(100) NOT NULL,
  quantity DECIMAL(10,2) NOT NULL DEFAULT 1.00,
  unit_price DECIMAL(10,2) NOT NULL,
  line_total DECIMAL(12,2) NOT NULL,
  CONSTRAINT fk_booking_items_booking FOREIGN KEY (booking_id) REFERENCES bookings(id),
  INDEX idx_booking_items_booking (booking_id)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------------
-- 5. MESSAGING AND AUDIO-ONLY CALLS
-- ---------------------------------------------------------------------------

CREATE TABLE conversations (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  booking_id INT UNSIGNED NULL,
  conversation_type ENUM('BOOKING','GENERAL_SUPPORT') NOT NULL DEFAULT 'BOOKING',
  created_by INT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_conversations_booking FOREIGN KEY (booking_id) REFERENCES bookings(id),
  CONSTRAINT fk_conversations_creator FOREIGN KEY (created_by) REFERENCES users(id),
  INDEX idx_conversations_booking (booking_id)
) ENGINE=InnoDB;

CREATE TABLE conversation_participants (
  conversation_id INT UNSIGNED NOT NULL,
  user_id INT UNSIGNED NOT NULL,
  joined_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_read_at DATETIME NULL,
  is_muted BOOLEAN NOT NULL DEFAULT FALSE,
  PRIMARY KEY (conversation_id, user_id),
  CONSTRAINT fk_conversation_participants_conversation FOREIGN KEY (conversation_id) REFERENCES conversations(id),
  CONSTRAINT fk_conversation_participants_user FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE messages (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  conversation_id INT UNSIGNED NOT NULL,
  sender_id INT UNSIGNED NOT NULL,
  message_type ENUM('TEXT','IMAGE','FILE','SYSTEM') NOT NULL DEFAULT 'TEXT',
  message_text TEXT NULL,
  sent_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  edited_at DATETIME NULL,
  deleted_at DATETIME NULL,
  CONSTRAINT fk_messages_conversation FOREIGN KEY (conversation_id) REFERENCES conversations(id),
  CONSTRAINT fk_messages_sender FOREIGN KEY (sender_id) REFERENCES users(id),
  INDEX idx_messages_conversation_time (conversation_id, sent_at)
) ENGINE=InnoDB;

CREATE TABLE message_attachments (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  message_id INT UNSIGNED NOT NULL,
  file_url NVARCHAR(50) NOT NULL,
  file_name NVARCHAR(20) NOT NULL,
  mime_type NVARCHAR(50) NULL,
  file_size_bytes INT UNSIGNED NULL,
  CONSTRAINT fk_message_attachments_message FOREIGN KEY (message_id) REFERENCES messages(id)
) ENGINE=InnoDB;

CREATE TABLE calls (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  public_id NVARCHAR(15) NOT NULL UNIQUE,
  conversation_id INT UNSIGNED NOT NULL,
  booking_id INT UNSIGNED NULL,
  initiated_by INT UNSIGNED NOT NULL,
  call_type ENUM('AUDIO') NOT NULL DEFAULT 'AUDIO',
  status ENUM('RINGING','ACCEPTED','REJECTED','MISSED','ENDED','FAILED') NOT NULL DEFAULT 'RINGING',
  started_at DATETIME NULL,
  ended_at DATETIME NULL,
  end_reason NVARCHAR(20) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_calls_conversation FOREIGN KEY (conversation_id) REFERENCES conversations(id),
  CONSTRAINT fk_calls_booking FOREIGN KEY (booking_id) REFERENCES bookings(id),
  CONSTRAINT fk_calls_initiator FOREIGN KEY (initiated_by) REFERENCES users(id),
  INDEX idx_calls_conversation (conversation_id, created_at)
) ENGINE=InnoDB;

CREATE TABLE call_participants (
  call_id INT UNSIGNED NOT NULL,
  user_id INT UNSIGNED NOT NULL,
  participant_status ENUM('INVITED','RINGING','JOINED','DECLINED','LEFT') NOT NULL DEFAULT 'INVITED',
  joined_at DATETIME NULL,
  left_at DATETIME NULL,
  PRIMARY KEY (call_id, user_id),
  CONSTRAINT fk_call_participants_call FOREIGN KEY (call_id) REFERENCES calls(id),
  CONSTRAINT fk_call_participants_user FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE call_events (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  call_id INT UNSIGNED NOT NULL,
  actor_id INT UNSIGNED NOT NULL,
  event_type ENUM('CALL_CREATED','CALL_ACCEPTED','CALL_REJECTED','CALL_ENDED','OFFER_CREATED','ANSWER_CREATED','ICE_CANDIDATE') NOT NULL,
  event_payload JSON NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_call_events_call FOREIGN KEY (call_id) REFERENCES calls(id),
  CONSTRAINT fk_call_events_actor FOREIGN KEY (actor_id) REFERENCES users(id),
  INDEX idx_call_events_call (call_id, created_at)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------------
-- 6. JOURNEY LOCATION AND WORK-PROGRESS TRACKING
-- ---------------------------------------------------------------------------

CREATE TABLE location_sessions (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  booking_id INT UNSIGNED NOT NULL,
  provider_id INT UNSIGNED NOT NULL,
  started_by INT UNSIGNED NOT NULL,
  status ENUM('ACTIVE','STOPPED','EXPIRED') NOT NULL DEFAULT 'ACTIVE',
  sharing_started_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  sharing_ended_at DATETIME NULL,
  last_update_at DATETIME NULL,
  CONSTRAINT fk_location_sessions_booking FOREIGN KEY (booking_id) REFERENCES bookings(id),
  CONSTRAINT fk_location_sessions_provider FOREIGN KEY (provider_id) REFERENCES provider_profiles(id),
  CONSTRAINT fk_location_sessions_starter FOREIGN KEY (started_by) REFERENCES users(id),
  INDEX idx_location_sessions_booking_status (booking_id, status)
) ENGINE=InnoDB;

CREATE TABLE location_updates (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  session_id INT UNSIGNED NOT NULL,
  latitude DECIMAL(10,7) NOT NULL,
  longitude DECIMAL(10,7) NOT NULL,
  accuracy_meters DECIMAL(8,2) NULL,
  speed_mps DECIMAL(8,2) NULL,
  heading_degrees DECIMAL(6,2) NULL,
  recorded_at DATETIME NOT NULL,
  received_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_location_updates_session FOREIGN KEY (session_id) REFERENCES location_sessions(id),
  INDEX idx_location_updates_session_time (session_id, recorded_at)
) ENGINE=InnoDB;

CREATE TABLE booking_progress_events (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  booking_id INT UNSIGNED NOT NULL,
  actor_id INT UNSIGNED NOT NULL,
  event_type ENUM('PROVIDER_EN_ROUTE','PROVIDER_ARRIVED','WORK_STARTED','WORK_PAUSED','WORK_RESUMED','WORK_COMPLETED','CUSTOMER_CONFIRMED') NOT NULL,
  note NVARCHAR(100) NULL,
  latitude DECIMAL(10,7) NULL,
  longitude DECIMAL(10,7) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_progress_booking FOREIGN KEY (booking_id) REFERENCES bookings(id),
  CONSTRAINT fk_progress_actor FOREIGN KEY (actor_id) REFERENCES users(id),
  INDEX idx_progress_booking_time (booking_id, created_at)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------------
-- 7. PAYMENTS, COMMISSION, PROVIDER WALLET AND DISPUTES
-- ---------------------------------------------------------------------------

CREATE TABLE payments (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  booking_id INT UNSIGNED NOT NULL,
  customer_id INT UNSIGNED NOT NULL,
  gateway NVARCHAR(40) NOT NULL DEFAULT 'PAYSTACK',
  gateway_reference NVARCHAR(100) NOT NULL UNIQUE,
  amount DECIMAL(12,2) NOT NULL,
  currency VARCHAR(3) NOT NULL DEFAULT 'GHS',
  status ENUM('INITIALIZED','PENDING','SUCCESS','FAILED','CANCELLED','REFUNDED','PARTIALLY_REFUNDED') NOT NULL DEFAULT 'INITIALIZED',
  paid_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_payments_booking FOREIGN KEY (booking_id) REFERENCES bookings(id),
  CONSTRAINT fk_payments_customer FOREIGN KEY (customer_id) REFERENCES users(id),
  INDEX idx_payments_booking (booking_id),
  INDEX idx_payments_customer (customer_id, created_at),
  INDEX idx_payments_status (status)
) ENGINE=InnoDB;

CREATE TABLE payment_transactions (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  payment_id INT UNSIGNED NOT NULL,
  gateway_event_id NVARCHAR(20) NULL UNIQUE,
  transaction_type ENUM('INITIALIZATION','CHARGE','VERIFICATION','WEBHOOK','REFUND','REVERSAL') NOT NULL,
  gateway_status NVARCHAR(20) NULL,
  amount DECIMAL(12,2) NULL,
  currency CHAR(3) NULL,
  raw_response JSON NULL,
  processed_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_payment_transactions_payment FOREIGN KEY (payment_id) REFERENCES payments(id),
  INDEX idx_payment_transactions_payment (payment_id, created_at)
) ENGINE=InnoDB;

CREATE TABLE commission_settings (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  commission_name NVARCHAR(20) NOT NULL,
  percentage_rate DECIMAL(5,2) NOT NULL,
  effective_from DATETIME NOT NULL,
  effective_until DATETIME NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by INT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_commission_settings_creator FOREIGN KEY (created_by) REFERENCES users(id),
  INDEX idx_commission_settings_active (is_active, effective_from)
) ENGINE=InnoDB;

CREATE TABLE commissions (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  booking_id INT UNSIGNED NOT NULL,
  payment_id INT UNSIGNED NOT NULL,
  commission_setting_id INT UNSIGNED NULL,
  gross_amount DECIMAL(12,2) NOT NULL,
  percentage_rate DECIMAL(5,2) NOT NULL COMMENT 'Rate copied at transaction time; proposed default is 10.00, not approved',
  commission_amount DECIMAL(12,2) NOT NULL,
  provider_net_amount DECIMAL(12,2) NOT NULL,
  currency VARCHAR(3) NOT NULL DEFAULT 'GHS',
  status ENUM('PENDING','EARNED','REVERSED') NOT NULL DEFAULT 'PENDING',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_commissions_booking FOREIGN KEY (booking_id) REFERENCES bookings(id),
  CONSTRAINT fk_commissions_payment FOREIGN KEY (payment_id) REFERENCES payments(id),
  CONSTRAINT fk_commissions_setting FOREIGN KEY (commission_setting_id) REFERENCES commission_settings(id),
  UNIQUE KEY uq_commission_booking_payment (booking_id, payment_id)
) ENGINE=InnoDB;

CREATE TABLE wallets (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  provider_id INT UNSIGNED NOT NULL UNIQUE,
  currency VARCHAR(3) NOT NULL DEFAULT 'GHS',
  pending_balance DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  available_balance DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  withdrawn_balance DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  wallet_status ENUM('ACTIVE','FROZEN','CLOSED') NOT NULL DEFAULT 'ACTIVE',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_wallets_provider FOREIGN KEY (provider_id) REFERENCES provider_profiles(id)
) ENGINE=InnoDB;

CREATE TABLE wallet_transactions (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  wallet_id INT UNSIGNED NOT NULL,
  booking_id INT UNSIGNED NULL,
  payment_id INT UNSIGNED NULL,
  transaction_reference NVARCHAR(20) NOT NULL UNIQUE,
  transaction_type ENUM('BOOKING_EARNING','PENDING_RELEASE','WITHDRAWAL','WITHDRAWAL_REVERSAL','REFUND_DEBIT','ADJUSTMENT','COMMISSION_REVERSAL') NOT NULL,
  balance_bucket ENUM('PENDING','AVAILABLE','WITHDRAWN') NOT NULL,
  direction ENUM('CREDIT','DEBIT') NOT NULL,
  amount DECIMAL(14,2) NOT NULL,
  currency VARCHAR(3) NOT NULL DEFAULT 'GHS',
  description NVARCHAR(50) NULL,
  idempotency_key NVARCHAR(100) NULL UNIQUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_wallet_transactions_wallet FOREIGN KEY (wallet_id) REFERENCES wallets(id),
  CONSTRAINT fk_wallet_transactions_booking FOREIGN KEY (booking_id) REFERENCES bookings(id),
  CONSTRAINT fk_wallet_transactions_payment FOREIGN KEY (payment_id) REFERENCES payments(id),
  INDEX idx_wallet_transactions_wallet (wallet_id, created_at)
) ENGINE=InnoDB;

CREATE TABLE payment_holds (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  booking_id INT UNSIGNED NOT NULL,
  payment_id INT UNSIGNED NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  currency VARCHAR(3) NOT NULL DEFAULT 'GHS',
  hold_reason ENUM('AWAITING_COMPLETION','DISPUTE','ADMIN_REVIEW','OTHER') NOT NULL,
  status ENUM('HELD','RELEASED','REFUNDED','CANCELLED') NOT NULL DEFAULT 'HELD',
  held_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  released_at DATETIME NULL,
  CONSTRAINT fk_payment_holds_booking FOREIGN KEY (booking_id) REFERENCES bookings(id),
  CONSTRAINT fk_payment_holds_payment FOREIGN KEY (payment_id) REFERENCES payments(id),
  INDEX idx_payment_holds_status (status, held_at)
) ENGINE=InnoDB;

CREATE TABLE withdrawal_requests (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  wallet_id INT UNSIGNED NOT NULL,
  request_reference VARCHAR(50) NOT NULL UNIQUE,
  amount DECIMAL(14,2) NOT NULL,
  currency VARCHAR(3) NOT NULL DEFAULT 'GHS',
  payout_method NVARCHAR(10) NOT NULL,
  payout_account_token NVARCHAR(100) NULL COMMENT 'Store gateway token/reference, not raw sensitive account credentials',
  status ENUM('REQUESTED','UNDER_REVIEW','APPROVED','PROCESSING','PAID','REJECTED','FAILED','CANCELLED') NOT NULL DEFAULT 'REQUESTED',
  requested_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reviewed_by INT UNSIGNED NULL,
  reviewed_at DATETIME NULL,
  gateway_reference NVARCHAR(20) NULL,
  completed_at DATETIME NULL,
  admin_note NVARCHAR(100) NULL,
  CONSTRAINT fk_withdrawals_wallet FOREIGN KEY (wallet_id) REFERENCES wallets(id),
  CONSTRAINT fk_withdrawals_reviewer FOREIGN KEY (reviewed_by) REFERENCES users(id),
  INDEX idx_withdrawals_status (status, requested_at),
  INDEX idx_withdrawals_wallet (wallet_id, requested_at)
) ENGINE=InnoDB;

CREATE TABLE refunds (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  payment_id INT UNSIGNED NOT NULL,
  booking_id INT UNSIGNED NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  currency VARCHAR(3) NOT NULL DEFAULT 'GHS',
  reason NVARCHAR(200) NULL,
  gateway_reference NVARCHAR(20) NULL UNIQUE,
  status ENUM('REQUESTED','PROCESSING','COMPLETED','FAILED','REJECTED') NOT NULL DEFAULT 'REQUESTED',
  requested_by INT UNSIGNED NOT NULL,
  processed_by INT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  completed_at DATETIME NULL,
  CONSTRAINT fk_refunds_payment FOREIGN KEY (payment_id) REFERENCES payments(id),
  CONSTRAINT fk_refunds_booking FOREIGN KEY (booking_id) REFERENCES bookings(id),
  CONSTRAINT fk_refunds_requester FOREIGN KEY (requested_by) REFERENCES users(id),
  CONSTRAINT fk_refunds_processor FOREIGN KEY (processed_by) REFERENCES users(id),
  INDEX idx_refunds_booking (booking_id)
) ENGINE=InnoDB;

CREATE TABLE disputes (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  booking_id INT UNSIGNED NOT NULL,
  opened_by INT UNSIGNED NOT NULL,
  assigned_to INT UNSIGNED NULL,
  category ENUM('QUALITY','NON_COMPLETION','PAYMENT','DAMAGE','SAFETY','OTHER') NOT NULL,
  description TEXT NOT NULL,
  status ENUM('OPEN','UNDER_REVIEW','AWAITING_INFORMATION','RESOLVED_CUSTOMER','RESOLVED_PROVIDER','CLOSED') NOT NULL DEFAULT 'OPEN',
  resolution_note TEXT NULL,
  resolved_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_disputes_booking FOREIGN KEY (booking_id) REFERENCES bookings(id),
  CONSTRAINT fk_disputes_opener FOREIGN KEY (opened_by) REFERENCES users(id),
  CONSTRAINT fk_disputes_assignee FOREIGN KEY (assigned_to) REFERENCES users(id),
  INDEX idx_disputes_status (status, created_at)
) ENGINE=InnoDB;

CREATE TABLE dispute_evidence (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  dispute_id INT UNSIGNED NOT NULL,
  submitted_by INT UNSIGNED NOT NULL,
  file_url NVARCHAR(100) NOT NULL,
  description NVARCHAR(50) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_dispute_evidence_dispute FOREIGN KEY (dispute_id) REFERENCES disputes(id),
  CONSTRAINT fk_dispute_evidence_user FOREIGN KEY (submitted_by) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE provider_payouts (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  withdrawal_request_id INT UNSIGNED NOT NULL UNIQUE,
  gateway NVARCHAR(10) NOT NULL,
  gateway_transfer_reference NVARCHAR(20) NULL UNIQUE,
  amount DECIMAL(14,2) NOT NULL,
  currency VARCHAR(3) NOT NULL DEFAULT 'GHS',
  status ENUM('PENDING','PROCESSING','SUCCESS','FAILED','REVERSED') NOT NULL DEFAULT 'PENDING',
  response_payload JSON NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  completed_at DATETIME NULL,
  CONSTRAINT fk_provider_payouts_withdrawal FOREIGN KEY (withdrawal_request_id) REFERENCES withdrawal_requests(id)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------------
-- 8. REVIEWS, REPORTS AND TRUST
-- ---------------------------------------------------------------------------

CREATE TABLE reviews (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  booking_id INT UNSIGNED NOT NULL UNIQUE,
  customer_id INT UNSIGNED NOT NULL,
  provider_id INT UNSIGNED NOT NULL,
  rating TINYINT UNSIGNED NOT NULL,
  review_text TEXT NULL,
  visibility ENUM('VISIBLE','HIDDEN','UNDER_REVIEW') NOT NULL DEFAULT 'VISIBLE',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_reviews_booking FOREIGN KEY (booking_id) REFERENCES bookings(id),
  CONSTRAINT fk_reviews_customer FOREIGN KEY (customer_id) REFERENCES users(id),
  CONSTRAINT fk_reviews_provider FOREIGN KEY (provider_id) REFERENCES provider_profiles(id),
  INDEX idx_reviews_provider (provider_id, created_at)
) ENGINE=InnoDB;

CREATE TABLE review_responses (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  review_id INT UNSIGNED NOT NULL UNIQUE,
  provider_id INT UNSIGNED NOT NULL,
  response_text TEXT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_review_responses_review FOREIGN KEY (review_id) REFERENCES reviews(id),
  CONSTRAINT fk_review_responses_provider FOREIGN KEY (provider_id) REFERENCES provider_profiles(id)
) ENGINE=InnoDB;

CREATE TABLE reports (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  reporter_id INT UNSIGNED NOT NULL,
  reported_user_id INT UNSIGNED NULL,
  service_id INT UNSIGNED NULL,
  review_id INT UNSIGNED NULL,
  report_type ENUM('USER','SERVICE','REVIEW','MESSAGE','OTHER') NOT NULL,
  reason NVARCHAR(100) NOT NULL,
  details TEXT NULL,
  status ENUM('OPEN','UNDER_REVIEW','ACTION_TAKEN','DISMISSED') NOT NULL DEFAULT 'OPEN',
  reviewed_by INT UNSIGNED NULL,
  reviewed_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_reports_reporter FOREIGN KEY (reporter_id) REFERENCES users(id),
  CONSTRAINT fk_reports_reported_user FOREIGN KEY (reported_user_id) REFERENCES users(id),
  CONSTRAINT fk_reports_service FOREIGN KEY (service_id) REFERENCES services(id),
  CONSTRAINT fk_reports_review FOREIGN KEY (review_id) REFERENCES reviews(id),
  CONSTRAINT fk_reports_reviewer FOREIGN KEY (reviewed_by) REFERENCES users(id),
  INDEX idx_reports_status (status, created_at)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------------
-- 9. NOTIFICATIONS, SETTINGS, AUDIT AND SEARCH
-- ---------------------------------------------------------------------------

CREATE TABLE notifications (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  notification_type NVARCHAR(80) NOT NULL,
  title NVARCHAR(50) NOT NULL,
  message NVARCHAR(100) NOT NULL,
  payload JSON NULL,
  read_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_notifications_user FOREIGN KEY (user_id) REFERENCES users(id),
  INDEX idx_notifications_user_read (user_id, read_at, created_at)
) ENGINE=InnoDB;

CREATE TABLE notification_preferences (
  user_id INT UNSIGNED PRIMARY KEY,
  in_app_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  email_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  sms_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  booking_updates BOOLEAN NOT NULL DEFAULT TRUE,
  messages_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  marketing_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_notification_preferences_user FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE platform_settings (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  setting_key NVARCHAR(50) NOT NULL UNIQUE,
  setting_value JSON NOT NULL,
  description NVARCHAR(50) NULL,
  is_sensitive BOOLEAN NOT NULL DEFAULT FALSE,
  updated_by INT UNSIGNED NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_platform_settings_user FOREIGN KEY (updated_by) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE admin_actions (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  admin_id INT UNSIGNED NOT NULL,
  action_type NVARCHAR(10) NOT NULL,
  target_type NVARCHAR(10) NOT NULL,
  target_id INT UNSIGNED NULL,
  reason NVARCHAR(100) NULL,
  metadata JSON NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_admin_actions_admin FOREIGN KEY (admin_id) REFERENCES users(id),
  INDEX idx_admin_actions_target (target_type, target_id),
  INDEX idx_admin_actions_admin_time (admin_id, created_at)
) ENGINE=InnoDB;

CREATE TABLE audit_logs (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  actor_user_id INT UNSIGNED NULL,
  action NVARCHAR(20) NOT NULL,
  entity_type NVARCHAR(20) NOT NULL,
  entity_id INT UNSIGNED NULL,
  before_data JSON NULL,
  after_data JSON NULL,
  ip_address VARBINARY(16) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_audit_logs_actor FOREIGN KEY (actor_user_id) REFERENCES users(id),
  INDEX idx_audit_entity (entity_type, entity_id, created_at),
  INDEX idx_audit_actor (actor_user_id, created_at)
) ENGINE=InnoDB;

CREATE TABLE search_history (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NULL,
  search_term VARCHAR(50) NOT NULL,
  category_id INT UNSIGNED NULL,
  city_id INT UNSIGNED NULL,
  filters JSON NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_search_history_user FOREIGN KEY (user_id) REFERENCES users(id),
  CONSTRAINT fk_search_history_category FOREIGN KEY (category_id) REFERENCES categories(id),
  CONSTRAINT fk_search_history_city FOREIGN KEY (city_id) REFERENCES cities(id),
  INDEX idx_search_history_user (user_id, created_at)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------------
-- 10. FUTURE-READY SUBSCRIPTIONS AND PROMOTIONS (NOT REQUIRED FOR MVP)
-- ---------------------------------------------------------------------------

CREATE TABLE subscription_plans (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name NVARCHAR(25) NOT NULL,
  billing_interval ENUM('MONTHLY','QUARTERLY','YEARLY') NOT NULL,
  price DECIMAL(12,2) NOT NULL,
  currency VARCHAR(3) NOT NULL DEFAULT 'GHS',
  description NVARCHAR(50) NULL,
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE provider_subscriptions (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  provider_id INT UNSIGNED NOT NULL,
  plan_id INT UNSIGNED NOT NULL,
  status ENUM('PENDING','ACTIVE','PAST_DUE','CANCELLED','EXPIRED') NOT NULL DEFAULT 'PENDING',
  starts_at DATETIME NULL,
  ends_at DATETIME NULL,
  gateway_reference NVARCHAR(10) NULL UNIQUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_provider_subscriptions_provider FOREIGN KEY (provider_id) REFERENCES provider_profiles(id),
  CONSTRAINT fk_provider_subscriptions_plan FOREIGN KEY (plan_id) REFERENCES subscription_plans(id),
  INDEX idx_provider_subscriptions_status (status, ends_at)
) ENGINE=InnoDB;

CREATE TABLE promotions (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  provider_id INT UNSIGNED NULL,
  service_id INT UNSIGNED NULL,
  title NARCHAR(20) NOT NULL,
  description NVARCHAR(100) NULL,
  discount_type ENUM('PERCENTAGE','FIXED_AMOUNT') NOT NULL,
  discount_value DECIMAL(10,2) NOT NULL,
  starts_at DATETIME NOT NULL,
  ends_at DATETIME NOT NULL,
  status ENUM('DRAFT','SCHEDULED','ACTIVE','ENDED','CANCELLED') NOT NULL DEFAULT 'DRAFT',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_promotions_provider FOREIGN KEY (provider_id) REFERENCES provider_profiles(id),
  CONSTRAINT fk_promotions_service FOREIGN KEY (service_id) REFERENCES services(id),
  INDEX idx_promotions_status_dates (status, starts_at, ends_at)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------------
-- 11. INITIAL REFERENCE DATA
-- ---------------------------------------------------------------------------

INSERT INTO roles (code, name, description) VALUES
('CUSTOMER', 'Customer', 'Books and pays for services'),
('PROVIDER', 'Provider', 'Lists and fulfils services'),
('ADMIN', 'Administrator', 'Manages platform operations'),
('SUPER_ADMIN', 'Super Administrator', 'Manages platform-wide settings and administrators');

-- Proposed planning value only. Review and approve before enabling real charges.
INSERT INTO commission_settings
  (commission_name, percentage_rate, effective_from, is_active)
VALUES
  ('Proposed MVP commission', 10.00, UTC_TIMESTAMP(), FALSE);

-- Implementation notes:
-- 1. Never store plaintext passwords, refresh tokens, OTPs or payment secrets.
-- 2. Do not store raw card details or raw mobile-money credentials.
-- 3. Phone numbers must never be exposed through public provider/customer DTOs.
-- 4. Enforce booking status transitions and authorization in the Spring service layer.
-- 5. Lock availability slots transactionally to prevent double booking.
-- 6. Verify payment webhooks/signatures and gateway status server-side; use idempotency.
-- 7. Wallet transaction rows are the financial ledger. Do not let clients edit balances.
-- 8. Reconcile wallet summary balances against ledger entries.
-- 9. A LocalLink wallet ledger is not automatically a regulated escrow arrangement.
--    Validate Paystack settlement/payout eligibility and legal requirements before
--    handling real-money delayed releases. Keep this workflow in sandbox/demo mode
--    until an approved funds-flow arrangement is confirmed.
-- 10. Location sharing must be explicit, booking-scoped, participant-only and stopped
--     when the active journey/service session ends.
-- 11. Browser geolocation may stop when a browser is suspended or closed; do not
--     promise native-app-style background tracking in the web MVP.
-- 12. Use Flyway migrations in the application after reviewing this baseline.
