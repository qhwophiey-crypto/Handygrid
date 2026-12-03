-- Owner: Member 8 (Booking management repair)
-- V10: booking foundation reconciliation
--
-- Purpose. Two legitimate database states exist in the field:
--   (A) LIVE: the schema was created from docs/database/handygrid_db.sql (INT UNSIGNED
--       ids), Flyway baselined at V8, and V9 applied. bookings/booking_status_history/
--       booking_requests exist per V9; users has INT UNSIGNED ids.
--   (B) FRESH: an empty database running V1..V10 from scratch. V1..V8 now create the
--       intended tables (INT UNSIGNED) and V9 creates the booking tables.
-- This migration makes BOTH states converge to the same final schema:
--   1. Creates every bookings-dependent table that V4-V8 could not create because
--      V9 (bookings) had to come first. CREATE TABLE IF NOT EXISTS is used here
--      deliberately and narrowly: state (A) already has some of these tables and must
--      not be recreated. This is a documented convergence mechanism, not schema-drift
--      hiding; the definitions are identical to docs/database/handygrid_db.sql.
--   2. Reconciles drift on state (A) via information_schema-guarded ALTERs: columns
--      the Java code writes (users, user_sessions) are widened losslessly where a
--      shorter/different type was created from the documentation SQL. Every guard is
--      a no-op when the column already has the target type.
--   3. Keeps data: nothing is dropped; widening changes preserve all rows.

