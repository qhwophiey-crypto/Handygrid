-- Owner: Member 8 & Member 10 | Tables: wallets, payment_transactions
--
-- Payment-module integrity fixes. Both tables are owned by this module.
--
-- 1. wallets gains lost-update protection and a database-level guarantee that no balance can go
--    negative. The application already intends this, but until now nothing in the schema enforced
--    it. Verified on MySQL 8.0: a negative UPDATE against this constraint fails with ERROR 3819.
--
-- 2. payment_transactions.currency was CHAR(3) while every other currency column in the schema is
--    VARCHAR(3). Harmless, but inconsistent; normalised here rather than left as a trap.
--
-- NOTE: V7 created wallets and is recorded as never applied to the live database. A fresh install
-- and the live database therefore differ; alter the table only if the column is absent, so this
-- migration is safe on both.

-- 1a. Optimistic-lock column, safe to add twice.
SET @col_exists = (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'wallets' AND column_name = 'version'
);
SET @ddl = IF(@col_exists = 0,
    'ALTER TABLE wallets ADD COLUMN version INT UNSIGNED NOT NULL DEFAULT 0',
    'DO 1');
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 1b. Non-negative balances. MySQL 8.0.16+ enforces CHECK constraints.
SET @chk_exists = (
    SELECT COUNT(*) FROM information_schema.table_constraints
    WHERE table_schema = DATABASE() AND table_name = 'wallets'
      AND constraint_name = 'chk_wallets_non_negative'
);
SET @ddl = IF(@chk_exists = 0,
    'ALTER TABLE wallets ADD CONSTRAINT chk_wallets_non_negative CHECK (pending_balance >= 0 AND available_balance >= 0 AND withdrawn_balance >= 0)',
    'DO 1');
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 2. Currency type consistency.
ALTER TABLE payment_transactions MODIFY currency VARCHAR(3) NULL;
