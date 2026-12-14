-- PostgreSQL port of V17__otp_channel.sql (see db/migration/).
-- ADD COLUMN unchanged; CHANGE COLUMN -> RENAME COLUMN (type stays VARCHAR(190)).

-- Generalise OTP codes from email-only to email + SMS channels:
-- add the delivery channel and rename target_email to a channel-neutral target
-- (an email address for EMAIL codes, an E.164 phone number for SMS codes).
ALTER TABLE email_verification_codes
    ADD COLUMN channel VARCHAR(10) NOT NULL DEFAULT 'EMAIL';

ALTER TABLE email_verification_codes
    RENAME COLUMN target_email TO target;