-- ---------------------------------------------------------------------------
-- Part 1: bookings-dependent remainder tables (fresh installations only: all are
-- no-ops on the live database where they already exist from the documentation SQL).
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS booking_items (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  booking_id INT UNSIGNED NOT NULL,
  description VARCHAR(255) NOT NULL,
  quantity DECIMAL(10,2) NOT NULL DEFAULT 1.00,
  unit_price DECIMAL(10,2) NOT NULL,
  line_total DECIMAL(12,2) NOT NULL,
  CONSTRAINT fk_booking_items_booking FOREIGN KEY (booking_id) REFERENCES bookings(id),
  INDEX idx_booking_items_booking (booking_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS conversations (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  booking_id INT UNSIGNED NULL,
  conversation_type ENUM('BOOKING','GENERAL_SUPPORT') NOT NULL DEFAULT 'BOOKING',
  created_by INT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_conversations_booking FOREIGN KEY (booking_id) REFERENCES bookings(id),
  CONSTRAINT fk_conversations_creator FOREIGN KEY (created_by) REFERENCES users(id),
  INDEX idx_conversations_booking (booking_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS conversation_participants (
  conversation_id INT UNSIGNED NOT NULL,
  user_id INT UNSIGNED NOT NULL,
  joined_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_read_at DATETIME NULL,
  is_muted BOOLEAN NOT NULL DEFAULT FALSE,
  PRIMARY KEY (conversation_id, user_id),
  CONSTRAINT fk_conversation_participants_conversation FOREIGN KEY (conversation_id) REFERENCES conversations(id),
  CONSTRAINT fk_conversation_participants_user FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS messages (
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

CREATE TABLE IF NOT EXISTS message_attachments (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  message_id INT UNSIGNED NOT NULL,
  file_url VARCHAR(500) NOT NULL,
  file_name VARCHAR(255) NOT NULL,
  mime_type VARCHAR(100) NULL,
  file_size_bytes INT UNSIGNED NULL,
  CONSTRAINT fk_message_attachments_message FOREIGN KEY (message_id) REFERENCES messages(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS calls (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  public_id VARCHAR(36) NOT NULL UNIQUE,
  conversation_id INT UNSIGNED NOT NULL,
  booking_id INT UNSIGNED NULL,
  initiated_by INT UNSIGNED NOT NULL,
  call_type ENUM('AUDIO') NOT NULL DEFAULT 'AUDIO' COMMENT 'Audio-only for the initial release',
  status ENUM('RINGING','ACCEPTED','REJECTED','MISSED','ENDED','FAILED') NOT NULL DEFAULT 'RINGING',
  started_at DATETIME NULL,
  ended_at DATETIME NULL,
  end_reason VARCHAR(40) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_calls_conversation FOREIGN KEY (conversation_id) REFERENCES conversations(id),
  CONSTRAINT fk_calls_booking FOREIGN KEY (booking_id) REFERENCES bookings(id),
  CONSTRAINT fk_calls_initiator FOREIGN KEY (initiated_by) REFERENCES users(id),
  INDEX idx_calls_conversation (conversation_id, created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS call_participants (
  call_id INT UNSIGNED NOT NULL,
  user_id INT UNSIGNED NOT NULL,
  participant_status ENUM('INVITED','RINGING','JOINED','DECLINED','LEFT') NOT NULL DEFAULT 'INVITED',
  joined_at DATETIME NULL,
  left_at DATETIME NULL,
  PRIMARY KEY (call_id, user_id),
  CONSTRAINT fk_call_participants_call FOREIGN KEY (call_id) REFERENCES calls(id),
  CONSTRAINT fk_call_participants_user FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS call_events (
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

CREATE TABLE IF NOT EXISTS location_sessions (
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

CREATE TABLE IF NOT EXISTS location_updates (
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

CREATE TABLE IF NOT EXISTS booking_progress_events (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  booking_id INT UNSIGNED NOT NULL,
  actor_id INT UNSIGNED NOT NULL,
  event_type ENUM('PROVIDER_EN_ROUTE','PROVIDER_ARRIVED','WORK_STARTED','WORK_PAUSED','WORK_RESUMED','WORK_COMPLETED','CUSTOMER_CONFIRMED') NOT NULL,
  note VARCHAR(255) NULL,
  latitude DECIMAL(10,7) NULL,
  longitude DECIMAL(10,7) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_progress_booking FOREIGN KEY (booking_id) REFERENCES bookings(id),
  CONSTRAINT fk_progress_actor FOREIGN KEY (actor_id) REFERENCES users(id),
  INDEX idx_progress_booking_time (booking_id, created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS payments (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  booking_id INT UNSIGNED NOT NULL,
  customer_id INT UNSIGNED NOT NULL,
  gateway VARCHAR(40) NOT NULL DEFAULT 'PAYSTACK',
  gateway_reference VARCHAR(190) NOT NULL UNIQUE,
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

CREATE TABLE IF NOT EXISTS payment_transactions (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  payment_id INT UNSIGNED NOT NULL,
  gateway_event_id VARCHAR(190) NULL UNIQUE,
  transaction_type ENUM('INITIALIZATION','CHARGE','VERIFICATION','WEBHOOK','REFUND','REVERSAL') NOT NULL,
  gateway_status VARCHAR(40) NULL,
  amount DECIMAL(12,2) NULL,
  currency CHAR(3) NULL,
  raw_response JSON NULL,
  processed_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_payment_transactions_payment FOREIGN KEY (payment_id) REFERENCES payments(id),
  INDEX idx_payment_transactions_payment (payment_id, created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS commissions (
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

CREATE TABLE IF NOT EXISTS wallet_transactions (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  wallet_id INT UNSIGNED NOT NULL,
  booking_id INT UNSIGNED NULL,
  payment_id INT UNSIGNED NULL,
  transaction_reference VARCHAR(50) NOT NULL UNIQUE,
  transaction_type ENUM('BOOKING_EARNING','PENDING_RELEASE','WITHDRAWAL','WITHDRAWAL_REVERSAL','REFUND_DEBIT','ADJUSTMENT','COMMISSION_REVERSAL') NOT NULL,
  balance_bucket ENUM('PENDING','AVAILABLE','WITHDRAWN') NOT NULL,
  direction ENUM('CREDIT','DEBIT') NOT NULL,
  amount DECIMAL(14,2) NOT NULL,
  currency VARCHAR(3) NOT NULL DEFAULT 'GHS',
  description VARCHAR(255) NULL,
  idempotency_key VARCHAR(190) NULL UNIQUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_wallet_transactions_wallet FOREIGN KEY (wallet_id) REFERENCES wallets(id),
  CONSTRAINT fk_wallet_transactions_booking FOREIGN KEY (booking_id) REFERENCES bookings(id),
  CONSTRAINT fk_wallet_transactions_payment FOREIGN KEY (payment_id) REFERENCES payments(id),
  INDEX idx_wallet_transactions_wallet (wallet_id, created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS payment_holds (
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

CREATE TABLE IF NOT EXISTS refunds (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  payment_id INT UNSIGNED NOT NULL,
  booking_id INT UNSIGNED NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  currency VARCHAR(3) NOT NULL DEFAULT 'GHS',
  reason VARCHAR(255) NULL,
  gateway_reference VARCHAR(190) NULL UNIQUE,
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

CREATE TABLE IF NOT EXISTS disputes (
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

CREATE TABLE IF NOT EXISTS dispute_evidence (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  dispute_id INT UNSIGNED NOT NULL,
  submitted_by INT UNSIGNED NOT NULL,
  file_url VARCHAR(500) NOT NULL,
  description VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_dispute_evidence_dispute FOREIGN KEY (dispute_id) REFERENCES disputes(id),
  CONSTRAINT fk_dispute_evidence_user FOREIGN KEY (submitted_by) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS reviews (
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

CREATE TABLE IF NOT EXISTS review_responses (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  review_id INT UNSIGNED NOT NULL UNIQUE,
  provider_id INT UNSIGNED NOT NULL,
  response_text TEXT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_review_responses_review FOREIGN KEY (review_id) REFERENCES reviews(id),
  CONSTRAINT fk_review_responses_provider FOREIGN KEY (provider_id) REFERENCES provider_profiles(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS reports (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  reporter_id INT UNSIGNED NOT NULL,
  reported_user_id INT UNSIGNED NULL,
  service_id INT UNSIGNED NULL,
  review_id INT UNSIGNED NULL,
  report_type ENUM('USER','SERVICE','REVIEW','MESSAGE','OTHER') NOT NULL,
  reason VARCHAR(255) NOT NULL,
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
-- Part 2: information_schema-guarded reconciliation of the LIVE database (state A).
-- Every statement below is a NO-OP when the column already matches; each guarded
-- MODIFY only widens/loosens a type, so existing data is always preserved.
-- ---------------------------------------------------------------------------

DROP PROCEDURE IF EXISTS hg_reconcile_column;

DELIMITER $$

CREATE PROCEDURE hg_reconcile_column(
    IN p_table VARCHAR(64),
    IN p_column VARCHAR(64),
    IN p_target_type VARCHAR(200),
    IN p_is_nullable VARCHAR(3)  -- 'YES' or 'NO'
)
BEGIN
  DECLARE current_type VARCHAR(200);
  DECLARE current_nullable VARCHAR(3);
  DECLARE current_char_max INT;
  DECLARE target_char_max INT;

  SELECT COLUMN_TYPE, IS_NULLABLE, CHARACTER_MAXIMUM_LENGTH
    INTO current_type, current_nullable, current_char_max
    FROM information_schema.COLUMNS
   WHERE TABLE_SCHEMA = DATABASE()
     AND TABLE_NAME = p_table
     AND COLUMN_NAME = p_column;

  -- Column missing entirely: nothing to reconcile here (creation is handled by
  -- Part 1 / dedicated guarded ADD COLUMN statements below).
  IF current_type IS NULL THEN
    SELECT CONCAT('hg_reconcile: column missing, skipped: ', p_table, '.', p_column) AS info;
  ELSE
    SET current_char_max = COALESCE(current_char_max, 0);
    -- Extract the character length from VARCHAR(n)/CHAR(n) style target definitions.
    SET target_char_max = 0;
    IF p_target_type REGEXP '^[A-Z]+\\(([0-9]+)\\)$' THEN
      SET target_char_max = CAST(SUBSTRING(p_target_type, INSTR(p_target_type, '(') + 1,
                                           LENGTH(p_target_type) - INSTR(p_target_type, '(') - 1) AS UNSIGNED);
    END IF;

    -- Apply only when: type name differs, or the current character width is smaller
    -- than the target width (lossless widening only).
    IF UPPER(current_type) <> UPPER(p_target_type)
       AND NOT (target_char_max > 0 AND current_char_max > 0 AND current_char_max >= target_char_max
                AND LEFT(UPPER(current_type), INSTR(current_type, '(') - 1) = LEFT(UPPER(p_target_type), INSTR(p_target_type, '(') - 1)) THEN
      SET @ddl = CONCAT('ALTER TABLE `', p_table, '` MODIFY `', p_column, '` ', p_target_type,
                        CASE WHEN p_is_nullable = 'YES' THEN ' NULL' ELSE ' NOT NULL' END);
      PREPARE stmt FROM @ddl;
      EXECUTE stmt;
      DEALLOCATE PREPARE stmt;
      SELECT CONCAT('hg_reconcile: altered ', p_table, '.', p_column, ' from ', current_type, ' to ', p_target_type) AS info;
    ELSE
      SELECT CONCAT('hg_reconcile: ok ', p_table, '.', p_column, ' (', current_type, ')') AS info;
    END IF;
  END IF;
END$$

DELIMITER ;

-- users: columns the application writes. Widening only; no-ops where already correct.
CALL hg_reconcile_column('users', 'public_id',       'VARCHAR(36)',  'NO');  -- was CHAR(36)
CALL hg_reconcile_column('users', 'email',           'VARCHAR(190)', 'NO');
CALL hg_reconcile_column('users', 'phone_number',    'VARCHAR(30)',  'YES');
CALL hg_reconcile_column('users', 'password_hash',   'VARCHAR(255)', 'NO');
CALL hg_reconcile_column('users', 'first_name',      'VARCHAR(100)', 'NO');
CALL hg_reconcile_column('users', 'last_name',       'VARCHAR(100)', 'NO');
CALL hg_reconcile_column('users', 'locality',        'VARCHAR(160)', 'YES');
CALL hg_reconcile_column('users', 'profile_image_url', 'VARCHAR(500)', 'YES');
CALL hg_reconcile_column('users', 'account_status',  'VARCHAR(30)',  'NO');

-- user_sessions: refresh token hashes are SHA-256 hex strings (64 chars), IP addresses
-- are plain strings; the documentation SQL's INT(15)/VARBINARY shapes cannot store them.
CALL hg_reconcile_column('user_sessions', 'refresh_token_hash', 'VARCHAR(255)', 'NO');
CALL hg_reconcile_column('user_sessions', 'device_label',       'VARCHAR(160)', 'YES');
CALL hg_reconcile_column('user_sessions', 'ip_address',         'VARCHAR(64)',  'YES');
CALL hg_reconcile_column('user_sessions', 'user_agent',         'VARCHAR(500)', 'YES');

-- provider_profiles/services/service_pricing: columns the booking foundation writes.
CALL hg_reconcile_column('provider_profiles', 'provider_type',       'VARCHAR(20)',  'NO');
CALL hg_reconcile_column('provider_profiles', 'display_name',        'VARCHAR(120)', 'NO');
CALL hg_reconcile_column('provider_profiles', 'headline',            'VARCHAR(160)', 'YES');
CALL hg_reconcile_column('provider_profiles', 'business_name',       'VARCHAR(160)', 'YES');
CALL hg_reconcile_column('provider_profiles', 'verification_status', 'VARCHAR(30)',  'NO');
CALL hg_reconcile_column('provider_profiles', 'profile_visibility',  'VARCHAR(20)',  'NO');
CALL hg_reconcile_column('services', 'title',        'VARCHAR(150)', 'NO');
CALL hg_reconcile_column('services', 'slug',         'VARCHAR(190)', 'NO');
CALL hg_reconcile_column('services', 'currency',     'VARCHAR(3)',   'NO');
CALL hg_reconcile_column('services', 'status',       'VARCHAR(30)',  'NO');
CALL hg_reconcile_column('services', 'service_mode', 'VARCHAR(30)',  'NO');
CALL hg_reconcile_column('services', 'pricing_type', 'VARCHAR(20)',  'NO');
CALL hg_reconcile_column('service_pricing', 'name',      'VARCHAR(120)', 'NO');
CALL hg_reconcile_column('service_pricing', 'description', 'VARCHAR(100)', 'YES');
CALL hg_reconcile_column('service_pricing', 'currency',  'VARCHAR(3)',   'NO');  -- was CHAR(3)
CALL hg_reconcile_column('service_pricing', 'unit_label', 'VARCHAR(15)', 'YES');
CALL hg_reconcile_column('provider_availability', 'availability_status', 'VARCHAR(30)', 'NO');
CALL hg_reconcile_column('provider_hours', 'day_of_week', 'INT UNSIGNED', 'NO');
-- Enum-valued columns mapped by Java as String/@Enumerated(STRING) are normalized to
-- VARCHAR for deterministic Hibernate schema validation (lossless: values preserved).
CALL hg_reconcile_column('bookings', 'booking_type',        'VARCHAR(20)',  'NO');
CALL hg_reconcile_column('bookings', 'status',              'VARCHAR(30)',  'NO');
CALL hg_reconcile_column('bookings', 'public_id',           'VARCHAR(16)',  'NO');
CALL hg_reconcile_column('bookings', 'booking_reference',   'VARCHAR(20)',  'NO');
CALL hg_reconcile_column('bookings', 'service_area',        'VARCHAR(120)', 'YES');
CALL hg_reconcile_column('bookings', 'service_city',        'VARCHAR(120)', 'YES');
CALL hg_reconcile_column('bookings', 'currency',            'VARCHAR(3)',   'NO');
CALL hg_reconcile_column('bookings', 'cancellation_reason', 'VARCHAR(255)', 'YES');
CALL hg_reconcile_column('booking_status_history', 'old_status', 'VARCHAR(30)',  'YES');
CALL hg_reconcile_column('booking_status_history', 'new_status', 'VARCHAR(30)',  'NO');
CALL hg_reconcile_column('booking_status_history', 'reason',     'VARCHAR(255)', 'YES');

-- roles/permissions: the documentation SQL's NVARCHAR(10)/NVARCHAR(20) code and name
-- columns cannot even hold 'SUPER_ADMIN' (11 chars); the Java role seeding writes these
-- values on every startup. Widen losslessly where needed.
CALL hg_reconcile_column('roles', 'code',        'VARCHAR(40)',  'NO');
CALL hg_reconcile_column('roles', 'name',        'VARCHAR(80)',  'NO');
CALL hg_reconcile_column('roles', 'description', 'VARCHAR(255)', 'YES');
CALL hg_reconcile_column('permissions', 'code',        'VARCHAR(100)', 'NO');
CALL hg_reconcile_column('permissions', 'description', 'VARCHAR(255)', 'YES');

-- users.locality may be missing entirely on databases built purely from the
-- documentation SQL (the Java code writes it on every registration).
SET @add_locality = (
  SELECT IF(
    (SELECT COUNT(*) FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'locality') = 0,
    'ALTER TABLE users ADD COLUMN locality VARCHAR(160) NULL AFTER last_name',
    'SELECT ''users.locality already exists'' AS info'
  ));
PREPARE stmt FROM @add_locality; EXECUTE stmt; DEALLOCATE PREPARE stmt;

DROP PROCEDURE IF EXISTS hg_reconcile_column;
