-- Owner: Member 10 / Member 11 | Tables: payments, payment_transactions, commission_settings, commissions, wallets, wallet_transactions, payment_holds, withdrawal_requests, refunds, disputes, provider_payouts
--
-- FILLED (booking-management repair): previously a comment-only placeholder. Only the
-- tables WITHOUT a dependency on bookings (created later by V9) can live here:
-- commission_settings, wallets, withdrawal_requests, provider_payouts. The remaining
-- payment/dispute tables reference bookings(id) and are therefore created by
-- V10__booking_foundation_reconciliation.sql, after V9. The live database was baselined
-- at V8, so this migration has never been applied there.

CREATE TABLE commission_settings (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  commission_name VARCHAR(120) NOT NULL,
  percentage_rate DECIMAL(5,2) NOT NULL,
  effective_from DATETIME NOT NULL,
  effective_until DATETIME NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by INT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_commission_settings_creator FOREIGN KEY (created_by) REFERENCES users(id),
  INDEX idx_commission_settings_active (is_active, effective_from)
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

CREATE TABLE withdrawal_requests (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  wallet_id INT UNSIGNED NOT NULL,
  request_reference VARCHAR(50) NOT NULL UNIQUE,
  amount DECIMAL(14,2) NOT NULL,
  currency VARCHAR(3) NOT NULL DEFAULT 'GHS',
  payout_method VARCHAR(40) NOT NULL,
  payout_account_token VARCHAR(190) NULL COMMENT 'Store gateway token/reference, not raw sensitive account credentials',
  status ENUM('REQUESTED','UNDER_REVIEW','APPROVED','PROCESSING','PAID','REJECTED','FAILED','CANCELLED') NOT NULL DEFAULT 'REQUESTED',
  requested_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reviewed_by INT UNSIGNED NULL,
  reviewed_at DATETIME NULL,
  gateway_reference VARCHAR(190) NULL,
  completed_at DATETIME NULL,
  admin_note VARCHAR(255) NULL,
  CONSTRAINT fk_withdrawals_wallet FOREIGN KEY (wallet_id) REFERENCES wallets(id),
  CONSTRAINT fk_withdrawals_reviewer FOREIGN KEY (reviewed_by) REFERENCES users(id),
  INDEX idx_withdrawals_status (status, requested_at),
  INDEX idx_withdrawals_wallet (wallet_id, requested_at)
) ENGINE=InnoDB;

CREATE TABLE provider_payouts (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  withdrawal_request_id INT UNSIGNED NOT NULL UNIQUE,
  gateway VARCHAR(40) NOT NULL,
  gateway_transfer_reference VARCHAR(190) NULL UNIQUE,
  amount DECIMAL(14,2) NOT NULL,
  currency VARCHAR(3) NOT NULL DEFAULT 'GHS',
  status ENUM('PENDING','PROCESSING','SUCCESS','FAILED','REVERSED') NOT NULL DEFAULT 'PENDING',
  response_payload JSON NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  completed_at DATETIME NULL,
  CONSTRAINT fk_provider_payouts_withdrawal FOREIGN KEY (withdrawal_request_id) REFERENCES withdrawal_requests(id)
) ENGINE=InnoDB;
