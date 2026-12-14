-- PostgreSQL port of V6__init_tracking.sql (see db/migration/V6__init_tracking.sql).
-- Converted: UNSIGNED ints -> INTEGER/BIGINT identity PKs, ENUM -> VARCHAR(50),
-- DATETIME -> TIMESTAMP, TINYINT -> SMALLINT/BOOLEAN, inline INDEX -> CREATE INDEX,
-- ENGINE/COMMENT/ON UPDATE CURRENT_TIMESTAMP dropped (JPA auditing maintains updated_at).

-- Owner: Member 10 / Member 11 | Tables: location_sessions, location_updates, booking_progress_events
--
-- DEFERRED (booking-management repair): location_sessions, location_updates and
-- booking_progress_events all carry a foreign key into bookings(id). They are created
-- by V10__booking_foundation_reconciliation.sql, after V9 creates bookings.
