-- PostgreSQL port of V15__reconcile_geography_and_provider_columns.sql
-- (see db/migration/). MODIFY -> ALTER COLUMN TYPE / SET|DROP NOT NULL;
-- ADD UNIQUE KEY -> ADD CONSTRAINT ... UNIQUE; DATETIME -> TIMESTAMP;
-- ON UPDATE CURRENT_TIMESTAMP dropped (JPA auditing maintains updated_at).

-- Reconcile geography/provider tables with the JPA entities for fresh installs.
-- All changes are additive/lossless; defaults keep existing rows valid.

ALTER TABLE regions
    ALTER COLUMN name TYPE VARCHAR(120),
    ALTER COLUMN name SET NOT NULL,
    ADD COLUMN code VARCHAR(40) NOT NULL DEFAULT '',
    ADD COLUMN active BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ADD COLUMN updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE regions ADD CONSTRAINT uq_regions_code UNIQUE (code);
ALTER TABLE regions ADD CONSTRAINT uq_regions_name UNIQUE (name);

ALTER TABLE cities
    ADD COLUMN code VARCHAR(60) NOT NULL DEFAULT '',
    ADD COLUMN active BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ADD COLUMN updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE service_areas
    ADD COLUMN provider_id INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN area VARCHAR(120) NULL,
    ADD COLUMN created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ADD COLUMN updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ALTER COLUMN service_id TYPE INTEGER,
    ALTER COLUMN service_id DROP NOT NULL;

ALTER TABLE service_areas
    ADD CONSTRAINT fk_service_areas_provider FOREIGN KEY (provider_id) REFERENCES users(id);

ALTER TABLE provider_documents ALTER COLUMN document_type TYPE VARCHAR(30), ALTER COLUMN document_type SET NOT NULL;
ALTER TABLE provider_verifications ALTER COLUMN decision TYPE VARCHAR(30), ALTER COLUMN decision SET NOT NULL;
ALTER TABLE provider_portfolio ALTER COLUMN media_type TYPE VARCHAR(20), ALTER COLUMN media_type SET NOT NULL;
ALTER TABLE location_sessions ALTER COLUMN status TYPE VARCHAR(20), ALTER COLUMN status SET NOT NULL;
ALTER TABLE booking_progress_events ALTER COLUMN event_type TYPE VARCHAR(30), ALTER COLUMN event_type SET NOT NULL;

-- ProviderHours entity treats times as nullable (closed days have no hours);
-- align the columns with that semantics.
ALTER TABLE provider_hours
    ALTER COLUMN start_time DROP NOT NULL,
    ALTER COLUMN end_time DROP NOT NULL;
