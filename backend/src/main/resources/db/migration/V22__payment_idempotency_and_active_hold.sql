-- Owner: Member 8 & Member 10 | Tables: payments, payment_holds
--
-- Payment-module idempotency fixes.
--
-- 1. payments.idempotency_key: lets a retried "initialise" return the same payment instead of
--    creating a second one for the same booking. Unique, nullable: existing rows are unaffected.
--
-- 2. payment_holds: at most one HELD row per payment. MySQL has no partial indexes, so a stored
--    generated column that is NULL unless the hold is HELD — and a unique index on it — expresses
--    exactly the rule without over-restricting history (a second hold after a refund is allowed).
--
-- Both ALTERs are guarded so they are safe on databases where the table already has the change.

-- 1. payments.idempotency_key
SET @col_exists = (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'payments' AND column_name = 'idempotency_key'
);
SET @ddl = IF(@col_exists = 0,
    'ALTER TABLE payments ADD COLUMN idempotency_key VARCHAR(190) NULL',
    'DO 1');
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @idx_exists = (
    SELECT COUNT(*) FROM information_schema.statistics
    WHERE table_schema = DATABASE() AND table_name = 'payments' AND index_name = 'uq_payments_idempotency_key'
);
SET @ddl = IF(@idx_exists = 0,
    'ALTER TABLE payments ADD UNIQUE KEY uq_payments_idempotency_key (idempotency_key)',
    'DO 1');
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 2. payment_holds: one active hold per payment.
SET @col_exists = (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'payment_holds' AND column_name = 'active_payment_id'
);
SET @ddl = IF(@col_exists = 0,
    'ALTER TABLE payment_holds ADD COLUMN active_payment_id INT UNSIGNED GENERATED ALWAYS AS (CASE WHEN status = ''HELD'' THEN payment_id ELSE NULL END) STORED',
    'DO 1');
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @idx_exists = (
    SELECT COUNT(*) FROM information_schema.statistics
    WHERE table_schema = DATABASE() AND table_name = 'payment_holds' AND index_name = 'uq_payment_holds_active'
);
SET @ddl = IF(@idx_exists = 0,
    'ALTER TABLE payment_holds ADD UNIQUE KEY uq_payment_holds_active (active_payment_id)',
    'DO 1');
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
