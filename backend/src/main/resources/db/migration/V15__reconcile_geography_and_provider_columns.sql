-- Reconcile geography/provider tables with the JPA entities for fresh installs.
--
-- V2 created regions/cities from an early schema draft (no audit columns, no
-- code/active), V3 created service_areas against services (the entity is
-- provider-scoped), and several provider enum columns stayed ENUM while the
-- entities map them as VARCHAR-backed @Enumerated(STRING). Hibernate schema
-- validation (ddl-auto: validate) rejects all of these on a fresh database.
-- All changes are additive/lossless; defaults keep existing rows valid.

ALTER TABLE regions
    MODIFY COLUMN name VARCHAR(120) NOT NULL,
    ADD COLUMN code VARCHAR(40) NOT NULL DEFAULT '',
    ADD COLUMN active BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ADD COLUMN updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP;

ALTER TABLE regions ADD UNIQUE KEY uq_regions_code (code);
ALTER TABLE regions ADD UNIQUE KEY uq_regions_name (name);

ALTER TABLE cities
    ADD COLUMN code VARCHAR(60) NOT NULL DEFAULT '',
    ADD COLUMN active BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ADD COLUMN updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP;

ALTER TABLE service_areas
    ADD COLUMN provider_id INT UNSIGNED NOT NULL DEFAULT 0,
    ADD COLUMN area VARCHAR(120) NULL,
    ADD COLUMN created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ADD COLUMN updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    MODIFY COLUMN service_id INT UNSIGNED NULL;

ALTER TABLE service_areas
    ADD CONSTRAINT fk_service_areas_provider FOREIGN KEY (provider_id) REFERENCES users(id);

ALTER TABLE provider_documents MODIFY COLUMN document_type VARCHAR(30) NOT NULL;
ALTER TABLE provider_verifications MODIFY COLUMN decision VARCHAR(30) NOT NULL;
ALTER TABLE provider_portfolio MODIFY COLUMN media_type VARCHAR(20) NOT NULL;
ALTER TABLE location_sessions MODIFY COLUMN status VARCHAR(20) NOT NULL;
ALTER TABLE booking_progress_events MODIFY COLUMN event_type VARCHAR(30) NOT NULL;

-- ProviderHours entity treats times as nullable (closed days have no hours);
-- align the columns with that semantics.
ALTER TABLE provider_hours
    MODIFY COLUMN start_time TIME NULL,
    MODIFY COLUMN end_time TIME NULL;
