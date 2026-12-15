-- PostgreSQL port of V19__payment_idempotency_and_active_hold.sql
-- (see db/migration/V19__payment_idempotency_and_active_hold.sql).
-- Converted: information_schema-guarded ADD COLUMN -> ADD COLUMN IF NOT EXISTS,
-- ADD UNIQUE KEY -> CREATE UNIQUE INDEX IF NOT EXISTS, MySQL stored generated column +
-- unique index -> PostgreSQL partial unique index (see 2 below).

-- Owner: Member 8 & Member 10 | Tables: payments, payment_holds
--
-- Payment-module idempotency fixes.
--
-- 1. payments.idempotency_key: lets a retried "initialise" return the same payment instead of
--    creating a second one for the same booking. Unique, nullable: existing rows are unaffected.
--    (The JPA Payment entity maps this column unique, so it must exist or Hibernate validate
--    fails at boot.)
--
-- 2. payment_holds: at most one HELD row per payment. MySQL has no partial indexes, so the MySQL
--    original uses a stored generated column that is NULL unless the hold is HELD, plus a unique
--    index on it. PostgreSQL expresses the same rule directly with a partial unique index on
--    (payment_id) WHERE status = 'HELD' -- no generated column needed, and no entity maps one.

-- 1. payments.idempotency_key
ALTER TABLE payments
    ADD COLUMN IF NOT EXISTS idempotency_key VARCHAR(190) NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_payments_idempotency_key
    ON payments (idempotency_key);

-- 2. payment_holds: one active (HELD) hold per payment.
CREATE UNIQUE INDEX IF NOT EXISTS uq_payment_holds_active
    ON payment_holds (payment_id) WHERE status = 'HELD';
