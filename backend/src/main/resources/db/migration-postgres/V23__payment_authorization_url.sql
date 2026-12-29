-- PostgreSQL port of V20__payment_authorization_url.sql.
-- Persist the Paystack hosted-checkout authorization_url so an idempotent retry
-- while a payment is still in flight can redirect the customer back to the same
-- checkout session instead of returning null.

ALTER TABLE payments
    ADD COLUMN IF NOT EXISTS authorization_url VARCHAR(500) NULL;
