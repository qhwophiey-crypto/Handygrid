-- Owner: Member 8 & Member 10 | Table: payments
--
-- Persist the Paystack hosted-checkout authorization_url so an idempotent retry
-- while a payment is still in flight can redirect the customer back to the same
-- checkout session instead of returning null.

SET @col_exists = (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'payments' AND column_name = 'authorization_url'
);
SET @ddl = IF(@col_exists = 0,
    'ALTER TABLE payments ADD COLUMN authorization_url VARCHAR(500) NULL',
    'DO 1');
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
