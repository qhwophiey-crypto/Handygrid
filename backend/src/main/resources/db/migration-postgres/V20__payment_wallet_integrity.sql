-- PostgreSQL port of V18__payment_wallet_integrity.sql (see db/migration/V18__payment_wallet_integrity.sql).
-- Converted: INT UNSIGNED -> INTEGER, information_schema-guarded ADD COLUMN -> ADD COLUMN
-- IF NOT EXISTS, guarded CHECK constraint -> plain ADD CONSTRAINT (this chain applies each
-- version once, in order), MODIFY currency -> ALTER COLUMN ... TYPE.

-- Owner: Member 8 & Member 10 | Tables: wallets, payment_transactions
--
-- Payment-module integrity fixes. Both tables are owned by this module.
--
-- 1. wallets gains lost-update protection and a database-level guarantee that no balance can go
--    negative. The application already intends this, but until now nothing in the schema enforced
--    it. (The JPA Wallet entity maps version with @Version, so the column must exist NOT NULL
--    or Hibernate validate fails at boot.)
--
-- 2. payment_transactions.currency was CHAR(3) while every other currency column in the schema is
--    VARCHAR(3). Harmless, but inconsistent; normalised here rather than left as a trap.

-- 1a. Optimistic-lock column.
ALTER TABLE wallets
    ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 0;

-- 1b. Non-negative balances.
ALTER TABLE wallets
    ADD CONSTRAINT chk_wallets_non_negative
    CHECK (pending_balance >= 0 AND available_balance >= 0 AND withdrawn_balance >= 0);

-- 2. Currency type consistency.
ALTER TABLE payment_transactions
    ALTER COLUMN currency TYPE VARCHAR(3);
