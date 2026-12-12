-- Generalise OTP codes from email-only to email + SMS channels:
-- add the delivery channel and rename target_email to a channel-neutral target
-- (an email address for EMAIL codes, an E.164 phone number for SMS codes).
ALTER TABLE email_verification_codes
    ADD COLUMN channel VARCHAR(10) NOT NULL DEFAULT 'EMAIL',
    CHANGE COLUMN target_email target VARCHAR(190) NOT NULL;
